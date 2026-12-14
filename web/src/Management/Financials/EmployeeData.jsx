import { useRef, useState } from "react";
import moment from "moment";
import { ReactToPrint } from "@/Components/ReactToPrint";
import { NiroReceiptShell } from "@/Components/Receipts/NiroReceiptShell";
import { SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { IconButton } from "@/Components/UI/Primitives";
import { getFileUrl } from "@/services/files.js";
import { notifySuccess } from "@/utils/feedback.js";

function formatCurrency(value) {
	const num = Number(value ?? 0);
	return Number.isFinite(num) ? `${num.toFixed(2)} DA` : `${value ?? 0}.00 DA`;
}

const RECEIPT_COLUMNS = [
	{
		key: "date",
		header: "Date",
		cellClassName: "font-semibold",
		render: (item) => (item.created_at ? moment(item.created_at).format("DD-MMMM hh:mm") : "—"),
	},
	{
		key: "student",
		header: "Student",
		render: (item) => item.user?.firstname || "—",
	},
	{
		key: "price",
		header: "Price",
		mono: true,
		cellClassName: "font-medium",
		render: (item) => formatCurrency(item.total),
	},
];

const EXPENSE_COLUMNS = [
	{
		key: "date",
		header: "Date",
		cellClassName: "font-semibold",
		render: (exp) => (exp.created_at ? moment(exp.created_at).format("DD-MMMM hh:mm") : "—"),
	},
	{
		key: "amount",
		header: "Amount",
		mono: true,
		cellClassName: "font-medium",
		render: (exp) => formatCurrency(exp.total),
	},
	{
		key: "type",
		header: "Type",
		render: (exp) => exp.type || "—",
	},
	{
		key: "description",
		header: "Description",
		nowrap: false,
		cellClassName: "max-w-xs text-muted",
		render: (exp) => exp.description || "—",
	},
];

function ReceiptSectionTable({ title, items, highlightUnpaid = false }) {
	if (!items?.length) return null;

	return (
		<SafeBoundary variant="section" title={`Unable to render ${title}`}>
			<DataTable
				title={title}
				columns={RECEIPT_COLUMNS}
				data={items}
				rowKey={(item, idx) => item.id ?? idx}
				getRowTone={highlightUnpaid ? (item) => (!item.paid ? "danger" : "default") : undefined}
				compact
				bare
			/>
		</SafeBoundary>
	);
}

function PrintSectionList({ title, rows, columns }) {
	if (!rows?.length) return null;
	return (
		<div className="mt-3 hidden print:block">
			<h5 className="mb-1 text-xs font-bold text-slate-700">{title}</h5>
			<table className="w-full border-collapse text-xs">
				<thead>
					<tr className="border-b border-slate-200 text-start text-slate-500">
						{columns.map((col) => (
							<th key={col.key} className="py-1 pe-2 text-start font-semibold">
								{col.label}
							</th>
						))}
					</tr>
				</thead>
				<tbody className="divide-y divide-slate-100">
					{rows.map((row, idx) => (
						<tr key={row.id ?? idx}>
							{columns.map((col) => (
								<td key={col.key} className="py-1 pe-2 text-slate-800">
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

	const hasTransactions =
		Boolean(receipts.fee_inscription?.length) ||
		Boolean(receipts.debt?.length) ||
		Boolean(receipts.sessions?.length) ||
		Boolean(receipts.deposit?.length) ||
		Boolean(receipts.withdraw?.length) ||
		expenses.length > 0;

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
			render: (row) => formatCurrency(row.total),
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
			render: (row) => formatCurrency(row.total),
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
		<div className="w-full overflow-hidden rounded-[24px] border border-md-outline-variant bg-md-surface-lowest">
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

			<div className="flex flex-wrap items-center justify-between gap-4 p-5">
				<div className="flex min-w-0 flex-1 items-center gap-3">
					<div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-md-outline-variant bg-md-surface-container">
						{avatarUrl && !imgError ? (
							<img
								alt={user.firstname || "Employee"}
								className="h-full w-full object-cover"
								src={avatarUrl}
								onError={() => setImgError(true)}
							/>
						) : (
							<div className="flex h-full w-full items-center justify-center text-muted">
								<i className="fa-solid fa-user text-2xl leading-none" aria-hidden="true" />
							</div>
						)}
					</div>
					<div className="flex min-w-0 flex-col gap-0.5 text-start">
						<p className="font-display truncate text-lg font-semibold capitalize text-foreground">
							{user.firstname || "—"}
						</p>
						{user.email ? <p className="truncate text-xs text-muted">{user.email}</p> : null}
						{user.phone_numbers ? (
							<p className="truncate text-xs text-muted">{user.phone_numbers}</p>
						) : null}
					</div>
				</div>

				<div className="flex shrink-0 items-center gap-3 whitespace-nowrap">
					<h4 className="font-mono-num text-lg font-bold text-foreground">
						{formatCurrency(employee?.cumulative_price)}
					</h4>
					<ReactToPrint
						trigger={() => (
							<IconButton
								tone="neutral"
								size="lg"
								aria-label="Print employee financial summary"
								title="Print employee financial summary"
							>
								<i className="fa-solid fa-print leading-none" aria-hidden="true" />
							</IconButton>
						)}
						onAfterPrint={() => notifySuccess("Printing completed successfully")}
						content={() => ComponentRef}
					/>
				</div>
			</div>

			{hasTransactions ? (
				<div className="divide-y divide-md-outline-variant border-t border-md-outline-variant">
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
						<SafeBoundary variant="section" title="Unable to render expenses">
							<DataTable
								title="Expenses"
								columns={EXPENSE_COLUMNS}
								data={expenses}
								rowKey={(exp, idx) => exp.id ?? idx}
								compact
								bare
							/>
						</SafeBoundary>
					) : null}
				</div>
			) : (
				<div className="border-t border-md-outline-variant px-5 py-6 text-center text-xs text-muted">
					No financial transactions recorded for this employee yet.
				</div>
			)}
		</div>
	);
}
