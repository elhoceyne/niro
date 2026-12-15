import { useCallback, useMemo, useState } from "react";
import moment from "moment";
import { useTranslation } from "react-i18next";
import { RefreshCw } from "lucide-react";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { SectionHeader, StatusBadge } from "@/Components/UI/Primitives";
import { useUserReceiptsQuery } from "@/hooks/useUsers.js";
import { formatCurrency } from "@/utils/i18nDynamic.js";

function formatReceiptAmount(value) {
	if (value === null || value === undefined || value === "") return "—";
	return formatCurrency(value, "DZD");
}

function formatReceiptDate(receipt, locale) {
	const raw = receipt?.created_at ?? receipt?.date;
	if (!raw) return "—";
	const parsed = moment(raw);
	return parsed.isValid()
		? parsed.toDate().toLocaleString(locale, {
				day: "2-digit",
				month: "long",
				year: "numeric",
				hour: "2-digit",
				minute: "2-digit",
				hour12: false,
			})
		: String(raw);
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
	const { t, i18n } = useTranslation();
	const locale = i18n.language === "ar" ? "ar-DZ" : i18n.language === "fr" ? "fr-FR" : "en-US";
	const { receipts, isLoading, error, reload } = useUserReceiptsQuery();
	const [search, setSearch] = useState("");
	const [sortBy, setSortBy] = useState(null);
	const [sortDirection, setSortDirection] = useState("desc");

	const formatReceiptType = useCallback(
		(type) => {
			if (!type) return "—";
			const normalized = String(type).trim().toLowerCase().replace(/\s+/g, "_");
			return t(`receiptType_${normalized}`, {
				defaultValue: String(type).replace(/_/g, " "),
			});
		},
		[t]
	);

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
			const amountText = formatReceiptAmount(receipt.total).toLowerCase();
			const rawTotal = String(receipt.total ?? "").toLowerCase();
			const dateText = formatReceiptDate(receipt, locale).toLowerCase();
			const typeText = formatReceiptType(receipt.type).toLowerCase();
			return (
				amountText.includes(term) ||
				rawTotal.includes(term) ||
				dateText.includes(term) ||
				typeText.includes(term)
			);
		});
	}, [receipts, search, locale, formatReceiptType]);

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
	}, [filteredReceipts, sortBy, sortDirection, formatReceiptType]);

	const columns = useMemo(
		() => [
			{
				key: "total",
				header: t("amount"),
				sortable: true,
				mono: true,
				skeletonWidth: "w-24",
				render: (receipt) => (
					<span className="font-semibold text-foreground">
						{formatReceiptAmount(receipt.total)}
					</span>
				),
			},
			{
				key: "created_at",
				header: t("dateLabel"),
				sortable: true,
				skeletonWidth: "w-44",
				cellClassName: "text-muted",
				render: (receipt) => formatReceiptDate(receipt, locale),
			},
			{
				key: "type",
				header: t("typeLabel"),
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
		[t, locale, formatReceiptType]
	);

	const hasSearch = Boolean(search.trim());
	const countLabel = isLoading
		? t("loadingPaymentRecords")
		: t(sortedReceipts.length === 1 ? "receiptCountSingular" : "receiptCountPlural", {
				count: sortedReceipts.length,
			});

	return (
		<SafeBoundary title={t("unableToLoadReceipts")} onReset={reload}>
			<div className="w-full space-y-6">
				<SectionHeader
					title={t("receiptsTitle")}
					subtitle={t("receiptsSubtitle")}
					action={
						<ActionButton
							type="button"
							variant="secondary"
							size="sm"
							loading={isLoading}
							loadingText={t("refreshing")}
							onClick={reload}
						>
							<RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
							<span>{t("refresh")}</span>
						</ActionButton>
					}
				/>

				<DataTable
					title={t("receiptHistory")}
					subtitle={countLabel}
					search={search}
					onSearchChange={setSearch}
					searchPlaceholder={t("searchReceiptsPlaceholder")}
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
					retryLabel={t("commonRetry")}
					emptyTitle={hasSearch ? t("noMatchingReceipts") : t("noReceiptsFound")}
					emptyDescription={
						hasSearch
							? t("adjustSearchQuery")
							: t("receiptsEmptyDesc")
					}
					emptyActionLabel={hasSearch ? t("clearSearch") : undefined}
					onEmptyAction={hasSearch ? () => setSearch("") : undefined}
				/>
			</div>
		</SafeBoundary>
	);
}
