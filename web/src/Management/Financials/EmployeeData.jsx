import { useRef, useState } from "react";
import moment from "moment";
import { ReactToPrint } from "@/Components/ReactToPrint";
import { NiroReceiptShell } from "@/Components/Receipts/NiroReceiptShell";
import { SafeBoundary, TableSkeleton } from "@/Components/Resilience";
import { getFileUrl } from "@/services/files.js";
import { notifySuccess } from "@/utils/feedback.js";

function ReceiptSectionTable({ title, items, highlightUnpaid = false }) {
	if (!items?.length) return null;

	return (
		<div className="space-y-2">
			<h5 className="text-sm font-semibold text-foreground">{title}</h5>
			<SafeBoundary
				variant="section"
				title={`Unable to render ${title}`}
				fallback={<TableSkeleton rows={3} columns={3} />}
			>
				<div className="w-full overflow-auto rounded-xl border border-border bg-surface shadow-sm">
					<table className="w-full border-collapse text-sm">
						<thead className="sticky top-0 bg-surface-elevated whitespace-nowrap">
							<tr>
								<th className="px-4 py-2.5 text-left text-xs font-semibold uppercase text-muted">
									Date
								</th>
								<th className="px-4 py-2.5 text-left text-xs font-semibold uppercase text-muted">
									Student
								</th>
								<th className="px-4 py-2.5 text-left text-xs font-semibold uppercase text-muted">
									Price
								</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-border">
							{items.map((item, idx) => {
								const rowClass =
									highlightUnpaid && !item.paid
										? "bg-danger/10"
										: "bg-surface hover:bg-surface-elevated";
								return (
									<tr key={item.id ?? idx} className={rowClass}>
										<th className="whitespace-nowrap px-4 py-2.5 text-left font-semibold text-foreground">
											{item.created_at ? moment(item.created_at).format("DD-MMMM hh:mm") : "—"}
										</th>
										<td className="whitespace-nowrap px-4 py-2.5 text-left text-foreground">
											{item.user?.firstname || "—"}
										</td>
										<td className="whitespace-nowrap px-4 py-2.5 text-left font-medium text-foreground">
											{item.total ?? 0}.00 DA
										</td>
									</tr>
								);
							})}
						</tbody>
					</table>
				</div>
			</SafeBoundary>
		</div>
	);
}

function PrintSectionList({ title, rows, columns }) {
	if (!rows?.length) return null;
	return (
		<div className="mt-3">
			<h5 className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-700">
				{title}
			</h5>
			<table className="w-full border-collapse text-xs">
				<thead>
					<tr className="border-b border-slate-200 text-left text-slate-500">
						{columns.map((col) => (
							<th key={col.key} className="py-1 pr-2 font-semibold">
								{col.label}
							</th>
						))}
					</tr>
				</thead>
				<tbody className="divide-y divide-slate-100">
					{rows.map((row, idx) => (
						<tr key={row.id ?? idx}>
							{columns.map((col) => (
								<td key={col.key} className="py-1 pr-2 text-slate-800">
									{col.render(row)}
								</td>
							))}
						</tr>
					))}
				</tbody>
			</table>
		</div>
	);
}

