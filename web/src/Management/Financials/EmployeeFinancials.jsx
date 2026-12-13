import { useState } from "react";
import { SafeBoundary, TableSkeleton } from "@/Components/Resilience";
import { EmployeeData } from "./EmployeeData";
import { useEmployeeFinancials } from "@/hooks/useFinancials.js";

export function EmployeeFinancials() {
	const [search, setSearch] = useState("");
	const employees = useEmployeeFinancials(search);

	return (
		<div className="space-y-6">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<h4 className="text-lg font-bold text-foreground">Financials Per Employee</h4>
				<div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-2 shadow-sm">
					<input
						className="bg-transparent text-sm text-foreground placeholder:text-placeholder focus:outline-none"
						type="text"
						value={search}
						onChange={(e) => setSearch(e.target.value)}
						placeholder="Search employees..."
					/>
					<i className="fa-solid fa-search text-xs text-muted" />
				</div>
			</div>

			<SafeBoundary
				variant="section"
				title="Unable to render employee financials"
				fallback={<TableSkeleton rows={5} columns={3} />}
			>
				{employees?.length ? (
					<div className="space-y-8">
						{employees.map((employee, idx) => (
							<SafeBoundary
								key={employee.user?.id ?? idx}
								variant="section"
								title="Unable to render employee summary"
								fallback={<TableSkeleton rows={4} columns={3} />}
							>
								<EmployeeData employee={employee} />
							</SafeBoundary>
						))}
					</div>
				) : (
					<div className="rounded-xl border border-border bg-surface p-8 text-center text-sm text-muted">
						No employee financial records found.
					</div>
				)}
			</SafeBoundary>
		</div>
	);
}
