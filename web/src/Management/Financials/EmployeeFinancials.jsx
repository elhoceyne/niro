import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
	ActionButton,
	FormErrorBanner,
	SafeBoundary,
	TableSkeleton,
} from "@/Components/Resilience";
import { EmptyState, SearchInput, SectionHeader } from "@/Components/UI/Primitives";
import { EmployeeData } from "./EmployeeData";
import { useEmployeeFinancials } from "@/hooks/useFinancials.js";

export function EmployeeFinancials() {
	const { t } = useTranslation();
	const [search, setSearch] = useState("");
	const { employees, isLoading, error, reload } = useEmployeeFinancials(search);

	const visibleEmployees = useMemo(() => {
		const term = search.trim().toLowerCase();
		if (!term) return employees;
		return (employees ?? []).filter((emp) => {
			const u = emp?.user ?? {};
			const haystack = `${u.firstname ?? ""} ${u.lastname ?? ""} ${u.email ?? ""}`.toLowerCase();
			return haystack.includes(term);
		});
	}, [employees, search]);

	return (
		<div className="w-full space-y-6">
			<SectionHeader
				title={t("employeeFinancialsTitle")}
				subtitle={t("employeeFinancialsSubtitle")}
				action={
					<SearchInput
						id="employee-financials-search"
						dataLabel="employee-financials-search"
						value={search}
						onChange={setSearch}
						placeholder={t("searchEmployeesPlaceholder")}
						className="w-full sm:w-64"
					/>
				}
			/>

			<SafeBoundary variant="section" title={t("unableToRenderEmployeeFinancials")} onReset={reload}>
				{isLoading ? (
					<div className="space-y-6">
						<TableSkeleton rows={4} columns={3} showToolbar hasActions={false} />
						<TableSkeleton rows={4} columns={3} showToolbar hasActions={false} />
					</div>
				) : error ? (
					<div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-danger/30 bg-danger/10 px-4 py-3">
						<FormErrorBanner message={error} className="flex-1 border-0 bg-transparent p-0" />
						<ActionButton
							variant="secondary"
							size="sm"
							dataLabel="employee-financials-retry-btn"
							onClick={reload}
						>
							{t("retry")}
						</ActionButton>
					</div>
				) : visibleEmployees?.length ? (
					<div className="space-y-6">
						{visibleEmployees.map((employee, idx) => (
							<SafeBoundary
								key={employee.user?.id ?? idx}
								variant="section"
								title={t("unableToRenderEmployeeSummary")}
							>
								<EmployeeData employee={employee} />
							</SafeBoundary>
						))}
					</div>
				) : (
					<EmptyState
						title={t("noEmployeeFinancialsFound")}
						description={
							search
								? t("tryAdjustingSearch")
								: t("employeeFinancialsEmptyDesc")
						}
					/>
				)}
			</SafeBoundary>
		</div>
	);
}
