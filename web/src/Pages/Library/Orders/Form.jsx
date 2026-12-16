import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Plus, Trash2 } from "lucide-react";
import { z } from "zod";
import { SelectOption } from "@/Components/Dropdowns/SelectOption";
import {
	ActionButton,
	FieldError,
	FormErrorBanner,
} from "@/Components/Resilience";
import { Dialog } from "@/Components/UI/Dialog";
import { IconButton } from "@/Components/UI/Primitives";
import { ClientForm } from "../Clients/ClientForm";
import { fetchClients } from "@/services/clients.js";
import { fetchProducts } from "@/services/products.js";
import { useOrderMutation } from "@/hooks/useOrders.js";
import { formatCurrency } from "@/utils/i18nDynamic.js";
import { validateSchema } from "@/utils/validation.js";

function buildOrderSchema(t) {
	return z.object({
		clientId: z
			.string({ error: t("valFieldRequired", { field: t("client") }) })
			.trim()
			.min(1, t("valFieldRequired", { field: t("client") })),
		products: z
			.array(
				z.object({
					id: z
						.string({ error: t("valFieldRequired", { field: t("product") }) })
						.trim()
						.min(1, t("valFieldRequired", { field: t("product") })),
					qte: z.coerce
						.number({ error: t("valMustBeNumber", { field: t("quantity") }) })
						.refine(
							(n) => Number.isFinite(n) && n > 0,
							t("valMustBeGreaterThanZero", { field: t("quantity") })
						),
				})
			)
			.min(1, t("valAtLeastOneProduct")),
	});
}

