import { useRef, useState } from "react";
import moment from "moment";
import { ReactToPrint } from "@/Components/ReactToPrint";
import { FormModal } from "@/Components/Dropdowns/FormModal";
import {
	ActionButton,
	FormErrorBanner,
	InlineSpinner,
	SafeBoundary,
	TableSkeleton,
} from "@/Components/Resilience";
import { ExpenseForm } from "./ExpenseForm";
import { useExpenses, useDeleteExpense } from "@/hooks/useFinancials.js";
import { notifySuccess } from "@/utils/feedback.js";

export function Expenses() {
	const [expense, setExpense] = useState({});
	const [search, setSearch] = useState("");
	const [sortBy, setSortBy] = useState("created_at");
	const [sortDirection, setSortDirection] = useState("desc");
	const [method, setMethod] = useState("add");
	const [form, setForm] = useState(false);

	const { isLoading, error, reload } = useExpenses({ sortBy, sortDirection, search });
	const { optimisticExpenses, deleteExpense, deletingId } = useDeleteExpense();

	const ComponentRef = useRef(null);

	const showForm = (action, data = {}) => {
		setMethod(action);
		setExpense(data);
		setForm(true);
	};

	const hide = () => setForm(false);

	const toggleSort = () => {
		setSortBy("date");
		setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
	};

	return (
		<div className="space-y-4">
			{form && (
				<FormModal hide={hide} title="Expense Form">
					<ExpenseForm action={method} data={expense} hide={hide} />
				</FormModal>
			)}

			<div className="flex flex-wrap items-center justify-between gap-3">
				<h4 className="text-lg font-bold text-foreground">Expenses</h4>
				<div className="flex flex-wrap items-center gap-3">
					<div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-2 shadow-sm">
						<input
							className="bg-transparent text-sm text-foreground placeholder:text-placeholder focus:outline-none"
							type="text"
							value={search}
							onChange={(e) => setSearch(e.target.value)}
							placeholder="Search expenses..."
						/>
						<i className="fa-solid fa-search text-xs text-muted" />
					</div>
					<ReactToPrint
						trigger={() => (
							<button
								type="button"
								aria-label="Print expenses"
								className="flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-surface text-foreground shadow-sm transition-colors hover:bg-surface-elevated"
							>
								<i className="fa-solid fa-print" />
							</button>
						)}
						onAfterPrint={() => notifySuccess("Printing completed successfully")}
						content={() => ComponentRef}
					/>
					<ActionButton type="button" onClick={() => showForm("add")}>
						<i className="fa-solid fa-plus" />
						<span>Add Expense</span>
					</ActionButton>
				</div>
			</div>

			<div className="hidden print:block">
				<div ref={ComponentRef} className="print-surface p-4">
					<h4 className="mb-3 text-base font-bold text-slate-900">Expenses</h4>
					<table className="w-full border-collapse text-sm">
						<thead>
							<tr className="border-b border-slate-300">
								<th className="py-2 text-start font-semibold uppercase text-slate-700">Date</th>
								<th className="py-2 text-start font-semibold uppercase text-slate-700">Type</th>
								<th className="py-2 text-start font-semibold uppercase text-slate-700">Description</th>
								<th className="py-2 text-start font-semibold uppercase text-slate-700">Amount</th>
								<th className="py-2 text-start font-semibold uppercase text-slate-700">User</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-slate-200">
							{optimisticExpenses.map((exp, idx) => (
								<tr key={exp.id ?? idx}>
									<td className="whitespace-nowrap py-2 font-semibold">
										{exp.date ? moment(exp.date).format("DD-MMMM hh:mm") : "—"}
									</td>
									<td className="whitespace-nowrap py-2">{exp.type}</td>
									<td className="py-2">{exp.description}</td>
									<td className="whitespace-nowrap py-2">{exp.total}.00 DA</td>
									<td className="whitespace-nowrap py-2">{exp.user?.firstname || "—"}</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			</div>

			{error && !isLoading ? (
				<div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger/30 bg-danger/10 p-4">
					<FormErrorBanner message={error} className="border-0 bg-transparent p-0" />
					<ActionButton variant="secondary" onClick={reload}>
						Retry
					</ActionButton>
				</div>
			) : null}

			<SafeBoundary
				variant="section"
				title="Unable to render expenses table"
				fallback={<TableSkeleton rows={6} columns={6} />}
			>
				{isLoading ? (
					<TableSkeleton rows={6} columns={6} />
				) : (
					<div className="w-full overflow-auto rounded-xl border border-border bg-surface shadow-sm">
						<table className="w-full border-collapse text-sm">
							<thead className="sticky top-0 bg-surface-elevated whitespace-nowrap">
								<tr>
									<th className="px-4 py-3 text-start text-xs font-semibold uppercase text-muted">
										<button
											type="button"
											onClick={toggleSort}
											aria-label="Sort by date"
											className="me-1.5 inline-flex items-center text-muted hover:text-foreground"
										>
											<i className="fa-solid fa-filter" />
										</button>
										Date
									</th>
									<th className="px-4 py-3 text-start text-xs font-semibold uppercase text-muted">
										Type
									</th>
									<th className="px-4 py-3 text-start text-xs font-semibold uppercase text-muted">
										Description
									</th>
									<th className="px-4 py-3 text-start text-xs font-semibold uppercase text-muted">
										Amount
									</th>
									<th className="px-4 py-3 text-start text-xs font-semibold uppercase text-muted">
										User
									</th>
									<th className="px-4 py-3 text-center text-xs font-semibold uppercase text-muted">
										Actions
									</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-border">
								{optimisticExpenses.length ? (
									optimisticExpenses.map((exp, idx) => {
										const isRowDeleting = deletingId === exp.id;
										return (
											<tr key={exp.id ?? idx} className="bg-surface hover:bg-surface-elevated">
												<th className="whitespace-nowrap px-4 py-3 text-start font-semibold text-foreground">
													{exp.date ? moment(exp.date).format("DD-MMMM hh:mm") : "—"}
												</th>
												<td className="whitespace-nowrap px-4 py-3 text-start text-foreground">
													{exp.type}
												</td>
												<td className="px-4 py-3 text-start text-muted">{exp.description}</td>
												<td className="whitespace-nowrap px-4 py-3 text-start font-medium text-foreground">
													{exp.total}.00 DA
												</td>
												<td className="whitespace-nowrap px-4 py-3 text-start text-foreground">
													{exp.user?.firstname || "—"}
												</td>
												<td className="whitespace-nowrap px-4 py-3">
													<div className="flex items-center justify-center gap-2">
														<button
															type="button"
															aria-label="Edit expense"
															disabled={deletingId !== null}
															onClick={() => showForm("edit", exp)}
															className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-canvas text-foreground transition-colors hover:border-warning hover:text-warning disabled:cursor-not-allowed disabled:opacity-50"
														>
															<i className="fa-solid fa-pen-to-square" />
														</button>
														<button
															type="button"
															aria-label="Delete expense"
															disabled={deletingId !== null}
															onClick={() => deleteExpense(exp.id)}
															className="flex h-8 w-8 items-center justify-center rounded-lg border border-danger/30 bg-danger/10 text-danger transition-colors hover:bg-danger hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
														>
															{isRowDeleting ? (
																<InlineSpinner className="h-3.5 w-3.5" />
															) : (
																<i className="fa-solid fa-trash" />
															)}
														</button>
													</div>
												</td>
											</tr>
										);
									})
								) : (
									<tr>
										<td colSpan={6} className="px-4 py-8 text-center text-muted">
											No expenses found.
										</td>
									</tr>
								)}
							</tbody>
						</table>
					</div>
				)}
			</SafeBoundary>
		</div>
	);
}
