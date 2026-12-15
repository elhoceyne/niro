import { useCallback, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Info, Link2, Pencil, Plus, Trash2, Wallet } from "lucide-react";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import { IconButton, StatusBadge } from "@/Components/UI/Primitives";
import { useProducts, useDeleteProduct } from "@/hooks/useProducts.js";
import { formatCurrency } from "@/utils/i18nDynamic.js";
import { Form } from "./Form";

function formatDateTime(value, locale) {
	if (!value) return "—";
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return "—";
	return date.toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" });
}

function getQuantityTone(qte) {
	const qty = Number(qte ?? 0);
	if (qty <= 0) return "danger";
	if (qty <= 5) return "warning";
	return "neutral";
}

function getOwnershipSummary(product, t) {
	const type = product?.ownership_type || "school";
	if (type === "school") {
		return {
			tone: "neutral",
			label: t("ownershipSchoolOwned", { defaultValue: "School-Owned" }),
			authorName: null,
			cutLabel: null,
		};
	}

	const teacherUser = product?.author_teacher?.user ?? product?.authorTeacher?.user;
	const authorName =
		type === "teacher"
			? [teacherUser?.firstname, teacherUser?.lastname].filter(Boolean).join(" ") ||
				t("ownershipSchoolTeacher", { defaultValue: "School Teacher Author" })
			: product?.author_name || t("ownershipExternalAuthor", { defaultValue: "External Author" });

	const cutVal = product?.author_cut_value;
	const cutType = product?.author_cut_type || "percentage";
	const cutLabel =
		cutVal !== null && cutVal !== undefined && cutVal !== ""
			? cutType === "fixed"
				? `${formatCurrency(cutVal, "DZD")} / ${t("unitShort", { defaultValue: "unit" })}`
				: `${Number(cutVal)}%`
			: null;

	return {
		tone: type === "teacher" ? "primary" : "warning",
		label: authorName,
		authorName,
		cutLabel,
	};
}

