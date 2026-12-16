import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeft, ExternalLink, Pencil, Tag, Trash2 } from "lucide-react";
import { ProductPhotos } from "@/Components/Carousels/ProductPhotos";
import { ActionButton, FormErrorBanner, SafeBoundary } from "@/Components/Resilience";
import { Dialog } from "@/Components/UI/Dialog";
import { EmptyState, IconButton, StatusBadge } from "@/Components/UI/Primitives";
import { useDeleteProduct, useProduct } from "@/hooks/useProducts.js";
import { formatCurrency } from "@/utils/i18nDynamic.js";
import { Form } from "./Form";

function ProductDetailSkeleton() {
	const { t } = useTranslation();
	return (
		<div
			className="flex w-full animate-pulse flex-col gap-6 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5 sm:p-6 lg:flex-row"
			role="status"
			aria-label={t("loadingProduct")}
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
	return formatCurrency(value, "DZD");
}

function formatDateOnly(value, locale) {
	if (!value) return "—";
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return "—";
	return date.toLocaleDateString(locale, {
		year: "numeric",
		month: "short",
		day: "numeric",
	});
}

export function Product() {
	const { t, i18n } = useTranslation();
	const dateLocale =
		i18n.language === "ar" ? "ar-DZ" : i18n.language === "fr" ? "fr-FR" : "en-US";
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
				? { tone: "danger", label: t("outOfStock") }
				: quantity <= 5
					? { tone: "warning", label: t("lowStockCount", { count: quantity }) }
					: { tone: "success", label: t("inStockCount", { count: quantity }) };

	const formattedPurchaseDate = formatDateOnly(product?.purchase_date, dateLocale);
	const ownershipType = product?.ownership_type || "school";
	const teacherUser = product?.author_teacher?.user ?? product?.authorTeacher?.user;
	const authorDisplayName =
		ownershipType === "teacher"
			? [teacherUser?.firstname, teacherUser?.lastname].filter(Boolean).join(" ") ||
				t("ownershipSchoolTeacher", { defaultValue: "School Teacher Author" })
			: ownershipType === "author"
				? product?.author_name || t("ownershipExternalAuthor", { defaultValue: "External Author" })
				: t("ownershipSchoolOwned", { defaultValue: "School-Owned" });
	const authorCutDisplay =
		ownershipType !== "school" &&
		product?.author_cut_value !== null &&
		product?.author_cut_value !== undefined &&
		product?.author_cut_value !== ""
			? product?.author_cut_type === "fixed"
				? `${formatCurrency(product.author_cut_value, "DZD")} / ${t("unitShort", { defaultValue: "unit" })}`
				: `${Number(product.author_cut_value)}%`
			: null;

	return (
		<div className="space-y-6">
			<Dialog
				open={Boolean(form && hasProduct)}
				onClose={hide}
				size="md"
				dataLabel="product-edit-dialog"
				title={t("editProduct")}
				subtitle={product?.name || undefined}
				closeLabel={t("close")}
			>
				{hasProduct ? (
					<Form action={method} data={product} hide={hide} onSuccess={reload} />
				) : null}
			</Dialog>

			<div className="flex flex-wrap items-center justify-between gap-3">
				<ActionButton
					type="button"
					dataLabel="product-back-btn"
					variant="secondary"
					size="sm"
					onClick={() => navigate("/library/products")}
				>
					<ArrowLeft className="h-3.5 w-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
					<span>{t("backToProducts")}</span>
				</ActionButton>

				{hasProduct ? (
					<Link
						to={`/library/buy/products/${product.id}`}
						data-label="product-checkout-link"
						className="inline-flex h-8 items-center justify-center gap-1.5 rounded-full border border-md-outline-variant bg-md-surface-lowest px-3.5 text-xs font-medium leading-none text-foreground transition-[border-radius,background-color] hover:border-md-outline hover:bg-md-surface-high active:rounded-xl"
					>
						<span>{t("openCheckoutPage")}</span>
						<ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />
					</Link>
				) : null}
			</div>

			<SafeBoundary title={t("unableToDisplayProductDetails")} onReset={reload}>
				{isLoading ? (
					<ProductDetailSkeleton />
				) : error ? (
					<div className="space-y-3 rounded-[24px] border border-danger/30 bg-danger/5 p-5">
						<FormErrorBanner message={error} className="border-0 bg-transparent p-0" />
						<ActionButton type="button" variant="secondary" size="sm" onClick={reload}>
							{t("commonRetry")}
						</ActionButton>
					</div>
				) : !hasProduct ? (
					<EmptyState
						title={t("productNotFound")}
						description={t("productNotFoundDesc")}
						actionLabel={t("backToProducts")}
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
											<StatusBadge
												tone={
													ownershipType === "teacher"
														? "primary"
														: ownershipType === "author"
															? "warning"
															: "neutral"
												}
											>
												{authorDisplayName}
											</StatusBadge>
											{authorCutDisplay ? (
												<StatusBadge tone="info" className="font-mono-num">
													{authorCutDisplay}
												</StatusBadge>
											) : null}
										</div>
									</div>

									<div className="flex shrink-0 items-center gap-2">
										<IconButton
											tone="warning"
											size="md"
											dataLabel="product-edit-btn"
											onClick={() => showForm("edit")}
											aria-label={t("editProduct")}
											title={t("editProduct")}
										>
											<Pencil className="h-4 w-4" aria-hidden="true" />
										</IconButton>
										<IconButton
											tone="danger"
											size="md"
											dataLabel="product-delete-btn"
											loading={destroy.deletingId === product.id}
											disabled={destroy.deletingId === product.id}
											onClick={handleDelete}
											aria-label={t("deleteProduct")}
											title={t("deleteProduct")}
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
										<dt className="text-xs font-medium text-muted">{t("purchasePrice")}</dt>
										<dd className="font-mono-num text-sm font-semibold text-foreground">
											{formatPrice(product.purchase_price)}
										</dd>
									</div>
									<div className="space-y-1">
										<dt className="text-xs font-medium text-muted">{t("sellingPrice")}</dt>
										<dd className="font-mono-num text-sm font-semibold text-primary">
											{formatPrice(product.price)}
										</dd>
									</div>
									<div className="space-y-1">
										<dt className="text-xs font-medium text-muted">{t("level")}</dt>
										<dd className="text-sm font-medium text-foreground">
											{product.level || "—"}
										</dd>
									</div>
									<div className="space-y-1">
										<dt className="text-xs font-medium text-muted">{t("purchaseDate")}</dt>
										<dd className="font-mono-num text-sm font-medium text-foreground">
											{formattedPurchaseDate}
										</dd>
									</div>
									<div className="space-y-1">
										<dt className="text-xs font-medium text-muted">
											{t("ownershipCol", { defaultValue: "Ownership & Cut" })}
										</dt>
										<dd className="text-sm font-medium text-foreground">
											{authorDisplayName}
											{authorCutDisplay ? ` (${authorCutDisplay})` : ""}
										</dd>
									</div>
								</dl>
							</div>

							{parsedTags.length > 0 ? (
								<div className="flex flex-wrap items-center gap-2 border-t border-md-outline-variant pt-4">
									<span className="inline-flex items-center gap-1.5 text-xs font-medium text-muted">
										<Tag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
										<span>{t("categories")}</span>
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
