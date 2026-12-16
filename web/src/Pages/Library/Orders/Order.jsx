import { useCallback, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
	ArrowLeft,
	Ban,
	Calendar,
	DollarSign,
	ExternalLink,
	Image as ImageIcon,
	Phone,
	Printer,
	Tag,
	User,
} from "lucide-react";
import { ProductPhotos } from "@/Components/Carousels/ProductPhotos";
import {
	ActionButton,
	FormErrorBanner,
	SafeBoundary,
} from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import {
	EmptyState,
	IconButton,
	SectionHeader,
	StatusBadge,
} from "@/Components/UI/Primitives";
import { extractApiErrors } from "@/config/axios.js";
import { useOrder } from "@/hooks/useOrders.js";
import {
	fetchOrderReceipt,
	payOrder,
	updateOrder,
} from "@/services/orders.js";
import {
	confirmAction,
	notifyError,
	notifySuccess,
} from "@/utils/feedback.js";
import { formatCurrency as formatDynamicCurrency, translateStatus } from "@/utils/i18nDynamic.js";
import { OrderReceipt } from "./OrderReceipt";

function getStatusTone(status) {
	if (status === "paid") return "success";
	if (status === "canceled") return "danger";
	if (status === "pending") return "warning";
	return "neutral";
}

function formatOrderCurrency(value) {
	if (value === null || value === undefined || value === "") return "—";
	const amount = Number(value);
	return Number.isFinite(amount) ? formatDynamicCurrency(amount, "DZD") : "—";
}

function formatDateTime(value, locale) {
	if (!value) return "—";
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return "—";
	return date.toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" });
}

function getProductQuantity(product) {
	const raw = product?.qte ?? product?.pivot?.qte ?? 1;
	const qty = Number(raw);
	return Number.isFinite(qty) && qty > 0 ? qty : 1;
}

function parseTags(tags) {
	if (!tags) return [];
	return String(tags)
		.split(/[,-]/)
		.map((tag) => tag.trim())
		.filter(Boolean);
}

function formatPhones(raw) {
	if (Array.isArray(raw)) {
		return (
			raw
				.map((p) => (typeof p === "string" ? p : p?.value))
				.filter(Boolean)
				.join(", ") || "—"
		);
	}
	return raw ? String(raw) : "—";
}