export function Form({ hide }) {
	const { t } = useTranslation();
	const orderSchema = useMemo(() => buildOrderSchema(t), [t]);
	const nextRowIdRef = useRef(1);
	const [products, setProducts] = useState([{ rowId: "order-row-0", id: "", price: "", qte: 1 }]);
	const [availableProducts, setAvailableProducts] = useState([]);
	const [form, setForm] = useState(false);
	const [client, setClient] = useState({});
	const [clients, setClients] = useState([]);
	const [clientPage, setClientPage] = useState(1);
	const [productPage, setProductPage] = useState(1);
	const [clientSearch, setClientSearch] = useState("");
	const [debouncedClientSearch, setDebouncedClientSearch] = useState("");
	const [productSearch, setProductSearch] = useState("");
	const [debouncedProductSearch, setDebouncedProductSearch] = useState("");
	const [lastClientPage, setLastClientPage] = useState(1);
	const [lastProductPage, setLastProductPage] = useState(1);
	const [clientErrors, setClientErrors] = useState({});
	const [clientBanner, setClientBanner] = useState("");

	const {
		dispatch,
		isPending,
		error: serverError,
		fieldErrors: serverFieldErrors,
	} = useOrderMutation(client?.id, hide);

	useEffect(() => {
		const timer = window.setTimeout(() => {
			setDebouncedClientSearch(clientSearch.trim());
		}, 200);
		return () => window.clearTimeout(timer);
	}, [clientSearch]);

	useEffect(() => {
		const timer = window.setTimeout(() => {
			setDebouncedProductSearch(productSearch.trim());
		}, 200);
		return () => window.clearTimeout(timer);
	}, [productSearch]);

	const loadClients = useCallback(() => {
		fetchClients({
			page: clientPage,
			...(debouncedClientSearch ? { search: debouncedClientSearch } : {}),
		})
			.then((res) => {
				setClients(
					(res?.data ?? []).map((c) => ({
						...c,
						label:
							[c.firstname, c.lastname].filter(Boolean).join(" ") ||
							c.name ||
							c.email ||
							t("client"),
					}))
				);
				setLastClientPage(res?.last_page ?? 1);
			})
			.catch(() => {});
	}, [clientPage, debouncedClientSearch, t]);

	const loadProducts = useCallback(() => {
		fetchProducts({
			page: productPage,
			...(debouncedProductSearch ? { search: debouncedProductSearch } : {}),
		})
			.then((res) => {
				setAvailableProducts((res?.data ?? []).map((p) => ({ ...p, label: p.name })));
				setLastProductPage(res?.last_page ?? 1);
			})
			.catch(() => {});
	}, [productPage, debouncedProductSearch]);

	useEffect(() => {
		loadClients();
	}, [loadClients]);

	useEffect(() => {
		loadProducts();
	}, [loadProducts]);

	const clearFieldError = (field) => {
		setClientErrors((prev) => {
			if (!prev[field]) return prev;
			const next = { ...prev };
			delete next[field];
			return next;
		});
		if (clientBanner) setClientBanner("");
	};

	const handleInputChange = (index, field, value) => {
		setProducts((prev) =>
			prev.map((item, i) => (i === index ? { ...item, [field]: value } : item))
		);
		clearFieldError(`products.${index}.${field}`);
		clearFieldError("products");
	};

	const handleSelectProduct = (index, option) => {
		setProducts((prev) =>
			prev.map((item, i) =>
				i === index
					? { ...item, id: option?.id ?? "", price: option?.price ?? "" }
					: item
			)
		);
		clearFieldError(`products.${index}.id`);
		clearFieldError("products");
	};

	const add_order = async (e) => {
		e?.preventDefault();
		const validation = validateSchema(orderSchema, {
			clientId: client?.id ? String(client.id) : "",
			products: products.map((p) => ({
				id: p.id ? String(p.id) : "",
				qte: p.qte,
			})),
		});
		if (!validation.success) {
			setClientErrors(validation.fieldErrors);
			setClientBanner(validation.message);
			return;
		}

		setClientErrors({});
		setClientBanner("");
		await dispatch({
			products: products.map((p) => ({
				id: p.id,
				price: p.price,
				qte: Number(p.qte),
			})),
		});
	};

	const hasClientErrors = Object.keys(clientErrors).length > 0;
	const fieldErrors = hasClientErrors ? clientErrors : serverFieldErrors ?? {};
	const bannerError = clientBanner || (!hasClientErrors ? serverError : "");

	const inputCls =
		"h-10 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3.5 text-sm text-foreground placeholder:text-placeholder transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";
	const labelCls = "block text-xs font-medium text-muted";
	const orderTotal = products.reduce(
		(sum, p) => sum + (Number(p.price) || 0) * (Number(p.qte) || 0),
		0
	);

	return (
		<div className="w-full">
			<Dialog
				open={form}
				onClose={() => {
					setForm(false);
					loadClients();
				}}
				size="md"
				dataLabel="order-client-dialog"
				title={t("addClient")}
				closeLabel={t("close")}
			>
				<ClientForm
					action="add"
					data={null}
					hide={() => {
						setForm(false);
						loadClients();
					}}
				/>
			</Dialog>
			<form onSubmit={add_order} noValidate className="space-y-5">
				<FormErrorBanner message={bannerError} />
				<div className="space-y-4">
					<div>
						<label className={`mb-1.5 ${labelCls}`}>{t("client")}</label>
						<div className="flex flex-col gap-2 sm:flex-row sm:items-center">
							<div className="flex-1">
								<SelectOption
									dataLabel="order-client"
									data={clients}
									value={client}
									placeholder={t("selectClientPlaceholder")}
									onChange={(option) => {
										setClient(option ?? {});
										clearFieldError("clientId");
									}}
									page={clientPage}
									setPage={setClientPage}
									setSearch={(val) => {
										setClientSearch(val);
										setClientPage(1);
									}}
									withPagination={true}
									lastPage={lastClientPage}
								/>
							</div>
							<ActionButton
								type="button"
								dataLabel="order-add-client-btn"
								variant="secondary"
								size="md"
								onClick={() => setForm(true)}
							>
								<Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
								<span>{t("addClient")}</span>
							</ActionButton>
						</div>
						<FieldError error={fieldErrors.clientId} />
					</div>
					<div className="space-y-3">
						<div className="flex items-center justify-between gap-3">
							<label className={labelCls}>{t("products")}</label>
							<ActionButton
								type="button"
								dataLabel="order-add-product-btn"
								variant="secondary"
								size="sm"
								onClick={() => {
									const rowId = `order-row-${nextRowIdRef.current++}`;
									setProducts((prev) => [...prev, { rowId, id: "", price: "", qte: 1 }]);
									clearFieldError("products");
								}}
							>
								<Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
								<span>{t("addProduct")}</span>
							</ActionButton>
						</div>
						<FieldError error={fieldErrors.products} />
						<div className="divide-y divide-md-outline-variant overflow-hidden rounded-[20px] border border-md-outline-variant bg-md-surface-low">
							{products.map((product, index) => (
								<div key={product.rowId ?? index} className="p-3">
									<div className="grid grid-cols-1 items-center gap-2 sm:grid-cols-12">
										<div className="sm:col-span-6">
											<SelectOption
												dataLabel={`order-product-${index + 1}`}
												data={availableProducts}
												value={product.id}
												placeholder={t("selectProductPlaceholder")}
												onChange={(option) => handleSelectProduct(index, option)}
												page={productPage}
												setPage={setProductPage}
												setSearch={(val) => {
													setProductSearch(val);
													setProductPage(1);
												}}
												withPagination={true}
												lastPage={lastProductPage}
											/>
										</div>
										<div className="sm:col-span-3">
											<input
												type="number"
												onWheel={(e) => e.target.blur()}
												className={inputCls}
												aria-label={t("productRowPriceAria", { index: index + 1 })}
												data-label={`order-product-price-${index + 1}`}
												placeholder={t("price")}
												value={product.price}
												onChange={(e) => handleInputChange(index, "price", e.target.value)}
											/>
										</div>
										<div className="sm:col-span-2">
											<input
												type="number"
												min={1}
												onWheel={(e) => e.target.blur()}
												className={inputCls}
												aria-label={t("productRowQtyAria", { index: index + 1 })}
												data-label={`order-product-qty-${index + 1}`}
												placeholder={t("qtyShort")}
												value={product.qte}
												onChange={(e) => handleInputChange(index, "qte", e.target.value)}
											/>
										</div>
										<div className="flex justify-end sm:col-span-1">
											<IconButton
												tone="danger"
												size="lg"
												dataLabel={`order-remove-product-${index + 1}`}
												aria-label={t("removeProductRow")}
												title={t("removeProductRow")}
												onClick={() => {
													setProducts((prev) => prev.filter((_, i) => i !== index));
													clearFieldError("products");
												}}
											>
												<Trash2 className="h-4 w-4" aria-hidden="true" />
											</IconButton>
										</div>
									</div>
									<FieldError
										error={
											fieldErrors[`products.${index}.id`] ||
											fieldErrors[`products.${index}.qte`]
										}
									/>
								</div>
							))}
						</div>
					</div>
				</div>
				<div className="flex items-center justify-between border-t border-md-outline-variant pt-3">
					<span className="text-xs font-medium text-muted">{t("orderTotal")}</span>
					<span className="font-mono-num text-base font-bold text-foreground">
						{formatCurrency(orderTotal, "DZD")}
					</span>
				</div>
				<div>
					<ActionButton
						type="submit"
						dataLabel="order-save"
						size="lg"
						loading={isPending}
						loadingText={t("saving")}
						className="w-full"
					>
						{t("saveOrder")}
					</ActionButton>
				</div>
			</form>
		</div>
	);
}