export function Products() {
	const { t, i18n } = useTranslation();
	const dateLocale =
		i18n.language === "ar" ? "ar-DZ" : i18n.language === "fr" ? "fr-FR" : "en-US";
	const [method, setMethod] = useState("add");
	const [form, setForm] = useState(false);
	const [product, setProduct] = useState({});
	const [currentPage, setCurrentPage] = useState(1);
	const [perPage, setPerPage] = useState("10");
	const [search, setSearch] = useState("");
	const [sortBy, setSortBy] = useState("created_at");
	const [sortDirection, setSortDirection] = useState("desc");
	const navigate = useNavigate();
	const destroy = useDeleteProduct();

	const productsQuery = useProducts({
		page: currentPage,
		perPage,
		search,
		sortBy,
		sortDirection,
	});
	const products = productsQuery.products ?? [];
	const totalPages = productsQuery.totalPages ?? 1;

	const showForm = useCallback((action, data = {}) => {
		setMethod(action);
		setProduct(data);
		setForm(true);
	}, []);
	const hide = useCallback(() => setForm(false), []);

	const handleSearchChange = useCallback((value) => {
		setSearch(value);
		setCurrentPage(1);
	}, []);

	const handleSort = useCallback((field) => {
		setSortBy((prev) => {
			if (prev === field) {
				setSortDirection((dir) => (dir === "asc" ? "desc" : "asc"));
				return prev;
			}
			setSortDirection("asc");
			return field;
		});
		setCurrentPage(1);
	}, []);

	const columns = useMemo(
		() => [
			{
				key: "name",
				header: t("colName"),
				sortable: true,
				cellClassName: "font-semibold",
				render: (p) => p.name || "—",
			},
			{
				key: "purchase_price",
				header: t("purchasePrice"),
				sortable: true,
				mono: true,
				cellClassName: "text-muted",
				render: (p) =>
					p.purchase_price !== null && p.purchase_price !== undefined
						? formatCurrency(p.purchase_price, "DZD")
						: "—",
			},
			{
				key: "price",
				header: t("price"),
				sortable: true,
				mono: true,
				cellClassName: "font-semibold text-primary",
				render: (p) =>
					p.price !== null && p.price !== undefined
						? formatCurrency(p.price, "DZD")
						: "—",
			},
			{
				key: "qte",
				header: t("quantity"),
				sortable: true,
				render: (p) => (
					<StatusBadge tone={getQuantityTone(p.qte)} className="font-mono-num">
						{p.qte ?? 0}
					</StatusBadge>
				),
			},
			{
				key: "ownership_type",
				header: t("ownershipCol", { defaultValue: "Ownership & Cut" }),
				sortable: true,
				render: (p) => {
					const info = getOwnershipSummary(p, t);
					return (
						<div className="flex flex-wrap items-center gap-1.5">
							<StatusBadge tone={info.tone}>{info.label}</StatusBadge>
							{info.cutLabel ? (
								<StatusBadge tone="info" className="font-mono-num">
									{info.cutLabel}
								</StatusBadge>
							) : null}
						</div>
					);
				},
			},
			{
				key: "level",
				header: t("level"),
				sortable: true,
				cellClassName: "text-muted",
				render: (p) => p.level || "—",
			},
			{
				key: "purchase_date",
				header: t("purchaseDate"),
				sortable: true,
				cellClassName: "text-muted",
				render: (p) => formatDateTime(p.purchase_date, dateLocale),
			},
			{
				key: "actions",
				header: t("commonActions"),
				type: "actions",
				align: "end",
				skeletonActions: 4,
				render: (p) => {
					const isDeleting = destroy.deletingId === p.id;
					return (
						<>
							<IconButton
								tone="primary"
								size="sm"
								dataLabel={`product-buy-link-${p.id}`}
								onClick={() => navigate(`/library/buy/products/${p.id}`)}
								aria-label={t("buyLink")}
								title={t("buyLink")}
							>
								<Link2 className="h-3.5 w-3.5" aria-hidden="true" />
							</IconButton>
							<IconButton
								tone="info"
								size="sm"
								dataLabel={`product-details-${p.id}`}
								onClick={() => navigate(`/library/products/${p.id}`)}
								aria-label={t("productDetails")}
								title={t("productDetails")}
							>
								<Info className="h-3.5 w-3.5" aria-hidden="true" />
							</IconButton>
							<IconButton
								tone="warning"
								size="sm"
								dataLabel={`edit-product-${p.id}`}
								onClick={() => showForm("edit", p)}
								aria-label={t("editProduct")}
								title={t("editProduct")}
							>
								<Pencil className="h-3.5 w-3.5" aria-hidden="true" />
							</IconButton>
							<IconButton
								tone="danger"
								size="sm"
								dataLabel={`delete-product-${p.id}`}
								loading={isDeleting}
								disabled={isDeleting}
								onClick={() => destroy(p.id)}
								aria-label={t("deleteProduct")}
								title={t("deleteProduct")}
							>
								<Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
							</IconButton>
						</>
					);
				},
			},
		],
		[dateLocale, destroy, navigate, showForm, t]
	);

	return (
		<div className="space-y-4">
			<Dialog
				open={form}
				onClose={hide}
				size="md"
				dataLabel="product-form-dialog"
				title={method === "edit" ? t("editProduct") : t("addProduct")}
				closeLabel={t("close")}
			>
				<Form action={method} data={product} hide={hide} />
			</Dialog>
			<SafeBoundary title={t("unableToDisplayProductsTable")} onReset={productsQuery.reload}>
				<DataTable
					dataLabel="library-products-table"
					title={t("products")}
					subtitle={t("productsSubtitle")}
					headerActions={
						<div className="flex flex-wrap items-center gap-2">
							<ActionButton
								type="button"
								variant="secondary"
								size="sm"
								dataLabel="nav-author-payouts"
								onClick={() => navigate("/library/dashboard?tab=author-payouts")}
							>
								<Wallet className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
								<span>{t("authorPayoutsTitle", { defaultValue: "Author Royalties" })}</span>
							</ActionButton>
							<ActionButton
								type="button"
								variant="primary"
								size="sm"
								dataLabel="add-product-btn"
								onClick={() => showForm("add")}
							>
								<Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
								<span>{t("addProduct")}</span>
							</ActionButton>
						</div>
					}
					search={search}
					onSearchChange={handleSearchChange}
					searchPlaceholder={t("searchProductsPlaceholder")}
					searchId="library-products-search"
					toolbar={
						<div className="flex items-center gap-2">
							<label htmlFor="products-per-page" className="text-xs font-medium text-muted">
								{t("rowsPerPage")}
							</label>
							<select
								id="products-per-page"
								className="h-9 rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 text-xs text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
								value={perPage}
								onChange={(e) => {
									setPerPage(e.target.value);
									setCurrentPage(1);
								}}
							>
								<option value="5">5</option>
								<option value="10">10</option>
								<option value="20">20</option>
								<option value="50">50</option>
							</select>
						</div>
					}
					columns={columns}
					data={products}
					rowKey={(p, idx) => p.id ?? idx}
					sortBy={sortBy}
					sortDirection={sortDirection}
					onSort={handleSort}
					loading={productsQuery.isLoading}
					skeletonRows={6}
					error={productsQuery.error}
					onRetry={productsQuery.reload}
					retryLabel={t("commonRetry")}
					emptyTitle={search.trim() ? t("noMatchingProducts") : t("noProductsFound")}
					emptyDescription={
						search.trim()
							? t("noMatchingProductsAdminSub")
							: t("noProductsFoundSub")
					}
					emptyActionLabel={search.trim() ? undefined : t("addProduct")}
					onEmptyAction={search.trim() ? undefined : () => showForm("add")}
					pagination={{
						currentPage,
						totalPages,
						onPageChange: setCurrentPage,
						disabled: productsQuery.isLoading,
					}}
				/>
			</SafeBoundary>
		</div>
	);
}
