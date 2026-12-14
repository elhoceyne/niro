import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import moment from "moment";
import { ArrowLeft, ExternalLink, Pencil, Tag, Trash2 } from "lucide-react";
import { ProductPhotos } from "@/Components/Carousels/ProductPhotos";
import { ActionButton, FormErrorBanner, SafeBoundary } from "@/Components/Resilience";
import { Dialog } from "@/Components/UI/Dialog";
import { EmptyState, IconButton, StatusBadge } from "@/Components/UI/Primitives";
import { useDeleteProduct, useProduct } from "@/hooks/useProducts.js";
import { Form } from "./Form";

function ProductDetailSkeleton() {
	return (
		<div
			className="flex w-full animate-pulse flex-col gap-6 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5 sm:p-6 lg:flex-row"
			role="status"
			aria-label="Loading product"
		>
			<div className="aspect-square w-full shrink-0 rounded-[20px] bg-skeleton lg:w-80 xl:w-96" />
			<div className="flex flex-1 flex-col justify-between gap-5">
				<div className="space-y-4">
					<div className="flex items-start justify-between gap-4">
						<div className="min-w-0 flex-1 space-y-2.5">
							<div className="h-7 w-2/3 rounded-full bg-skeleton" />
							<div className="flex items-center gap-2.5">
								<div className="h-6 w-28 rounded-full bg-skeleton" />
								<div className="h-5 w-20 rounded-full bg-skeleton" />
							</div>
						</div>
						<div className="flex shrink-0 items-center gap-2">
							<div className="h-8 w-8 rounded-full bg-skeleton" />
							<div className="h-8 w-8 rounded-full bg-skeleton" />
						</div>
					</div>
					<div className="space-y-2">
						<div className="h-4 w-full rounded-full bg-skeleton" />
						<div className="h-4 w-5/6 rounded-full bg-skeleton" />
					</div>
					<div className="grid grid-cols-2 gap-4 border-t border-md-outline-variant pt-4 sm:grid-cols-4">
						{Array.from({ length: 4 }).map((_, idx) => (
							<div key={idx} className="space-y-2">
								<div className="h-3 w-16 rounded-full bg-skeleton" />
								<div className="h-4 w-20 rounded-full bg-skeleton" />
							</div>
						))}
					</div>
				</div>
				<div className="flex flex-wrap gap-2">
					<div className="h-6 w-16 rounded-full bg-skeleton" />
					<div className="h-6 w-20 rounded-full bg-skeleton" />
				</div>
			</div>
		</div>
	);
}

function formatPrice(value) {
	if (value === null || value === undefined || value === "") return "—";
	return `${value}.00 DA`;
}

