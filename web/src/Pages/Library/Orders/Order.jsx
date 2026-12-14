import { useCallback, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import moment from "moment/moment";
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
import { OrderReceipt } from "./OrderReceipt";

function getStatusTone(status) {
	if (status === "paid") return "success";
	if (status === "canceled") return "danger";
	if (status === "pending") return "warning";
	return "neutral";
}

function formatCurrency(value) {
	const amount = Number(value);
	return Number.isFinite(amount) ? `${amount.toFixed(2)} DA` : "—";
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

export function Order() {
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
		order?.client?.user?.firstname || order?.client?.name || "—";
	const clientPhone =
		order?.client?.user?.phone_numbers ??
		order?.client?.user?.phone_num ??
		order?.client?.phone_numbers ??
		"—";
	const formattedDate = order?.created_at
		? moment(order.created_at).format("MMMM Do YYYY, HH:mm")
		: "—";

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
			title: "Confirm payment",
			text: `Mark this order (${formatCurrency(order.total)}) as paid?`,
			confirmText: "Yes, pay order",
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
			notifySuccess("Order paid successfully");
			reload?.();
		} catch (err) {
			notifyError(extractApiErrors(err).message);
		} finally {
			busyActionRef.current = null;
			setBusyAction(null);
		}
	}, [order, reload]);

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
			title: "Cancel order?",
			text: "Do you want to mark this order as canceled?",
			confirmText: "Yes, cancel it",
			confirmButtonColor: "#d97706",
		});
		if (!confirmed) return;

		busyActionRef.current = "cancel";
		setBusyAction("cancel");
		try {
			await updateOrder(order.id, { action: "canceled" });
			notifySuccess("Order canceled");
			reload?.();
		} catch (err) {
			notifyError(extractApiErrors(err).message);
		} finally {
			busyActionRef.current = null;
			setBusyAction(null);
		}
	}, [order?.id, reload]);

	const columns = useMemo(
		() => [
			{
				key: "product",
				header: "Product",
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
									{product?.name || "Unnamed product"}
								</Link>
							) : (
								<span className="font-semibold text-foreground">
									{product?.name || "Unnamed product"}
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
				header: "Unit price",
				align: "end",
				mono: true,
				cellClassName: "text-muted",
				render: (product) => formatCurrency(product?.price),
			},
			{
				key: "qte",
				header: "Qty",
				align: "center",
				mono: true,
				cellClassName: "font-semibold",
				render: (product) => getProductQuantity(product),
			},
			{
				key: "subtotal",
				header: "Subtotal",
				align: "end",
				mono: true,
				cellClassName: "font-semibold text-primary",
				render: (product) => {
					const price = Number(product?.price);
					if (!Number.isFinite(price)) return "—";
					return formatCurrency(price * getProductQuantity(product));
				},
			},
			{
				key: "actions",
				header: "Actions",
				type: "actions",
				skeletonActions: 2,
				render: (product) => (
					<>
						<IconButton
							tone="neutral"
							size="sm"
							onClick={() => setPreviewProduct(product)}
							aria-label={`View photos for ${product?.name || "product"}`}
							title="View product photos"
						>
							<ImageIcon className="h-3.5 w-3.5" aria-hidden="true" />
						</IconButton>
						{product?.id ? (
							<IconButton
								tone="info"
								size="sm"
								onClick={() => navigate(`/library/buy/products/${product.id}`)}
								aria-label={`Open ${product?.name || "product"}`}
								title="Open product page"
							>
								<ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
							</IconButton>
						) : null}
					</>
				),
			},
		],
		[navigate]
	);

	const hasOrder = Boolean(order?.id);
	const isBusy = busyAction !== null;
	const statusTone = getStatusTone(order?.status);
	const previewTags = parseTags(previewProduct?.tags);

	const summaryFields = [
		{
			key: "client",
			label: "Client",
			icon: <User className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
			value: (
				<span className="font-semibold text-foreground">{clientName}</span>
			),
		},
		{
			key: "phone",
			label: "Phone number",
			icon: <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
			value: (
				<span dir="ltr" className="font-mono-num text-sm text-foreground">
					{clientPhone}
				</span>
			),
		},
		{
			key: "total",
			label: "Total",
			icon: <DollarSign className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
			value: (
				<span className="font-mono-num text-lg font-bold text-primary">
					{formatCurrency(order?.total)}
				</span>
			),
		},
		{
			key: "status",
			label: "Status",
			icon: <Tag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
			value: (
				<StatusBadge tone={statusTone} className="capitalize">
					{order?.status || "unknown"}
				</StatusBadge>
			),
		},
		{
			key: "date",
			label: "Order date",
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
				title="Order receipt"
			>
				<SafeBoundary title="Unable to render order receipt">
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
				title={previewProduct?.name || "Product photos"}
				subtitle={formatCurrency(previewProduct?.price)}
				footer={
					<>
						<ActionButton
							type="button"
							variant="secondary"
							size="sm"
							onClick={() => setPreviewProduct(null)}
						>
							Close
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
								<span>Open product</span>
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
							<span>Order #{order.id}</span>
							<StatusBadge tone={statusTone} className="capitalize">
								{order.status}
							</StatusBadge>
						</span>
					) : (
						"Order details"
					)
				}
				subtitle={
					hasOrder
						? `Placed on ${formattedDate}`
						: "Review order summary, client details, and purchased items."
				}
				action={
					<>
						<ActionButton
							type="button"
							variant="secondary"
							size="sm"
							onClick={() => navigate("/library/orders")}
						>
							<ArrowLeft className="h-3.5 w-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
							<span>Back to orders</span>
						</ActionButton>
						{!isLoading && !error && hasOrder ? (
							<>
								{order.status === "paid" ? (
									<ActionButton
										type="button"
										variant="primary"
										size="sm"
										loading={busyAction === "receipt"}
										disabled={isBusy}
										onClick={handlePrintReceipt}
									>
										<Printer className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
										<span>Print receipt</span>
									</ActionButton>
								) : (
									<ActionButton
										type="button"
										variant="success"
										size="sm"
										loading={busyAction === "pay"}
										disabled={isBusy}
										onClick={handlePay}
									>
										<DollarSign className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
										<span>Pay order</span>
									</ActionButton>
								)}
								{order.status === "pending" ? (
									<ActionButton
										type="button"
										variant="outline"
										size="sm"
										loading={busyAction === "cancel"}
										disabled={isBusy}
										onClick={handleCancel}
									>
										<Ban className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
										<span>Cancel order</span>
									</ActionButton>
								) : null}
							</>
						) : null}
					</>
				}
			/>

			<SafeBoundary title="Unable to display order details" onReset={reload}>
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
								Retry
							</ActionButton>
						</div>
					</div>
				) : !isLoading && !error && !hasOrder ? (
					<EmptyState
						title="Order not found"
						description="This order could not be found or may have been removed."
						actionLabel="Back to orders"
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
							title="Order items"
							subtitle={
								!isLoading && hasOrder
									? `${products.length} ${products.length === 1 ? "item" : "items"} (${totalUnits} ${totalUnits === 1 ? "unit" : "units"})`
									: undefined
							}
							search={search}
							onSearchChange={setSearch}
							searchPlaceholder="Search order items..."
							searchId="order-items-search"
							columns={columns}
							data={filteredProducts}
							rowKey={(product, idx) => product?.id ?? idx}
							loading={isLoading}
							skeletonRows={4}
							error={error}
							onRetry={reload}
							emptyMessage={
								search.trim()
									? "No matching products found in this order."
									: "No products listed for this order."
							}
							footer={
								!isLoading && hasOrder ? (
									<div className="flex flex-wrap items-center justify-between gap-3 text-sm">
										<span className="text-xs font-medium text-muted">
											Showing {filteredProducts.length} of {products.length}{" "}
											{products.length === 1 ? "item" : "items"}
										</span>
										<div className="flex items-center gap-2">
											<span className="text-xs font-medium text-muted">
												Order total
											</span>
											<span className="font-mono-num text-base font-bold text-primary">
												{formatCurrency(order?.total)}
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