export function Order() {
	const { t, i18n } = useTranslation();
	const dateLocale =
		i18n.language === "ar" ? "ar-DZ" : i18n.language === "fr" ? "fr-FR" : "en-US";
	const { id } = useParams();
	const navigate = useNavigate();
	const { order, isLoading, error, reload } = useOrder(id);

	const [search, setSearch] = useState("");
	const [busyAction, setBusyAction] = useState(null);
	const busyActionRef = useRef(null);
	const [receiptOpen, setReceiptOpen] = useState(false);
	const [receipt, setReceipt] = useState({});
	const [receiptOrder, setReceiptOrder] = useState({});
	const [previewProduct, setPreviewProduct] = useState(null);

	const clientName =
		[order?.client?.user?.firstname, order?.client?.user?.lastname]
			.filter(Boolean)
			.join(" ") ||
		order?.client?.name ||
		"—";
	const clientPhone = formatPhones(
		order?.client?.user?.phone_numbers ??
			order?.client?.user?.phone_num ??
			order?.client?.phone_numbers
	);
	const formattedDate = formatDateTime(order?.created_at, dateLocale);

	const products = useMemo(
		() => (Array.isArray(order?.products) ? order.products : []),
		[order?.products]
	);

	const filteredProducts = useMemo(() => {
		const term = search.trim().toLowerCase();
		if (!term) return products;
		return products.filter((product) => {
			const name = String(product?.name ?? "").toLowerCase();
			const tags = String(product?.tags ?? "").toLowerCase();
			return name.includes(term) || tags.includes(term);
		});
	}, [products, search]);

	const totalUnits = useMemo(
		() => products.reduce((sum, p) => sum + getProductQuantity(p), 0),
		[products]
	);

	const handlePay = useCallback(async () => {
		if (!order?.id || busyActionRef.current) return;

		const confirmed = await confirmAction({
			title: t("confirmPaymentTitle"),
			text: t("confirmPayOrderText", { amount: formatOrderCurrency(order.total) }),
			confirmText: t("yesPayOrder"),
			cancelText: t("cancel"),
			icon: "question",
			confirmButtonColor: "#16a34a",
		});
		if (!confirmed) return;

		busyActionRef.current = "pay";
		setBusyAction("pay");
		try {
			const res = await payOrder(order.id, { total: order.total });
			const updated = res?.order ?? order;
			setReceipt(res?.receipt ?? updated ?? {});
			setReceiptOrder(updated ?? order);
			setReceiptOpen(true);
			notifySuccess(t("orderPaidSuccess"));
			reload?.();
		} catch (err) {
			notifyError(extractApiErrors(err).message);
		} finally {
			busyActionRef.current = null;
			setBusyAction(null);
		}
	}, [order, reload, t]);

	const handlePrintReceipt = useCallback(async () => {
		if (!order?.id || busyActionRef.current) return;

		busyActionRef.current = "receipt";
		setBusyAction("receipt");
		try {
			const res = await fetchOrderReceipt(order.id);
			setReceipt(res?.receipt ?? {});
			setReceiptOrder(res?.order ?? order);
			setReceiptOpen(true);
		} catch (err) {
			notifyError(extractApiErrors(err).message);
		} finally {
			busyActionRef.current = null;
			setBusyAction(null);
		}
	}, [order]);

	const handleCancel = useCallback(async () => {
		if (!order?.id || busyActionRef.current) return;

		const confirmed = await confirmAction({
			title: t("cancelOrderTitle"),
			text: t("cancelOrderConfirmText"),
			confirmText: t("yesCancelOrder"),
			cancelText: t("cancel"),
			confirmButtonColor: "#d97706",
		});
		if (!confirmed) return;

		busyActionRef.current = "cancel";
		setBusyAction("cancel");
		try {
			await updateOrder(order.id, { action: "canceled" });
			notifySuccess(t("orderCanceledSuccess"));
			reload?.();
		} catch (err) {
			notifyError(extractApiErrors(err).message);
		} finally {
			busyActionRef.current = null;
			setBusyAction(null);
		}
	}, [order?.id, reload, t]);

	const columns = useMemo(
		() => [
			{
				key: "product",
				header: t("product"),
				nowrap: false,
				render: (product) => {
					const tags = parseTags(product?.tags);
					return (
						<div className="min-w-0 space-y-1.5">
							{product?.id ? (
								<Link
									to={`/library/buy/products/${product.id}`}
									className="inline-block font-semibold text-foreground transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
								>
									{product?.name || t("unnamedProduct")}
								</Link>
							) : (
								<span className="font-semibold text-foreground">
									{product?.name || t("unnamedProduct")}
								</span>
							)}
							{tags.length > 0 ? (
								<div className="flex flex-wrap gap-1.5">
									{tags.map((tag, idx) => (
										<span
											key={`${tag}-${idx}`}
											className="inline-flex items-center rounded-full border border-md-outline-variant bg-md-surface-container px-2.5 py-0.5 text-xs font-medium text-muted"
										>
											{tag}
										</span>
									))}
								</div>
							) : null}
						</div>
					);
				},
			},
			{
				key: "price",
				header: t("unitPrice"),
				align: "end",
				mono: true,
				cellClassName: "text-muted",
				render: (product) => formatOrderCurrency(product?.pivot?.price ?? product?.price),
			},
			{
				key: "qte",
				header: t("qtyShort"),
				align: "center",
				mono: true,
				cellClassName: "font-semibold",
				render: (product) => getProductQuantity(product),
			},
			{
				key: "subtotal",
				header: t("subtotal"),
				align: "end",
				mono: true,
				cellClassName: "font-semibold text-primary",
				render: (product) => {
					const rawPrice = product?.pivot?.price ?? product?.price;
					if (rawPrice === null || rawPrice === undefined || rawPrice === "") return "—";
					const price = Number(rawPrice);
					if (!Number.isFinite(price)) return "—";
					return formatOrderCurrency(price * getProductQuantity(product));
				},
			},
			{
				key: "actions",
				header: t("commonActions"),
				type: "actions",
				skeletonActions: 2,
				render: (product) => (
					<>
						<IconButton
							tone="neutral"
							size="sm"
							dataLabel={`order-product-photos-${product.id}`}
							onClick={() => setPreviewProduct(product)}
							aria-label={t("viewPhotosForProduct", {
								name: product?.name || t("product"),
							})}
							title={t("viewProductPhotos")}
						>
							<ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
						</IconButton>
						{product?.id ? (
							<IconButton
								tone="info"
								size="sm"
								dataLabel={`order-open-product-${product.id}`}
								onClick={() => navigate(`/library/buy/products/${product.id}`)}
								aria-label={t("openProductNamed", {
									name: product?.name || t("product"),
								})}
								title={t("openProductPage")}
							>
								<ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
							</IconButton>
						) : null}
					</>
				),
			},
		],
		[navigate, t]
	);

	const hasOrder = Boolean(order?.id);
	const isBusy = busyAction !== null;
	const statusTone = getStatusTone(order?.status);
	const previewTags = parseTags(previewProduct?.tags);

	const summaryFields = [
		{
			key: "client",
			label: t("client"),
			icon: <User className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
			value: (
				<span className="font-semibold text-foreground">{clientName}</span>
			),
		},
		{
			key: "phone",
			label: t("contactPhoneNumber"),
			icon: <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
			value: (
				<span dir="ltr" className="font-mono-num text-sm text-foreground">
					{clientPhone}
				</span>
			),
		},
		{
			key: "total",
			label: t("total"),
			icon: <DollarSign className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
			value: (
				<span className="font-mono-num text-lg font-bold text-primary">
					{formatOrderCurrency(order?.total)}
				</span>
			),
		},
		{
			key: "status",
			label: t("status"),
			icon: <Tag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
			value: (
				<StatusBadge tone={statusTone} className="capitalize">
					{order?.status ? translateStatus(order.status) : t("unknown")}
				</StatusBadge>
			),
		},
		{
			key: "date",
			label: t("orderDate"),
			icon: <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
			value: (
				<span className="font-mono-num text-sm text-muted">
					{formattedDate}
				</span>
			),
		},
	];

	return (
		<div className="flex flex-col gap-6">
			<Dialog
				open={receiptOpen}
				onClose={() => setReceiptOpen(false)}
				size="md"
				dataLabel="order-receipt-dialog"
				title={t("orderReceipt")}
				closeLabel={t("close")}
			>
				<SafeBoundary title={t("unableToRenderReceipt")}>
					<OrderReceipt
						receipt={receipt}
						order={receiptOrder}
						hide={() => setReceiptOpen(false)}
					/>
				</SafeBoundary>
			</Dialog>

			<Dialog
				open={Boolean(previewProduct)}
				onClose={() => setPreviewProduct(null)}
				size="md"
				dataLabel="order-product-preview-dialog"
				title={previewProduct?.name || t("productPhotos")}
				subtitle={formatOrderCurrency(previewProduct?.pivot?.price ?? previewProduct?.price)}
				closeLabel={t("close")}
				footer={
					<>
						<ActionButton
							type="button"
							variant="secondary"
							size="sm"
							onClick={() => setPreviewProduct(null)}
						>
							{t("close")}
						</ActionButton>
						{previewProduct?.id ? (
							<ActionButton
								type="button"
								variant="primary"
								size="sm"
								onClick={() => {
									const productId = previewProduct.id;
									setPreviewProduct(null);
									navigate(`/library/buy/products/${productId}`);
								}}
							>
								<ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
								<span>{t("openProduct")}</span>
							</ActionButton>
						) : null}
					</>
				}
			>
				{previewProduct ? (
					<div className="w-full space-y-4">
						<div className="mx-auto w-full max-w-sm overflow-hidden rounded-[20px] border border-md-outline-variant bg-md-surface-low">
							<SafeBoundary variant="inline" fallback={null}>
								<ProductPhotos product={previewProduct} />
							</SafeBoundary>
						</div>
						{previewTags.length > 0 ? (
							<div className="flex flex-wrap justify-center gap-1.5">
								{previewTags.map((tag, idx) => (
									<span
										key={`${tag}-${idx}`}
										className="rounded-full border border-md-outline-variant bg-md-surface-container px-3 py-1 text-xs font-medium text-muted"
									>
										{tag}
									</span>
								))}
							</div>
						) : null}
					</div>
				) : null}
			</Dialog>

			<SectionHeader
				title={
					hasOrder ? (
						<span className="inline-flex flex-wrap items-center gap-2.5">
							<span>{t("orderHashTitle", { id: order.id })}</span>
							<StatusBadge tone={statusTone} className="capitalize">
								{translateStatus(order.status)}
							</StatusBadge>
						</span>
					) : (
						t("orderDetails")
					)
				}
				subtitle={
					hasOrder
						? t("placedOnDate", { date: formattedDate })
						: t("orderDetailsSub")
				}
				action={
					<>
						<ActionButton
							type="button"
							dataLabel="order-back-btn"
							variant="secondary"
							size="sm"
							onClick={() => navigate("/library/orders")}
						>
							<ArrowLeft className="h-3.5 w-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
							<span>{t("backToOrders")}</span>
						</ActionButton>
						{!isLoading && !error && hasOrder ? (
							<>
								{order.status === "paid" ? (
									<ActionButton
										type="button"
										dataLabel="order-print-receipt-btn"
										variant="primary"
										size="sm"
										loading={busyAction === "receipt"}
										disabled={isBusy}
										onClick={handlePrintReceipt}
									>
										<Printer className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
										<span>{t("printReceipt")}</span>
									</ActionButton>
								) : null}
								{order.status === "pending" ? (
									<ActionButton
										type="button"
										dataLabel="order-pay-btn"
										variant="success"
										size="sm"
										loading={busyAction === "pay"}
										disabled={isBusy}
										onClick={handlePay}
									>
										<DollarSign className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
										<span>{t("payOrder")}</span>
									</ActionButton>
								) : null}
								{order.status === "pending" ? (
									<ActionButton
										type="button"
										dataLabel="order-cancel-btn"
										variant="outline"
										size="sm"
										loading={busyAction === "cancel"}
										disabled={isBusy}
										onClick={handleCancel}
									>
										<Ban className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
										<span>{t("cancelOrder")}</span>
									</ActionButton>
								) : null}
							</>
						) : null}
					</>
				}
			/>

			<SafeBoundary title={t("unableToDisplayOrderDetails")} onReset={reload}>
				{error && !hasOrder ? (
					<div className="space-y-3 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5">
						<FormErrorBanner message={error} />
						<div className="flex justify-end">
							<ActionButton
								type="button"
								variant="secondary"
								size="sm"
								onClick={reload}
							>
								{t("commonRetry")}
							</ActionButton>
						</div>
					</div>
				) : !isLoading && !error && !hasOrder ? (
					<EmptyState
						title={t("orderNotFound")}
						description={t("orderNotFoundSub")}
						actionLabel={t("backToOrders")}
						onAction={() => navigate("/library/orders")}
					/>
				) : (
					<div className="flex flex-col gap-6">
						<div className="grid grid-cols-1 gap-4 rounded-[24px] border border-md-outline-variant bg-md-surface-low p-5 sm:grid-cols-2 lg:grid-cols-5">
							{summaryFields.map(({ key, label, icon, value }) => (
								<div key={key} className="min-w-0 space-y-1.5">
									<div className="flex items-center gap-1.5 text-xs font-medium text-muted">
										{icon}
										<span>{label}</span>
									</div>
									{isLoading ? (
										<div className="h-5 w-28 animate-pulse rounded bg-skeleton" />
									) : (
										<div className="min-w-0 truncate">{value}</div>
									)}
								</div>
							))}
						</div>

						<DataTable
							title={t("orderItems")}
							subtitle={
								!isLoading && hasOrder
									? t("orderItemsSummary", {
											itemsCount: products.length,
											unitsCount: totalUnits,
										})
									: undefined
							}
							search={search}
							onSearchChange={setSearch}
							searchPlaceholder={t("searchOrderItemsPlaceholder")}
							searchId="order-items-search"
							columns={columns}
							data={filteredProducts}
							rowKey={(product, idx) => product?.id ?? idx}
							loading={isLoading}
							skeletonRows={4}
							error={error}
							onRetry={reload}
							retryLabel={t("commonRetry")}
							emptyMessage={
								search.trim()
									? t("noMatchingOrderProducts")
									: t("noOrderProducts")
							}
							footer={
								!isLoading && hasOrder ? (
									<div className="flex flex-wrap items-center justify-between gap-3 text-sm">
										<span className="text-xs font-medium text-muted">
											{t("showingItemsCount", {
												shown: filteredProducts.length,
												total: products.length,
											})}
										</span>
										<div className="flex items-center gap-2">
											<span className="text-xs font-medium text-muted">
												{t("orderTotal")}
											</span>
											<span className="font-mono-num text-base font-bold text-primary">
												{formatOrderCurrency(order?.total)}
											</span>
										</div>
									</div>
								) : null
							}
						/>
					</div>
				)}
			</SafeBoundary>
		</div>
	);
}
