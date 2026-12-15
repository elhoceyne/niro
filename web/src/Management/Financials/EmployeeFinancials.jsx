import { useState } from "react";
import { useTranslation } from "react-i18next";
import { SafeBoundary } from "@/Components/Resilience";
import { EmptyState, SearchInput, SectionHeader } from "@/Components/UI/Primitives";
import { EmployeeData } from "./EmployeeData";
import { useEmployeeFinancials } from "@/hooks/useFinancials.js";

export function EmployeeFinancials() {
	const { t } = useTranslation();
	const [search, setSearch] = useState("");
	const employees = useEmployeeFinancials(search);

	return (
		<div className="w-full space-y-6">
			<SectionHeader
				title={t("employeeFinancialsTitle")}
				subtitle={t("employeeFinancialsSubtitle")}
				action={
					<SearchInput
						id="employee-financials-search"
						value={search}
						onChange={setSearch}
						placeholder={t("searchEmployeesPlaceholder")}
						className="w-full sm:w-64"
					/>
				}
			/>

			<SafeBoundary variant="section" title={t("unableToRenderEmployeeFinancials")}>
				{employees?.length ? (
					<div className="space-y-6">
						{employees.map((employee, idx) => (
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
