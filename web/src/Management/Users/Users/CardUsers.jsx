import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import { IconButton } from "@/Components/UI/Primitives";
import { useDeleteUser, useUsersQuery } from "@/hooks/useUsers.js";
import { translateGender, translateRole } from "@/utils/i18nDynamic.js";
import { UserForm } from "./UserForm";

function formatPhones(raw) {
	if (Array.isArray(raw)) {
		return raw
			.map((p) => (typeof p === "string" ? p : p?.value))
			.filter(Boolean)
			.join(", ");
	}
	return raw || "";
}

export function CardUsers({ onMutated } = {}) {
	const { t } = useTranslation();
	const navigate = useNavigate();

	const [method, setMethod] = useState("add");
	const [form, setForm] = useState(false);
	const [user, setUser] = useState({});
	const [currentPage, setCurrentPage] = useState(1);
	const [perPage] = useState("5");
	const [search, setSearch] = useState("");
	const [gender] = useState("");
	const [sortBy, setSortBy] = useState("created_at");
	const [sortDirection, setSortDirection] = useState("desc");
	const [role, setRole] = useState("");

	const { totalPages, isLoading, error, reload } = useUsersQuery({
		page: currentPage,
		sortBy,
		sortDirection,
		perPage,
		search,
		gender,
		role,
	});
	const { optimisticUsers, deleteUser, deletingId } = useDeleteUser();

	const showForm = (action, data) => {
		setMethod(action);
		setUser(data);
		setForm(true);
	};
	const hide = () => setForm(false);

	const handlePageChange = (page) => setCurrentPage(page);
	const handleSort = (column) => {
		if (sortBy === column) {
			setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
		} else {
			setSortBy(column);
			setSortDirection("asc");
		}
	};

	const columns = [
		{
			key: "firstname",
			header: t("colName"),
			sortable: true,
			cellClassName: "font-semibold",
			render: (u) => u.firstname,
		},
		{
			key: "email",
			header: t("colEmail"),
			sortable: true,
			render: (u) => u.email,
		},
		{
			key: "role",
			header: t("colRole"),
			sortable: true,
			cellClassName: "capitalize",
			render: (u) => translateRole(u.role),
		},
		{
			key: "gender",
			header: t("colGender"),
			sortable: true,
			cellClassName: "capitalize",
			render: (u) => translateGender(u.gender),
		},
		{
			key: "phone_numbers",
			header: t("colPhone"),
			cellClassName: "text-muted",
			render: (u) => formatPhones(u.phone_numbers),
		},
		{
			key: "actions",
			header: t("commonActions"),
			type: "actions",
			align: "end",
			skeletonActions: 3,
			render: (u) => {
				const isDeleting = deletingId === u.id;
				return (
					<>
						<IconButton
							tone="neutral"
							size="md"
							data-label={`view-user-${u.id}`}
							aria-label={t("viewUser")}
							onClick={() => navigate(`/users/${u.id}`)}
						>
							<i className="fa-solid fa-info" aria-hidden="true" />
						</IconButton>
						<IconButton
							tone="warning"
							size="md"
							data-label={`edit-user-${u.id}`}
							aria-label={t("editUser")}
							disabled={deletingId !== null}
							onClick={() => showForm("edit", u)}
						>
							<i className="fa-solid fa-pen-to-square" aria-hidden="true" />
						</IconButton>
						{u.role === "employee" ? (
							<IconButton
								tone="danger"
								size="md"
								data-label={`delete-user-${u.id}`}
								aria-label={t("deleteUser")}
								loading={isDeleting}
								disabled={deletingId !== null}
								onClick={async () => {
									const res = await deleteUser(u.id);
									if (res?.success) {
										onMutated?.();
									}
								}}
							>
								<i className="fa-solid fa-trash" aria-hidden="true" />
							</IconButton>
						) : null}
					</>
				);
			},
		},
	];

	return (
		<SafeBoundary>
			<Dialog
				open={form}
				onClose={hide}
				size="md"
				dataLabel="user-form-dialog"
				title={t("usersFormDialog", "User Form")}
				closeLabel={t("close")}
			>
				<UserForm action={method} data={user} hide={hide} onSuccess={onMutated} />
			</Dialog>

			<DataTable
				title={t("usersTitle")}
				dataLabel="users-table"
				headerActions={
					<ActionButton
						type="button"
						variant="primary"
						size="sm"
						data-label="add-user-btn"
						onClick={() => showForm("add", {})}
					>
						<i className="fa-solid fa-plus" aria-hidden="true" />
						<span>{t("usersAddUser")}</span>
					</ActionButton>
				}
				toolbar={
					<div className="flex flex-col">
						<label className="text-xs font-medium text-muted" htmlFor="users-role-filter">
							{t("usersRoleFilter")}
						</label>
						<select
							id="users-role-filter"
							data-label="users-role-filter"
							value={role}
							className="mt-1 h-9 rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
							onChange={(event) => {
								setCurrentPage(1);
								setRole(event.target.value);
							}}
						>
							<option value="">{t("roleAll")}</option>
							<option value="teacher">{t("roleTeacher")}</option>
							<option value="student">{t("roleStudent")}</option>
							<option value="admin">{t("roleAdmin")}</option>
							<option value="sub-admin">{t("roleSubAdmin")}</option>
							<option value="employee">{t("roleEmployee")}</option>
						</select>
					</div>
				}
				search={search}
				onSearchChange={(val) => {
					setCurrentPage(1);
					setSearch(val);
				}}
				searchPlaceholder={t("usersSearchPlaceholder")}
				searchId="users-search"
				error={error}
				onRetry={reload}
				retryLabel={t("commonRetry")}
				loading={isLoading}
				skeletonRows={5}
				sortBy={sortBy}
				sortDirection={sortDirection}
				onSort={handleSort}
				columns={columns}
				data={optimisticUsers}
				rowKey={(u, idx) => u.id ?? idx}
				emptyMessage={t("usersEmpty")}
				pagination={{
					currentPage,
					totalPages,
					disabled: isLoading,
					onPageChange: handlePageChange,
				}}
			/>
		</SafeBoundary>
	);
}
