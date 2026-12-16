import { useMemo, useRef, useState } from "react";
import moment from "moment";
import { useTranslation } from "react-i18next";
import { ReactToPrint } from "@/Components/ReactToPrint";
import { NiroReceiptShell } from "@/Components/Receipts/NiroReceiptShell";
import { SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { IconButton } from "@/Components/UI/Primitives";
import { getFileUrl } from "@/services/files.js";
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

function ReceiptSectionTable({ title, items, highlightUnpaid = false, dataLabel }) {
	const { t, i18n } = useTranslation();
	const dateLocale = i18n.language === "ar" ? "ar-DZ" : i18n.language === "fr" ? "fr-FR" : "en-US";

	const columns = useMemo(
		() => [
			{
				key: "date",
				header: t("colDate"),
				cellClassName: "font-semibold",
				render: (item) => formatDateTime(item.created_at, dateLocale),
			},
			{
				key: "student",
				header: t("colStudent"),
				render: (item) => item.user?.firstname || "—",
			},
			{
				key: "price",
				header: t("colPrice"),
				mono: true,
				cellClassName: "font-medium",
				render: (item) => formatCurrency(item.total, "DZD"),
			},
		],
		[t, dateLocale]
	);

	if (!items?.length) return null;

	return (
		<SafeBoundary variant="section" title={t("unableToRenderSection", { title })}>
			<DataTable
				dataLabel={dataLabel}
				title={title}
				columns={columns}
				data={items}
				rowKey={(item, idx) => item.id ?? idx}
				getRowTone={highlightUnpaid ? (item) => (!item.paid ? "danger" : "default") : undefined}
				retryLabel={t("retry")}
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
	const { t, i18n } = useTranslation();
	const dateLocale = i18n.language === "ar" ? "ar-DZ" : i18n.language === "fr" ? "fr-FR" : "en-US";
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

	const receiptColumns = useMemo(
		() => [
			{
				key: "date",
				label: t("colDate"),
				render: (row) => formatDateTime(row.created_at, dateLocale),
			},
			{
				key: "student",
				label: t("colStudent"),
				render: (row) => row.user?.firstname || "—",
			},
			{
				key: "price",
				label: t("colPrice"),
				render: (row) => formatCurrency(row.total, "DZD"),
			},
		],
		[t, dateLocale]
	);

	const expensePrintColumns = useMemo(
		() => [
			{
				key: "date",
				label: t("colDate"),
				render: (row) => formatDateTime(row.created_at, dateLocale),
			},
			{
				key: "amount",
				label: t("amount"),
				render: (row) => formatCurrency(row.total, "DZD"),
			},
			{
				key: "type",
				label: t("colType"),
				render: (row) => row.type || "—",
			},
			{
				key: "description",
				label: t("colDescription"),
				render: (row) => row.description || "—",
			},
		],
		[t, dateLocale]
	);

	const expenseTableColumns = useMemo(
		() => [
			{
				key: "date",
				header: t("colDate"),
				cellClassName: "font-semibold",
				render: (exp) => formatDateTime(exp.created_at, dateLocale),
			},
			{
				key: "amount",
				header: t("amount"),
				mono: true,
				cellClassName: "font-medium",
				render: (exp) => formatCurrency(exp.total, "DZD"),
			},
			{
				key: "type",
				header: t("colType"),
				render: (exp) => exp.type || "—",
			},
			{
				key: "description",
				header: t("colDescription"),
				nowrap: false,
				cellClassName: "max-w-xs text-muted",
				render: (exp) => exp.description || "—",
			},
		],
		[t, dateLocale]
	);

	const receiptTimestamp = new Date().toLocaleString(dateLocale, {
		dateStyle: "long",
		timeStyle: "short",
	});

	return (
		<div className="w-full overflow-hidden rounded-[24px] border border-md-outline-variant bg-md-surface-lowest">
			<div className="hidden print:block">
				<NiroReceiptShell
					printRef={ComponentRef}
					title={t("employeeFinancialSummary")}
					subtitle={user.firstname || t("roleEmployee")}
					timestamp={receiptTimestamp}
					metadata={[
						{ label: t("roleEmployee"), value: user.firstname || "—" },
						{ label: t("colEmail"), value: user.email || "—" },
						{ label: t("phoneLabel"), value: user.phone_numbers || "—" },
					]}
					total={formatCurrency(employee?.cumulative_price ?? 0, "DZD")}
					totalLabel={t("cumulativeTotal")}
				>
					<PrintSectionList
						title={t("inscriptionFeesTitle")}
						rows={receipts.fee_inscription}
						columns={receiptColumns}
					/>
					<PrintSectionList
						title={t("checkoutsTitle")}
						rows={receipts.debt}
						columns={receiptColumns}
					/>
					<PrintSectionList
						title={t("paidSessionsTitle")}
						rows={receipts.sessions}
						columns={receiptColumns}
					/>
					<PrintSectionList
						title={t("depositsTitle")}
						rows={receipts.deposit}
						columns={receiptColumns}
					/>
					<PrintSectionList
						title={t("withdrawsTitle")}
						rows={receipts.withdraw}
						columns={receiptColumns}
					/>
					<PrintSectionList
						title={t("expensesTitle")}
						rows={expenses}
						columns={expensePrintColumns}
					/>
				</NiroReceiptShell>
			</div>

			<div className="flex flex-wrap items-center justify-between gap-4 p-5">
				<div className="flex min-w-0 flex-1 items-center gap-3">
					<div className="h-20 w-20 shrink-0 overflow-hidden rounded-2xl border border-md-outline-variant bg-md-surface-container">
						{avatarUrl && !imgError ? (
							<img
								alt={user.firstname || t("roleEmployee")}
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
						{formatCurrency(employee?.cumulative_price, "DZD")}
					</h4>
					<ReactToPrint
						trigger={() => (
							<IconButton
								tone="neutral"
								size="lg"
								aria-label={t("printEmployeeSummary")}
								dataLabel={user.id ? `print-employee-summary-${user.id}` : "print-employee-summary"}
							>
								<i className="fa-solid fa-print leading-none" aria-hidden="true" />
							</IconButton>
						)}
						onAfterPrint={() => notifySuccess(t("printingCompleted"))}
						content={() => ComponentRef}
					/>
				</div>
			</div>

			{hasTransactions ? (
				<div className="divide-y divide-md-outline-variant border-t border-md-outline-variant">
					<ReceiptSectionTable
						dataLabel="employee-fees-table"
						title={t("inscriptionFeesTitle")}
						items={receipts.fee_inscription}
						highlightUnpaid={true}
					/>
					<ReceiptSectionTable dataLabel="employee-checkouts-table" title={t("checkoutsTitle")} items={receipts.debt} />
					<ReceiptSectionTable dataLabel="employee-sessions-table" title={t("paidSessionsTitle")} items={receipts.sessions} />
					<ReceiptSectionTable dataLabel="employee-deposits-table" title={t("depositsTitle")} items={receipts.deposit} />
					<ReceiptSectionTable dataLabel="employee-withdraws-table" title={t("withdrawsTitle")} items={receipts.withdraw} />

					{expenses.length > 0 ? (
						<SafeBoundary variant="section" title={t("unableToRenderExpenses")}>
							<DataTable
								dataLabel="employee-expenses-table"
								title={t("expensesTitle")}
								columns={expenseTableColumns}
								data={expenses}
								rowKey={(exp, idx) => exp.id ?? idx}
								retryLabel={t("retry")}
								compact
								bare
							/>
						</SafeBoundary>
					) : null}
				</div>
			) : (
				<div className="border-t border-md-outline-variant px-5 py-6 text-center text-xs text-muted">
					{t("noEmployeeTransactionsYet")}
				</div>
			)}
		</div>
	);
}
