import { useEffect, useMemo, useRef, useState } from "react";
import { useAtomValue } from "jotai";
import moment from "moment";
import { useTranslation } from "react-i18next";
import { ReactToPrint } from "@/Components/ReactToPrint";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import { IconButton, StatusBadge } from "@/Components/UI/Primitives";
import { activeSchoolIdAtom, schoolsAtom } from "@/config/tenantAtoms.js";
import { useDepartments } from "@/hooks/useDepartments.js";
import { ExpenseForm } from "./ExpenseForm";
import { useExpenses, useDeleteExpense } from "@/hooks/useFinancials.js";
import { notifySuccess } from "@/utils/feedback.js";
import { formatCurrency } from "@/utils/i18nDynamic.js";

function formatDateTime(value, locale, fallback = "—") {
	if (!value) return fallback;
	const parsed = moment(value);
	if (!parsed.isValid()) return fallback;
	return parsed.toDate().toLocaleString(locale, {
		day: "2-digit",
		month: "long",
		hour: "2-digit",
		minute: "2-digit",
	});
}

export function Expenses() {
	const { t, i18n } = useTranslation();
	const dateLocale = i18n.language === "ar" ? "ar-DZ" : i18n.language === "fr" ? "fr-FR" : "en-US";
	const activeSchoolId = useAtomValue(activeSchoolIdAtom);
	const schools = useAtomValue(schoolsAtom);
	const { departments: fetchedDepartments } = useDepartments(activeSchoolId);
	const activeSchool = useMemo(
		() => (schools || []).find((s) => String(s.id) === String(activeSchoolId)) || null,
		[schools, activeSchoolId]
	);
	const departmentOptions = useMemo(() => {
		if (Array.isArray(fetchedDepartments) && fetchedDepartments.length > 0) {
			return fetchedDepartments;
		}
		return Array.isArray(activeSchool?.departments) ? activeSchool.departments : [];
	}, [fetchedDepartments, activeSchool]);

	const [expense, setExpense] = useState({});
	const [search, setSearch] = useState("");
	const [departmentFilter, setDepartmentFilter] = useState("all");
	const [sortBy, setSortBy] = useState("created_at");
	const [sortDirection, setSortDirection] = useState("desc");
	const [method, setMethod] = useState("add");
	const [form, setForm] = useState(false);

	const { isLoading, error, reload } = useExpenses({
		sortBy,
		sortDirection,
		search,
		department_id: departmentFilter === "all" ? undefined : departmentFilter,
	});
	const { optimisticExpenses, deleteExpense, deletingId } = useDeleteExpense();

	const prevSchoolIdRef = useRef(activeSchoolId);
	useEffect(() => {
		if (prevSchoolIdRef.current !== activeSchoolId) {
			prevSchoolIdRef.current = activeSchoolId;
			setDepartmentFilter("all");
			reload();
		}
	}, [activeSchoolId, reload]);

	const filteredExpenses = useMemo(() => {
		if (departmentFilter === "all") return optimisticExpenses;
		if (departmentFilter === "school_wide") {
			return optimisticExpenses.filter((exp) => !exp.department_id);
		}
		return optimisticExpenses.filter(
			(exp) => String(exp.department_id || "") === String(departmentFilter)
		);
	}, [optimisticExpenses, departmentFilter]);

	const ComponentRef = useRef(null);

	const showForm = (action, data = {}) => {
		setMethod(action);
		setExpense(data);
		setForm(true);
	};

	const hide = () => setForm(false);

	const handleSort = () => {
		setSortBy("date");
		setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
	};

	const columns = useMemo(
		() => [
			{
				key: "date",
				header: t("colDate"),
				sortable: true,
				sortKey: "date",
				cellClassName: "font-semibold",
				render: (exp) => formatDateTime(exp.date, dateLocale),
			},
			{
				key: "type",
				header: t("colType"),
				render: (exp) =>
					exp.type ? (
						<StatusBadge tone="neutral">{exp.type}</StatusBadge>
					) : (
						<span className="text-muted">—</span>
					),
			},
			{
				key: "department",
				header: t("colDepartmentScope"),
				render: (exp) =>
					exp.department?.name ? (
						<StatusBadge tone="primary">{exp.department.name}</StatusBadge>
					) : (
						<StatusBadge tone="neutral">{t("expenseScopeSchoolWide")}</StatusBadge>
					),
			},
			{
				key: "description",
				header: t("colDescription"),
				nowrap: false,
				cellClassName: "max-w-xs text-muted",
				render: (exp) => exp.description || "—",
			},
			{
				key: "total",
				header: t("amount"),
				mono: true,
				cellClassName: "font-medium",
				render: (exp) => formatCurrency(exp.total, "DZD"),
			},
			{
				key: "user",
				header: t("colUser"),
				render: (exp) => exp.user?.firstname || "—",
			},
			{
				key: "actions",
				header: t("commonActions"),
				type: "actions",
				align: "end",
				skeletonActions: 2,
				render: (exp) => {
					const isRowDeleting = deletingId === exp.id;
					return (
						<>
							<IconButton
								tone="warning"
								size="md"
								aria-label={t("editExpense")}
								dataLabel={`edit-expense-${exp.id}`}
								disabled={deletingId !== null}
								onClick={() => showForm("edit", exp)}
							>
								<i className="fa-solid fa-pen-to-square" aria-hidden="true" />
							</IconButton>
							<IconButton
								tone="danger"
								size="md"
								aria-label={t("deleteExpense")}
								dataLabel={`delete-expense-${exp.id}`}
								loading={isRowDeleting}
								disabled={deletingId !== null}
								onClick={() => deleteExpense(exp.id)}
							>
								<i className="fa-solid fa-trash" aria-hidden="true" />
							</IconButton>
						</>
					);
				},
			},
		],
		[t, dateLocale, deletingId, deleteExpense]
	);

	return (
		<div className="space-y-4">
			<Dialog
				open={form}
				onClose={hide}
				dataLabel="expense-form-dialog"
				title={method === "edit" ? t("editExpense") : t("addExpense")}
				subtitle={t("expenseFormSubtitle")}
				closeLabel={t("close")}
				size="md"
			>
				<ExpenseForm action={method} data={expense} hide={hide} />
			</Dialog>

			<div className="hidden print:block">
				<div ref={ComponentRef} className="print-surface p-4">
					<h4 className="mb-3 text-base font-bold text-slate-900">{t("expensesTitle")}</h4>
					<table className="w-full border-collapse text-sm">
						<thead>
							<tr className="border-b border-slate-300">
								<th className="py-2 text-start font-semibold text-slate-700">{t("colDate")}</th>
								<th className="py-2 text-start font-semibold text-slate-700">{t("colType")}</th>
								<th className="py-2 text-start font-semibold text-slate-700">{t("colDepartmentScope")}</th>
								<th className="py-2 text-start font-semibold text-slate-700">{t("colDescription")}</th>
								<th className="py-2 text-start font-semibold text-slate-700">{t("amount")}</th>
								<th className="py-2 text-start font-semibold text-slate-700">{t("colUser")}</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-slate-200">
							{filteredExpenses.map((exp, idx) => (
								<tr key={exp.id ?? idx}>
									<td className="whitespace-nowrap py-2 font-semibold">
										{formatDateTime(exp.date, dateLocale)}
									</td>
									<td className="whitespace-nowrap py-2">{exp.type || "—"}</td>
									<td className="whitespace-nowrap py-2">
										{exp.department?.name || t("expenseScopeSchoolWide")}
									</td>
									<td className="py-2">{exp.description || "—"}</td>
									<td className="whitespace-nowrap py-2">{formatCurrency(exp.total, "DZD")}</td>
									<td className="whitespace-nowrap py-2">{exp.user?.firstname || "—"}</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			</div>

			<SafeBoundary variant="section" title={t("expensesRenderError")}>
				<DataTable
					dataLabel="expenses-table"
					title={t("expensesTitle")}
					subtitle={t("expensesSubtitle")}
					retryLabel={t("retry")}
					headerActions={
						<>
							<ReactToPrint
								trigger={() => (
									<IconButton
										tone="neutral"
										size="md"
										aria-label={t("printExpenses")}
										dataLabel="print-expenses-btn"
									>
										<i className="fa-solid fa-print" aria-hidden="true" />
									</IconButton>
								)}
								onAfterPrint={() => notifySuccess(t("printingCompleted"))}
								content={() => ComponentRef}
							/>
							<ActionButton
								type="button"
								variant="primary"
								size="sm"
								dataLabel="add-expense-btn"
								onClick={() => showForm("add")}
							>
								<i className="fa-solid fa-plus text-xs" aria-hidden="true" />
								<span>{t("addExpense")}</span>
							</ActionButton>
						</>
					}
					toolbar={
						<div className="flex items-center gap-2">
							<label
								className="text-xs font-medium text-muted"
								htmlFor="expenses-department-filter"
							>
								{t("expenseScopeLabel")}
							</label>
							<select
								id="expenses-department-filter"
								data-label="expenses-department-filter"
								value={departmentFilter}
								onChange={(e) => setDepartmentFilter(e.target.value)}
								className="h-9 rounded-full border border-md-outline-variant bg-md-surface-lowest px-3.5 text-xs font-medium text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
							>
								<option value="all">{t("allDepartments")}</option>
								<option value="school_wide">{t("expenseScopeSchoolWide")}</option>
								{departmentOptions.map((dept) => (
									<option key={dept.id} value={dept.id}>
										{dept.name}
									</option>
								))}
							</select>
						</div>
					}
					search={search}
					onSearchChange={setSearch}
					searchPlaceholder={t("searchExpensesPlaceholder")}
					searchId="expenses-search"
					error={error}
					onRetry={reload}
					loading={isLoading}
					skeletonRows={6}
					columns={columns}
					data={filteredExpenses}
					rowKey={(exp, idx) => exp.id ?? idx}
					sortBy={sortBy === "created_at" ? "date" : sortBy}
					sortDirection={sortDirection}
					onSort={handleSort}
					emptyTitle={search || departmentFilter !== "all" ? t("noMatchingExpenses") : t("noExpensesRecorded")}
					emptyDescription={
						search || departmentFilter !== "all"
							? t("tryAdjustingSearch")
							: t("noExpensesEmptyDesc")
					}
					emptyActionLabel={search || departmentFilter !== "all" ? t("clearSearch") : t("addExpense")}
					onEmptyAction={
						search || departmentFilter !== "all"
							? () => {
									setSearch("");
									setDepartmentFilter("all");
								}
							: () => showForm("add")
					}
				/>
			</SafeBoundary>
		</div>
	);
}
