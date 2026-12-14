import { useCallback, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import moment from "moment";
import { Info, Link2, Pencil, Plus, Trash2 } from "lucide-react";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import { IconButton, StatusBadge } from "@/Components/UI/Primitives";
import { useProducts, useDeleteProduct } from "@/hooks/useProducts.js";
import { Form } from "./Form";

function getQuantityTone(qte) {
	const qty = Number(qte ?? 0);
	if (qty <= 0) return "danger";
	if (qty <= 5) return "warning";
	return "neutral";
}

export function Products() {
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
				header: "Name",
				sortable: true,
				cellClassName: "font-semibold",
				render: (p) => p.name || "—",
			},
			{
				key: "purchase_price",
				header: "Purchase price",
				sortable: true,
				mono: true,
				cellClassName: "text-muted",
				render: (p) =>
					p.purchase_price !== null && p.purchase_price !== undefined
						? `${p.purchase_price}.00 DA`
						: "—",
			},
			{
				key: "price",
				header: "Price",
				sortable: true,
				mono: true,
				cellClassName: "font-semibold text-primary",
				render: (p) =>
					p.price !== null && p.price !== undefined ? `${p.price}.00 DA` : "—",
			},
			{
				key: "qte",
				header: "Quantity",
				sortable: true,
				render: (p) => (
					<StatusBadge tone={getQuantityTone(p.qte)} className="font-mono-num">
						{p.qte ?? 0}
					</StatusBadge>
				),
			},
			{
				key: "level",
				header: "Level",
				sortable: true,
				cellClassName: "text-muted",
				render: (p) => p.level || "—",
			},
			{
				key: "purchase_date",
				header: "Purchase date",
				sortable: true,
				cellClassName: "text-muted",
				render: (p) =>
					p.purchase_date ? moment(p.purchase_date).format("DD MMM YYYY, HH:mm") : "—",
			},
			{
				key: "actions",
				header: "Actions",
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
								onClick={() => navigate(`/library/buy/products/${p.id}`)}
								aria-label="Buy link"
								title="Buy link"
							>
								<Link2 className="h-3.5 w-3.5" aria-hidden="true" />
							</IconButton>
							<IconButton
								tone="info"
								size="sm"
								onClick={() => navigate(`/library/products/${p.id}`)}
								aria-label="Product details"
								title="Product details"
							>
								<Info className="h-3.5 w-3.5" aria-hidden="true" />
							</IconButton>
							<IconButton
								tone="warning"
								size="sm"
								onClick={() => showForm("edit", p)}
								aria-label="Edit product"
								title="Edit product"
							>
								<Pencil className="h-3.5 w-3.5" aria-hidden="true" />
							</IconButton>
							<IconButton
								tone="danger"
								size="sm"
								loading={isDeleting}
								disabled={isDeleting}
								onClick={() => destroy(p.id)}
								aria-label="Delete product"
								title="Delete product"
							>
								<Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
							</IconButton>
						</>
					);
				},
			},
		],
		[destroy, navigate, showForm]
	);

	return (
		<div className="space-y-4">
			<Dialog
				open={form}
				onClose={hide}
				size="md"
				title={method === "edit" ? "Edit product" : "Add product"}
			>
				<Form action={method} data={product} hide={hide} />
			</Dialog>
			<SafeBoundary title="Unable to display products table" onReset={productsQuery.reload}>
				<DataTable
					title="Products"
					subtitle="Manage bookstore inventory, pricing, and direct purchase links"
					headerActions={
						<ActionButton
							type="button"
							variant="primary"
							size="sm"
							onClick={() => showForm("add")}
						>
							<Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
							<span>Add Product</span>
						</ActionButton>
					}
					search={search}
					onSearchChange={handleSearchChange}
					searchPlaceholder="Search products..."
					searchId="library-products-search"
					toolbar={
						<div className="flex items-center gap-2">
							<label htmlFor="products-per-page" className="text-xs font-medium text-muted">
								Rows per page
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
					emptyTitle={search.trim() ? "No matching products" : "No products found"}
					emptyDescription={
						search.trim()
							? "Try adjusting your search query or clearing the filter."
							: "Add a product to manage bookstore inventory and pricing."
					}
					emptyActionLabel={search.trim() ? undefined : "Add Product"}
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
