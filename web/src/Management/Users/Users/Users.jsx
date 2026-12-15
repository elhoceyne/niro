import { useCallback, useEffect, useMemo, useState } from "react";
import { useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";
import { Lock, ShieldCheck } from "lucide-react";
import { ActionButton, FormErrorBanner, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import { SearchInput, StatusBadge } from "@/Components/UI/Primitives";
import { activeSchoolIdAtom, schoolsAtom } from "@/config/tenantAtoms.js";
import { extractApiErrors } from "@/config/axios.js";
import { useDepartments } from "@/hooks/useDepartments.js";
import { fetchSchoolStaff, syncSchoolStaffPermissions } from "@/services/saasGlobal.js";
import { notifyError, notifySuccess } from "@/utils/feedback.js";
import { translateRole } from "@/utils/i18nDynamic.js";
import { CardUsers } from "./CardUsers";
import { PERMISSION_OPTIONS } from "./permissionOptions.js";

function extractPermissionNames(staffMember) {
	if (Array.isArray(staffMember?.school_permissions)) {
		return staffMember.school_permissions.filter(Boolean);
	}
	if (Array.isArray(staffMember?.permissions)) {
		return staffMember.permissions
			.map((p) => (typeof p === "string" ? p : p?.name))
			.filter(Boolean);
	}
	return [];
}

export function Users() {
	const { t } = useTranslation();
	const activeSchoolId = useAtomValue(activeSchoolIdAtom);
	const schools = useAtomValue(schoolsAtom);
	const activeSchool = useMemo(
		() => (schools || []).find((s) => String(s.id) === String(activeSchoolId)) || null,
		[schools, activeSchoolId]
	);

	const { departments } = useDepartments(activeSchoolId);

	const [staff, setStaff] = useState([]);
	const [staffSearch, setStaffSearch] = useState("");
	const [staffLoading, setStaffLoading] = useState(false);
	const [staffError, setStaffError] = useState("");

	const [editingStaff, setEditingStaff] = useState(null);
	const [selectedPerms, setSelectedPerms] = useState([]);
	const [selectedDepartmentId, setSelectedDepartmentId] = useState("");
	const [selectedSchoolRole, setSelectedSchoolRole] = useState("employee");
	const [permSearch, setPermSearch] = useState("");
	const [savingPerms, setSavingPerms] = useState(false);

	const loadStaff = useCallback(async () => {
		if (!activeSchoolId) {
			setStaff([]);
			setStaffError("");
			return;
		}
		setStaffLoading(true);
		setStaffError("");
		try {
			const res = await fetchSchoolStaff(activeSchoolId);
			setStaff(Array.isArray(res?.data) ? res.data : []);
		} catch (err) {
			// Non-managers may not have permission to view staff RBAC table; keep error clean
			if (err?.response?.status === 403) {
				setStaff([]);
				setStaffError("");
			} else {
				setStaffError(extractApiErrors(err).message);
			}
		} finally {
			setStaffLoading(false);
		}
	}, [activeSchoolId]);

	useEffect(() => {
		loadStaff();
	}, [loadStaff]);

	const filteredStaff = useMemo(() => {
		const q = staffSearch.trim().toLowerCase();
		if (!q) return staff;
		return staff.filter((member) => {
			const haystack = [member.firstname, member.lastname, member.email, member.school_role]
				.filter(Boolean)
				.join(" ")
				.toLowerCase();
			return haystack.includes(q);
		});
	}, [staff, staffSearch]);

	const localizedPermissions = useMemo(
		() =>
			PERMISSION_OPTIONS.map((opt) => ({
				value: opt.value,
				label: t(`perm_${opt.value.toLowerCase().replace(/-/g, "_")}`, {
					defaultValue: opt.label,
				}),
			})),
		[t]
	);

	const filteredPermissions = useMemo(() => {
		const q = permSearch.trim().toLowerCase();
		if (!q) return localizedPermissions;
		return localizedPermissions.filter(
			(opt) =>
				opt.label.toLowerCase().includes(q) || opt.value.toLowerCase().includes(q)
		);
	}, [localizedPermissions, permSearch]);

	const openPermEditor = (member) => {
		setEditingStaff(member);
		setSelectedPerms(extractPermissionNames(member));
		setSelectedDepartmentId(member?.department_id ? String(member.department_id) : "");
		setSelectedSchoolRole(member?.school_role === "admin" ? "admin" : "employee");
		setPermSearch("");
	};

	const closePermEditor = () => {
		setEditingStaff(null);
		setSelectedPerms([]);
		setSelectedDepartmentId("");
		setSelectedSchoolRole("employee");
		setPermSearch("");
	};

	const togglePerm = (permValue) => {
		setSelectedPerms((prev) =>
			prev.includes(permValue) ? prev.filter((p) => p !== permValue) : [...prev, permValue]
		);
	};

	const handleSavePerms = async () => {
		if (!activeSchoolId || !editingStaff || savingPerms) return;
		setSavingPerms(true);
		try {
			await syncSchoolStaffPermissions(activeSchoolId, editingStaff.id, {
				permissions: selectedPerms,
				department_id: selectedDepartmentId || null,
				school_role: selectedSchoolRole || "employee",
			});
			notifySuccess(t("staffPermissionsUpdated"));
			closePermEditor();
			await loadStaff();
		} catch (err) {
			notifyError(extractApiErrors(err).message);
		} finally {
			setSavingPerms(false);
		}
	};

	const staffColumns = useMemo(
		() => [
			{
				key: "name",
				header: t("colName"),
				cellClassName: "font-semibold",
				render: (m) =>
					[m.firstname, m.lastname].filter(Boolean).join(" ") || m.email || "—",
			},
			{
				key: "email",
				header: t("colEmail"),
				cellClassName: "text-muted",
				render: (m) => m.email || "—",
			},
			{
				key: "school_role",
				header: t("colRole"),
				render: (m) => (
					<StatusBadge tone={m.school_role === "owner" ? "primary" : "neutral"}>
						{translateRole(m.school_role || m.role)}
					</StatusBadge>
				),
			},
			{
				key: "department",
				header: t("staffDepartmentCol", { defaultValue: "Department" }),
				render: (m) => (
					<StatusBadge
						tone={m.department_id ? "info" : "neutral"}
						data-label={`staff-dept-badge-${m.id}`}
					>
						{m.department_name || t("allDepartments")}
					</StatusBadge>
				),
			},
			{
				key: "permissions",
				header: t("permissionsLabel"),
				nowrap: false,
				render: (m) => {
					const isOwner = m.school_role === "owner" || Boolean(m.is_school_owner);
					if (isOwner) {
						return (
							<StatusBadge tone="primary" data-label={`staff-owner-full-access-${m.id}`}>
								{t("ownerFullAccessImmutable", { defaultValue: "Full Access (Owner)" })}
							</StatusBadge>
						);
					}
					const perms = extractPermissionNames(m);
					if (perms.length === 0) {
						return <StatusBadge tone="neutral">{t("noPermissionsAssigned")}</StatusBadge>;
					}
					const preview = perms.slice(0, 4);
					const remaining = perms.length - preview.length;
					return (
						<div className="flex flex-wrap items-center gap-1.5">
							{preview.map((perm) => (
								<StatusBadge key={perm} tone="info">
									{t(`perm_${perm.toLowerCase().replace(/-/g, "_")}`, {
										defaultValue: perm,
									})}
								</StatusBadge>
							))}
							{remaining > 0 ? (
								<StatusBadge tone="neutral">+{remaining}</StatusBadge>
							) : null}
						</div>
					);
				},
			},
			{
				key: "actions",
				header: t("commonActions"),
				type: "actions",
				align: "end",
				render: (m) => {
					const isOwner = m.school_role === "owner" || Boolean(m.is_school_owner);
					if (isOwner) {
						return (
							<ActionButton
								type="button"
								variant="secondary"
								size="xs"
								disabled
								data-label={`owner-perms-locked-${m.id}`}
							>
								<Lock className="h-3.5 w-3.5 text-muted" aria-hidden="true" />
								<span>{t("ownerPermissionsLocked", { defaultValue: "Owner (Locked)" })}</span>
							</ActionButton>
						);
					}
					return (
						<ActionButton
							type="button"
							variant="secondary"
							size="xs"
							data-label={`edit-staff-perms-${m.id}`}
							onClick={() => openPermEditor(m)}
						>
							<ShieldCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
							<span>{t("managePermissions")}</span>
						</ActionButton>
					);
				},
			},
		],
		[t]
	);

	return (
		<SafeBoundary title={t("unableToLoadUsers")}>
			<div className="space-y-6">
				<CardUsers onMutated={loadStaff} />

				{activeSchoolId ? (
					<div className="space-y-3">
						{staffError ? <FormErrorBanner message={staffError} /> : null}
						<DataTable
							title={t("schoolStaffPermissionsTitle")}
							subtitle={
								activeSchool
									? t("schoolStaffPermissionsSubtitle", { school: activeSchool.name })
									: t("schoolStaffPermissionsFallback")
							}
							dataLabel="school-staff-rbac-table"
							search={staffSearch}
							onSearchChange={setStaffSearch}
							searchPlaceholder={t("searchStaffPlaceholder")}
							searchId="school-staff-rbac-search"
							loading={staffLoading}
							error={staffError}
							onRetry={loadStaff}
							columns={staffColumns}
							data={filteredStaff}
							rowKey={(m, idx) => m.id ?? idx}
							emptyTitle={t("noStaffInSchoolTitle")}
							emptyDescription={t("noStaffInSchoolDesc")}
						/>
					</div>
				) : null}

				<Dialog
					open={Boolean(editingStaff)}
					onClose={closePermEditor}
					size="lg"
					dataLabel="staff-permissions-dialog"
					title={
						editingStaff
							? t("editStaffPermissionsTitle", {
									name:
										[editingStaff.firstname, editingStaff.lastname]
											.filter(Boolean)
											.join(" ") || editingStaff.email,
								})
							: t("managePermissions")
					}
					subtitle={
						activeSchool
							? t("staffPermissionsScopedSchool", { school: activeSchool.name })
							: undefined
					}
					closeLabel={t("close")}
					footer={
						<div className="flex flex-wrap items-center justify-between gap-2">
							<span className="font-mono-num text-xs text-muted">
								{t("selectedPermissionsCount", { count: selectedPerms.length })}
							</span>
							<div className="flex items-center gap-2">
								<ActionButton
									type="button"
									variant="secondary"
									size="sm"
									data-label="cancel-staff-permissions-btn"
									onClick={closePermEditor}
									disabled={savingPerms}
								>
									{t("cancel")}
								</ActionButton>
								<ActionButton
									type="button"
									variant="primary"
									size="sm"
									loading={savingPerms}
									loadingText={t("saving")}
									data-label="save-staff-permissions-btn"
									onClick={handleSavePerms}
								>
									{t("saveChanges")}
								</ActionButton>
							</div>
						</div>
					}
				>
					<div className="space-y-4">
						<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
							<div>
								<label
									htmlFor="staff-department-select"
									className="mb-1 block text-xs font-medium text-foreground"
								>
									{t("staffDepartmentScopeLabel", {
										defaultValue: "Assigned Department Scope",
									})}
								</label>
								<select
									id="staff-department-select"
									data-label="staff-department-select"
									value={selectedDepartmentId}
									onChange={(e) => setSelectedDepartmentId(e.target.value)}
									className="h-9 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 text-xs font-medium text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
								>
									<option value="">{t("allDepartments")}</option>
									{(Array.isArray(departments) ? departments : []).map((dept) => (
										<option key={dept.id} value={dept.id}>
											{dept.name}
										</option>
									))}
								</select>
							</div>
							<div>
								<label
									htmlFor="staff-role-select"
									className="mb-1 block text-xs font-medium text-foreground"
								>
									{t("staffSchoolRoleLabel", { defaultValue: "School Role" })}
								</label>
								<select
									id="staff-role-select"
									data-label="staff-role-select"
									value={selectedSchoolRole}
									onChange={(e) => setSelectedSchoolRole(e.target.value)}
									className="h-9 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 text-xs font-medium text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
								>
									<option value="employee">{translateRole("employee")}</option>
									<option value="admin">{translateRole("admin")}</option>
								</select>
							</div>
						</div>

						<div className="flex flex-wrap items-center justify-between gap-2">
							<SearchInput
								id="staff-perm-search"
								value={permSearch}
								onChange={setPermSearch}
								placeholder={t("searchPermissionsPlaceholder")}
								className="flex-1"
							/>
							<div className="flex items-center gap-2">
								<ActionButton
									type="button"
									variant="secondary"
									size="xs"
									data-label="select-all-perms-btn"
									onClick={() =>
										setSelectedPerms(PERMISSION_OPTIONS.map((p) => p.value))
									}
								>
									{t("selectAll")}
								</ActionButton>
								<ActionButton
									type="button"
									variant="outline"
									size="xs"
									data-label="clear-all-perms-btn"
									onClick={() => setSelectedPerms([])}
								>
									{t("clearAll")}
								</ActionButton>
							</div>
						</div>

						<div className="grid max-h-[45vh] grid-cols-1 gap-2 overflow-y-auto rounded-[20px] border border-md-outline-variant bg-md-surface-low p-3 sm:grid-cols-2 lg:grid-cols-3">
							{filteredPermissions.map((opt) => {
								const checked = selectedPerms.includes(opt.value);
								return (
									<label
										key={opt.value}
										data-label={`staff-perm-${opt.value}`}
										className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2 text-xs font-medium transition-colors ${
											checked
												? "border-primary/40 bg-md-primary-container text-md-on-primary-container"
												: "border-md-outline-variant bg-md-surface-lowest text-foreground hover:bg-md-surface-high"
										}`}
									>
										<input
											type="checkbox"
											checked={checked}
											onChange={() => togglePerm(opt.value)}
											className="h-4 w-4 rounded border-md-outline-variant text-primary focus:ring-primary"
										/>
										<span className="truncate">{opt.label}</span>
									</label>
								);
							})}
						</div>
					</div>
				</Dialog>
			</div>
		</SafeBoundary>
	);
}
