import { useMemo, useState } from "react";
import moment from "moment";
import { RefreshCw } from "lucide-react";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { SectionHeader, StatusBadge } from "@/Components/UI/Primitives";
import { useUserReceiptsQuery } from "@/hooks/useUsers.js";

function formatCurrency(value) {
	if (value === null || value === undefined || value === "") return "—";
	const num = Number(value);
	return Number.isFinite(num) ? `${num.toFixed(2)} DA` : `${value}.00 DA`;
}

function formatReceiptDate(receipt) {
	const raw = receipt?.created_at ?? receipt?.date;
	if (!raw) return "—";
	const parsed = moment(raw);
	return parsed.isValid() ? parsed.format("DD MMMM, YYYY HH:mm") : String(raw);
}

function formatReceiptType(type) {
	if (!type) return "—";
	return String(type).replace(/_/g, " ");
}

function getReceiptTypeTone(type) {
	const normalized = String(type || "").toLowerCase();
	if (normalized === "deposit" || normalized === "payment" || normalized === "paid") {
		return "success";
	}
	if (normalized === "withdraw" || normalized === "refund") {
		return "warning";
	}
	if (
		normalized === "fee_inscription" ||
		normalized === "inscription" ||
		normalized === "checkout" ||
		normalized === "debt"
	) {
		return "info";
	}
	if (normalized === "session" || normalized === "sessions") {
		return "primary";
	}
	return "neutral";
}

function getDateTimestamp(receipt) {
	const raw = receipt?.created_at ?? receipt?.date;
	if (!raw) return 0;
	const parsed = moment(raw);
	return parsed.isValid() ? parsed.valueOf() : 0;
}

export function MyReceipts() {
	const { receipts, isLoading, error, reload } = useUserReceiptsQuery();
	const [search, setSearch] = useState("");
	const [sortBy, setSortBy] = useState(null);
	const [sortDirection, setSortDirection] = useState("desc");

	const handleSort = (colKey) => {
		if (sortBy === colKey) {
			setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
			return;
		}
		setSortBy(colKey);
		setSortDirection(colKey === "created_at" ? "desc" : "asc");
	};

	const filteredReceipts = useMemo(() => {
		const list = Array.isArray(receipts) ? receipts : [];
		const term = search.trim().toLowerCase();
		if (!term) return list;

		return list.filter((receipt) => {
			const amountText = formatCurrency(receipt.total).toLowerCase();
			const rawTotal = String(receipt.total ?? "").toLowerCase();
			const dateText = formatReceiptDate(receipt).toLowerCase();
			const typeText = formatReceiptType(receipt.type).toLowerCase();
			return (
				amountText.includes(term) ||
				rawTotal.includes(term) ||
				dateText.includes(term) ||
				typeText.includes(term)
			);
		});
	}, [receipts, search]);

	const sortedReceipts = useMemo(() => {
		if (!sortBy) return filteredReceipts;
		const factor = sortDirection === "asc" ? 1 : -1;
		return [...filteredReceipts].sort((a, b) => {
			if (sortBy === "total") {
				const numA = Number(a?.total ?? 0);
				const numB = Number(b?.total ?? 0);
				if (Number.isFinite(numA) && Number.isFinite(numB)) {
					return (numA - numB) * factor;
				}
				return String(a?.total ?? "").localeCompare(String(b?.total ?? "")) * factor;
			}
			if (sortBy === "created_at") {
				return (getDateTimestamp(a) - getDateTimestamp(b)) * factor;
			}
			if (sortBy === "type") {
				return (
					formatReceiptType(a?.type).localeCompare(formatReceiptType(b?.type)) *
					factor
				);
			}
			return 0;
		});
	}, [filteredReceipts, sortBy, sortDirection]);

	const columns = useMemo(
		() => [
			{
				key: "total",
				header: "Amount",
				sortable: true,
				mono: true,
				skeletonWidth: "w-24",
				render: (receipt) => (
					<span className="font-semibold text-foreground">
						{formatCurrency(receipt.total)}
					</span>
				),
			},
			{
				key: "created_at",
				header: "Date",
				sortable: true,
				skeletonWidth: "w-44",
				cellClassName: "text-muted",
				render: (receipt) => formatReceiptDate(receipt),
			},
			{
				key: "type",
				header: "Type",
				sortable: true,
				skeletonWidth: "w-24",
				render: (receipt) =>
					receipt.type ? (
						<StatusBadge tone={getReceiptTypeTone(receipt.type)} className="capitalize">
							{formatReceiptType(receipt.type)}
						</StatusBadge>
					) : (
						<span className="text-muted">—</span>
					),
			},
		],
		[]
	);

	const hasSearch = Boolean(search.trim());
	const countLabel = isLoading
		? "Loading your payment records..."
		: `${sortedReceipts.length} ${sortedReceipts.length === 1 ? "receipt" : "receipts"}`;

	return (
		<SafeBoundary title="Unable to load receipts" onReset={reload}>
			<div className="w-full space-y-6">
				<SectionHeader
					title="Receipts"
					subtitle="Review your payment receipts, amounts, and transaction dates."
					action={
						<ActionButton
							type="button"
							variant="secondary"
							size="sm"
							loading={isLoading}
							loadingText="Refreshing..."
							onClick={reload}
						>
							<RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
							<span>Refresh</span>
						</ActionButton>
					}
				/>

				<DataTable
					title="Receipt history"
					subtitle={countLabel}
					search={search}
					onSearchChange={setSearch}
					searchPlaceholder="Search receipts..."
					searchId="my-receipts-search"
					columns={columns}
					data={sortedReceipts}
					rowKey={(receipt, idx) => receipt.id ?? idx}
					sortBy={sortBy}
					sortDirection={sortDirection}
					onSort={handleSort}
					loading={isLoading}
					skeletonRows={5}
					error={error}
					onRetry={reload}
					emptyTitle={hasSearch ? "No matching receipts" : "No receipts found."}
					emptyDescription={
						hasSearch
							? "Try adjusting your search query."
							: "Your payment receipts will appear here once recorded."
					}
					emptyActionLabel={hasSearch ? "Clear search" : undefined}
					onEmptyAction={hasSearch ? () => setSearch("") : undefined}
				/>
			</div>
		</SafeBoundary>
	);
}
