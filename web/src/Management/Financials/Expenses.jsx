import { useRef, useState } from "react";
import moment from "moment";
import { ReactToPrint } from "@/Components/ReactToPrint";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import { IconButton, StatusBadge } from "@/Components/UI/Primitives";
import { ExpenseForm } from "./ExpenseForm";
import { useExpenses, useDeleteExpense } from "@/hooks/useFinancials.js";
import { notifySuccess } from "@/utils/feedback.js";

function formatCurrency(value) {
	const num = Number(value ?? 0);
	return Number.isFinite(num) ? `${num.toFixed(2)} DA` : `${value ?? 0}.00 DA`;
}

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

	const handleSort = () => {
		setSortBy("date");
		setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
	};

	const columns = [
		{
			key: "date",
			header: "Date",
			sortable: true,
			sortKey: "date",
			cellClassName: "font-semibold",
			render: (exp) => (exp.date ? moment(exp.date).format("DD-MMMM hh:mm") : "—"),
		},
		{
			key: "type",
			header: "Type",
			render: (exp) =>
				exp.type ? (
					<StatusBadge tone="neutral">{exp.type}</StatusBadge>
				) : (
					<span className="text-muted">—</span>
				),
		},
		{
			key: "description",
			header: "Description",
			nowrap: false,
			cellClassName: "max-w-xs text-muted",
			render: (exp) => exp.description || "—",
		},
		{
			key: "total",
			header: "Amount",
			mono: true,
			cellClassName: "font-medium",
			render: (exp) => formatCurrency(exp.total),
		},
		{
			key: "user",
			header: "User",
			render: (exp) => exp.user?.firstname || "—",
		},
		{
			key: "actions",
			header: "Actions",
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
							aria-label="Edit expense"
							title="Edit expense"
							disabled={deletingId !== null}
							onClick={() => showForm("edit", exp)}
						>
							<i className="fa-solid fa-pen-to-square" aria-hidden="true" />
						</IconButton>
						<IconButton
							tone="danger"
							size="md"
							aria-label="Delete expense"
							title="Delete expense"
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
	];

	return (
		<div className="space-y-4">
			<Dialog
				open={form}
				onClose={hide}
				title={method === "edit" ? "Edit expense" : "Add expense"}
				subtitle="Enter the expense amount, type, date, and description."
				size="md"
			>
				<ExpenseForm action={method} data={expense} hide={hide} />
			</Dialog>

			<div className="hidden print:block">
				<div ref={ComponentRef} className="print-surface p-4">
					<h4 className="mb-3 text-base font-bold text-slate-900">Expenses</h4>
					<table className="w-full border-collapse text-sm">
						<thead>
							<tr className="border-b border-slate-300">
								<th className="py-2 text-start font-semibold text-slate-700">Date</th>
								<th className="py-2 text-start font-semibold text-slate-700">Type</th>
								<th className="py-2 text-start font-semibold text-slate-700">Description</th>
								<th className="py-2 text-start font-semibold text-slate-700">Amount</th>
								<th className="py-2 text-start font-semibold text-slate-700">User</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-slate-200">
							{optimisticExpenses.map((exp, idx) => (
								<tr key={exp.id ?? idx}>
									<td className="whitespace-nowrap py-2 font-semibold">
										{exp.date ? moment(exp.date).format("DD-MMMM hh:mm") : "—"}
									</td>
									<td className="whitespace-nowrap py-2">{exp.type || "—"}</td>
									<td className="py-2">{exp.description || "—"}</td>
									<td className="whitespace-nowrap py-2">{formatCurrency(exp.total)}</td>
									<td className="whitespace-nowrap py-2">{exp.user?.firstname || "—"}</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			</div>

			<SafeBoundary variant="section" title="Unable to render expenses table">
				<DataTable
					title="Expenses"
					subtitle="Track and manage recorded operational expenses"
					headerActions={
						<>
							<ReactToPrint
								trigger={() => (
									<IconButton
										tone="neutral"
										size="md"
										aria-label="Print expenses"
										title="Print expenses"
									>
										<i className="fa-solid fa-print" aria-hidden="true" />
									</IconButton>
								)}
								onAfterPrint={() => notifySuccess("Printing completed successfully")}
								content={() => ComponentRef}
							/>
							<ActionButton
								type="button"
								variant="primary"
								size="sm"
								onClick={() => showForm("add")}
							>
								<i className="fa-solid fa-plus text-xs" aria-hidden="true" />
								<span>Add expense</span>
							</ActionButton>
						</>
					}
					search={search}
					onSearchChange={setSearch}
					searchPlaceholder="Search expenses..."
					searchId="expenses-search"
					error={error}
					onRetry={reload}
					loading={isLoading}
					skeletonRows={6}
					columns={columns}
					data={optimisticExpenses}
					rowKey={(exp, idx) => exp.id ?? idx}
					sortBy={sortBy === "created_at" ? "date" : sortBy}
					sortDirection={sortDirection}
					onSort={handleSort}
					emptyTitle={search ? "No matching expenses" : "No expenses recorded"}
					emptyDescription={
						search
							? "Try adjusting your search query."
							: "Add your first expense to start tracking spending."
					}
					emptyActionLabel={search ? "Clear search" : "Add expense"}
					onEmptyAction={search ? () => setSearch("") : () => showForm("add")}
				/>
			</SafeBoundary>
		</div>
	);
}
