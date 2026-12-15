import { useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Printer } from "lucide-react";
import { SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import { IconButton, StatusBadge } from "@/Components/UI/Primitives";
import { extractApiErrors } from "@/config/axios.js";
import { useMyOrders } from "@/hooks/useOrders.js";
import { fetchOrderReceipt } from "@/services/orders.js";
import { notifyError } from "@/utils/feedback.js";
import { formatCurrency, translateStatus } from "@/utils/i18nDynamic.js";
import { OrderReceipt } from "./OrderReceipt";

function formatDateTime(value, locale) {
	if (!value) return "—";
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return "—";
	return date.toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" });
}

function getStatusTone(status) {
	if (status === "paid") return "success";
	if (status === "canceled") return "danger";
	if (status === "pending") return "warning";
	return "neutral";
}

export function MyOrders() {
	const { t, i18n } = useTranslation();
	const dateLocale =
		i18n.language === "ar" ? "ar-DZ" : i18n.language === "fr" ? "fr-FR" : "en-US";
	const { orders, isLoading, error, reload } = useMyOrders();
	const [search, setSearch] = useState("");
	const [receiptForm, setReceiptForm] = useState(false);
	const [order, setOrder] = useState({});
	const [receipt, setReceipt] = useState({});
	const [actioningId, setActioningId] = useState(null);
	const actioningRef = useRef(null);

	const handlePrint = async (o) => {
		if (!o?.id || actioningRef.current !== null) return;
		actioningRef.current = o.id;
		setActioningId(o.id);
		try {
			const res = await fetchOrderReceipt(o.id);
			setReceipt(res?.receipt ?? {});
			setOrder(res?.order ?? o);
			setReceiptForm(true);
		} catch (err) {
			notifyError(extractApiErrors(err).message);
		} finally {
			actioningRef.current = null;
			setActioningId(null);
		}
	};

	const filteredOrders = useMemo(() => {
		const term = search.trim().toLowerCase();
		if (!term) return orders;
		return orders.filter((o) => {
			const name = (o.client?.user?.firstname || o.client?.name || "").toLowerCase();
			const phone = String(o.client?.user?.phone_numbers ?? o.client?.user?.phone_num ?? "").toLowerCase();
			const status = (o.status ?? "").toLowerCase();
			const total = String(o.total ?? "").toLowerCase();
			return name.includes(term) || phone.includes(term) || status.includes(term) || total.includes(term);
		});
	}, [orders, search]);

	const columns = useMemo(
		() => [
			{
				key: "client",
				header: t("clientName"),
				cellClassName: "font-semibold",
				render: (o) => o.client?.user?.firstname || o.client?.name || "—",
			},
			{
				key: "phone",
				header: t("contactPhoneNumber"),
				mono: true,
				cellClassName: "text-muted",
				render: (o) => o.client?.user?.phone_numbers ?? o.client?.user?.phone_num ?? "—",
			},
			{
				key: "total",
				header: t("total"),
				mono: true,
				cellClassName: "font-semibold",
				render: (o) =>
					o.total !== null && o.total !== undefined
						? formatCurrency(o.total, "DZD")
						: "—",
			},
			{
				key: "status",
				header: t("status"),
				render: (o) => (
					<StatusBadge tone={getStatusTone(o.status)} className="capitalize">
						{translateStatus(o.status)}
					</StatusBadge>
				),
			},
			{
				key: "date",
				header: t("date"),
				cellClassName: "text-muted",
				render: (o) => formatDateTime(o.created_at, dateLocale),
			},
			{
				key: "actions",
				header: t("commonActions"),
				type: "actions",
				skeletonActions: 1,
				render: (o) =>
					o.status === "paid" ? (
						<IconButton
							tone="primary"
							size="sm"
							loading={actioningId === o.id}
							disabled={actioningId === o.id}
							onClick={() => handlePrint(o)}
							aria-label={t("printReceipt")}
							title={t("printReceipt")}
						>
							<Printer className="h-3.5 w-3.5" aria-hidden="true" />
						</IconButton>
					) : null,
			},
		],
		[actioningId, dateLocale, t]
	);

	return (
		<>
			<Dialog
				open={receiptForm}
				onClose={() => setReceiptForm(false)}
				size="md"
				title={t("orderReceipt")}
				closeLabel={t("close")}
			>
				<SafeBoundary title={t("unableToRenderReceipt")}>
					<OrderReceipt receipt={receipt} order={order} hide={() => setReceiptForm(false)} />
				</SafeBoundary>
			</Dialog>
			<SafeBoundary title={t("unableToDisplayYourOrders")} onReset={reload}>
				<DataTable
					title={t("myOrders")}
					search={search}
					onSearchChange={setSearch}
					searchPlaceholder={t("searchOrdersPlaceholder")}
					searchId="my-orders-search"
					columns={columns}
					data={filteredOrders}
					rowKey={(o, idx) => o.id ?? idx}
					loading={isLoading}
					skeletonRows={6}
					error={error}
					onRetry={reload}
					retryLabel={t("commonRetry")}
					emptyMessage={search.trim() ? t("noMatchingOrders") : t("noOrdersFound")}
				/>
			</SafeBoundary>
		</>
	);
}