export function EmployeeData({ employee }) {
	const ComponentRef = useRef(null);
	const [imgError, setImgError] = useState(false);

	const user = employee?.user ?? {};
	const receipts = employee?.employee_receipts ?? {};
	const expenses = employee?.expenses ?? [];
	const avatarUrl = getFileUrl(user.profile_picture?.url);

	const receiptColumns = [
		{
			key: "date",
			label: "Date",
			render: (row) => (row.created_at ? moment(row.created_at).format("DD-MMMM hh:mm") : "—"),
		},
		{
			key: "student",
			label: "Student",
			render: (row) => row.user?.firstname || "—",
		},
		{
			key: "price",
			label: "Price",
			render: (row) => `${row.total ?? 0}.00 DA`,
		},
	];

	const expenseColumns = [
		{
			key: "date",
			label: "Date",
			render: (row) => (row.created_at ? moment(row.created_at).format("DD-MMMM hh:mm") : "—"),
		},
		{
			key: "amount",
			label: "Amount",
			render: (row) => `${row.total ?? 0}.00 DA`,
		},
		{
			key: "type",
			label: "Type",
			render: (row) => row.type || "—",
		},
		{
			key: "description",
			label: "Description",
			render: (row) => row.description || "—",
		},
	];

	return (
		<div className="space-y-4 rounded-xl border border-border bg-surface p-5 shadow-sm">
			<div className="hidden print:block">
				<NiroReceiptShell
					printRef={ComponentRef}
					title="Employee Financial Summary"
					subtitle={user.firstname || "Employee"}
					metadata={[
						{ label: "Employee", value: user.firstname || "—" },
						{ label: "Email", value: user.email || "—" },
						{ label: "Phone", value: user.phone_numbers || "—" },
					]}
					total={Number(employee?.cumulative_price ?? 0)}
					totalLabel="Cumulative Total"
				>
					<PrintSectionList
						title="Inscription Fees"
						rows={receipts.fee_inscription}
						columns={receiptColumns}
					/>
					<PrintSectionList
						title="Checkouts"
						rows={receipts.debt}
						columns={receiptColumns}
					/>
					<PrintSectionList
						title="Paid Sessions"
						rows={receipts.sessions}
						columns={receiptColumns}
					/>
					<PrintSectionList
						title="Deposits"
						rows={receipts.deposit}
						columns={receiptColumns}
					/>
					<PrintSectionList
						title="Withdraws"
						rows={receipts.withdraw}
						columns={receiptColumns}
					/>
					<PrintSectionList
						title="Expenses"
						rows={expenses}
						columns={expenseColumns}
					/>
				</NiroReceiptShell>
			</div>

			<div className="flex flex-wrap items-center justify-between gap-4">
				<div className="flex flex-1 items-center gap-3">
					<div className="h-20 w-20 shrink-0 overflow-hidden rounded-xl border border-border bg-surface-elevated shadow-sm">
						{avatarUrl && !imgError ? (
							<img
								alt={user.firstname || "Employee"}
								className="h-full w-full object-cover"
								src={avatarUrl}
								onError={() => setImgError(true)}
							/>
						) : (
							<div className="flex h-full w-full items-center justify-center text-muted">
								<i className="fa-solid fa-user text-2xl" />
							</div>
						)}
					</div>
					<div className="flex flex-col gap-0.5">
						<p className="text-lg font-bold capitalize text-foreground">
							{user.firstname || "—"}
						</p>
						{user.email ? <small className="text-muted">{user.email}</small> : null}
						{user.phone_numbers ? (
							<small className="text-muted">{user.phone_numbers}</small>
						) : null}
					</div>
				</div>

				<div className="flex items-center gap-3 whitespace-nowrap font-mono">
					<h4 className="text-lg font-bold text-foreground">
						{employee?.cumulative_price ?? 0}.00 DA
					</h4>
					<ReactToPrint
						trigger={() => (
							<button
								type="button"
								aria-label="Print employee financial summary"
								className="flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-canvas text-foreground shadow-sm transition-colors hover:bg-surface-elevated"
							>
								<i className="fa-solid fa-print" />
							</button>
						)}
						onAfterPrint={() => notifySuccess("Printing completed successfully")}
						content={() => ComponentRef}
					/>
				</div>
			</div>

			<ReceiptSectionTable
				title="Inscription Fees"
				items={receipts.fee_inscription}
				highlightUnpaid={true}
			/>
			<ReceiptSectionTable title="Checkouts" items={receipts.debt} />
			<ReceiptSectionTable title="Paid Sessions" items={receipts.sessions} />
			<ReceiptSectionTable title="Deposits" items={receipts.deposit} />
			<ReceiptSectionTable title="Withdraws" items={receipts.withdraw} />

			{expenses.length > 0 ? (
				<div className="space-y-2">
					<h5 className="text-sm font-semibold text-foreground">Expenses</h5>
					<SafeBoundary
						variant="section"
						title="Unable to render expenses"
						fallback={<TableSkeleton rows={3} columns={4} />}
					>
						<div className="w-full overflow-auto rounded-xl border border-border bg-surface shadow-sm">
							<table className="w-full border-collapse text-sm">
								<thead className="sticky top-0 bg-surface-elevated whitespace-nowrap">
									<tr>
										<th className="px-4 py-2.5 text-left text-xs font-semibold uppercase text-muted">
											Date
										</th>
										<th className="px-4 py-2.5 text-left text-xs font-semibold uppercase text-muted">
											Amount
										</th>
										<th className="px-4 py-2.5 text-left text-xs font-semibold uppercase text-muted">
											Type
										</th>
										<th className="px-4 py-2.5 text-left text-xs font-semibold uppercase text-muted">
											Description
										</th>
									</tr>
								</thead>
								<tbody className="divide-y divide-border">
									{expenses.map((exp, idx) => (
										<tr key={exp.id ?? idx} className="bg-surface hover:bg-surface-elevated">
											<th className="whitespace-nowrap px-4 py-2.5 text-left font-semibold text-foreground">
												{exp.created_at ? moment(exp.created_at).format("DD-MMMM hh:mm") : "—"}
											</th>
											<td className="whitespace-nowrap px-4 py-2.5 text-left font-medium text-foreground">
												{exp.total ?? 0}.00 DA
											</td>
											<td className="whitespace-nowrap px-4 py-2.5 text-left text-foreground">
												{exp.type}
											</td>
											<td className="px-4 py-2.5 text-left text-muted">{exp.description}</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
					</SafeBoundary>
				</div>
			) : null}
		</div>
	);
}
