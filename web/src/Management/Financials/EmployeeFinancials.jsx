import { useState } from "react";
import { SafeBoundary } from "@/Components/Resilience";
import { EmptyState, SearchInput } from "@/Components/UI/Primitives";
import { EmployeeData } from "./EmployeeData";
import { useEmployeeFinancials } from "@/hooks/useFinancials.js";

export function EmployeeFinancials() {
	const [search, setSearch] = useState("");
	const employees = useEmployeeFinancials(search);

	return (
		<div className="w-full space-y-6">
			<div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
				<div className="min-w-0">
					<h4 className="font-display text-lg font-semibold text-foreground">
						Financials per employee
					</h4>
					<p className="text-xs text-muted">
						Receipts, checkouts, and expenses grouped by staff member
					</p>
				</div>
				<SearchInput
					id="employee-financials-search"
					value={search}
					onChange={setSearch}
					placeholder="Search employees..."
					className="w-full sm:w-64"
				/>
			</div>

			<SafeBoundary variant="section" title="Unable to render employee financials">
				{employees?.length ? (
					<div className="space-y-6">
						{employees.map((employee, idx) => (
							<SafeBoundary
								key={employee.user?.id ?? idx}
								variant="section"
								title="Unable to render employee summary"
							>
								<EmployeeData employee={employee} />
							</SafeBoundary>
						))}
					</div>
				) : (
					<EmptyState
						title="No employee financial records found"
						description={
							search
								? "Try adjusting your search query."
								: "Employee financial summaries will appear here once transactions are recorded."
						}
					/>
				)}
			</SafeBoundary>
		</div>
	);
}