export function Product() {
	const { id } = useParams();
	const navigate = useNavigate();
	const [method, setMethod] = useState("edit");
	const [form, setForm] = useState(false);
	const { product, isLoading, error, reload } = useProduct(id);
	const destroy = useDeleteProduct();

	const showForm = (action) => {
		setMethod(action);
		setForm(true);
	};
	const hide = () => setForm(false);

	const handleDelete = async () => {
		if (!product?.id) return;
		const res = await destroy(product.id);
		if (res?.success) {
			navigate("/library/products");
		}
	};

	const hasProduct = Boolean(product?.id);
	const parsedTags = product?.tags
		? String(product.tags)
				.split("-")
				.map((tag) => tag.trim())
				.filter(Boolean)
		: [];

	const quantity =
		product?.qte !== null && product?.qte !== undefined && product?.qte !== ""
			? Number(product.qte)
			: null;
	const stockBadge =
		quantity === null || Number.isNaN(quantity)
			? null
			: quantity <= 0
				? { tone: "danger", label: "Out of stock" }
				: quantity <= 5
					? { tone: "warning", label: `Low stock (${quantity})` }
					: { tone: "success", label: `In stock (${quantity})` };

	const formattedPurchaseDate =
		product?.purchase_date && moment(product.purchase_date).isValid()
			? moment(product.purchase_date).format("DD MMM YYYY")
			: "—";

	return (
		<div className="space-y-6">
			<Dialog
				open={Boolean(form && hasProduct)}
				onClose={hide}
				size="md"
				title="Edit product"
				subtitle={product?.name || undefined}
			>
				{hasProduct ? (
					<Form action={method} data={product} hide={hide} onSuccess={reload} />
				) : null}
			</Dialog>

			<div className="flex flex-wrap items-center justify-between gap-3">
				<ActionButton
					type="button"
					variant="secondary"
					size="sm"
					onClick={() => navigate("/library/products")}
				>
					<ArrowLeft className="h-3.5 w-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
					<span>Back to products</span>
				</ActionButton>

				{hasProduct ? (
					<Link
						to={`/library/buy/products/${product.id}`}
						className="inline-flex h-8 items-center justify-center gap-1.5 rounded-full border border-md-outline-variant bg-md-surface-lowest px-3.5 text-xs font-medium leading-none text-foreground transition-[border-radius,background-color] hover:border-md-outline hover:bg-md-surface-high active:rounded-xl"
					>
						<span>Open checkout page</span>
						<ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />
					</Link>
				) : null}
			</div>

			<SafeBoundary title="Unable to display product details" onReset={reload}>
				{isLoading ? (
					<ProductDetailSkeleton />
				) : error ? (
					<div className="space-y-3 rounded-[24px] border border-danger/30 bg-danger/5 p-5">
						<FormErrorBanner message={error} className="border-0 bg-transparent p-0" />
						<ActionButton type="button" variant="secondary" size="sm" onClick={reload}>
							Retry
						</ActionButton>
					</div>
				) : !hasProduct ? (
					<EmptyState
						title="Product not found"
						description="This product may have been removed or the link is no longer valid."
						actionLabel="Back to products"
						onAction={() => navigate("/library/products")}
					/>
				) : (
					<article
						className="flex w-full flex-col gap-6 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5 sm:p-6 lg:flex-row"
						key={product.id}
					>
						<div className="w-full shrink-0 overflow-hidden rounded-[20px] border border-md-outline-variant bg-md-surface-low lg:w-80 xl:w-96">
							<SafeBoundary variant="inline" fallback={null}>
								<ProductPhotos product={product} />
							</SafeBoundary>
						</div>

						<div className="flex min-w-0 flex-1 flex-col justify-between gap-5">
							<div className="space-y-4">
								<div className="flex items-start justify-between gap-4">
									<div className="min-w-0 flex-1 space-y-2">
										<Link
											to={`/library/buy/products/${product.id}`}
											className="inline-block max-w-full"
										>
											<h1 className="font-display text-xl font-semibold tracking-tight text-foreground break-words transition-colors hover:text-primary sm:text-2xl">
												{product.name}
											</h1>
										</Link>
										<div className="flex flex-wrap items-center gap-2.5">
											<p className="font-mono-num text-lg font-bold text-primary">
												{formatPrice(product.price)}
											</p>
											{stockBadge ? (
												<StatusBadge tone={stockBadge.tone}>
													{stockBadge.label}
												</StatusBadge>
											) : null}
										</div>
									</div>

									<div className="flex shrink-0 items-center gap-2">
										<IconButton
											tone="warning"
											size="md"
											onClick={() => showForm("edit")}
											aria-label="Edit product"
											title="Edit product"
										>
											<Pencil className="h-4 w-4" aria-hidden="true" />
										</IconButton>
										<IconButton
											tone="danger"
											size="md"
											loading={destroy.deletingId === product.id}
											disabled={destroy.deletingId === product.id}
											onClick={handleDelete}
											aria-label="Delete product"
											title="Delete product"
										>
											<Trash2 className="h-4 w-4" aria-hidden="true" />
										</IconButton>
									</div>
								</div>

								{product.description ? (
									<p className="max-w-prose text-sm leading-relaxed text-muted whitespace-pre-line break-words">
										{product.description}
									</p>
								) : null}

								<dl className="grid grid-cols-2 gap-4 border-t border-md-outline-variant pt-4 sm:grid-cols-4">
									<div className="space-y-1">
										<dt className="text-xs font-medium text-muted">Purchase price</dt>
										<dd className="font-mono-num text-sm font-semibold text-foreground">
											{formatPrice(product.purchase_price)}
										</dd>
									</div>
									<div className="space-y-1">
										<dt className="text-xs font-medium text-muted">Selling price</dt>
										<dd className="font-mono-num text-sm font-semibold text-primary">
											{formatPrice(product.price)}
										</dd>
									</div>
									<div className="space-y-1">
										<dt className="text-xs font-medium text-muted">Level</dt>
										<dd className="text-sm font-medium text-foreground">
											{product.level || "—"}
										</dd>
									</div>
									<div className="space-y-1">
										<dt className="text-xs font-medium text-muted">Purchase date</dt>
										<dd className="font-mono-num text-sm font-medium text-foreground">
											{formattedPurchaseDate}
										</dd>
									</div>
								</dl>
							</div>

							{parsedTags.length > 0 ? (
								<div className="flex flex-wrap items-center gap-2 border-t border-md-outline-variant pt-4">
									<span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted">
										<Tag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
										<span>Categories</span>
									</span>
									{parsedTags.map((tag, i) => (
										<span
											key={`${tag}-${i}`}
											className="rounded-full border border-md-outline-variant bg-md-surface-container px-3 py-1 text-xs font-medium text-foreground"
										>
											{tag}
										</span>
									))}
								</div>
							) : null}
						</div>
					</article>
				)}
			</SafeBoundary>
		</div>
	);
}
