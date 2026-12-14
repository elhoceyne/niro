import { useCallback, useEffect, useState } from "react";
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
import {
	positiveNumberSchema,
	requiredString,
	validateSchema,
} from "@/utils/validation.js";

const orderSchema = z.object({
	clientId: requiredString("Client"),
	products: z
		.array(
			z.object({
				id: requiredString("Product"),
				qte: positiveNumberSchema("Quantity"),
			})
		)
		.min(1, "Add at least one product"),
});

export function Form({ hide }) {
	const [products, setProducts] = useState([{ id: "", price: "", qte: 1 }]);
	const [availableProducts, setAvailableProducts] = useState([]);
	const [form, setForm] = useState(false);
	const [client, setClient] = useState({});
	const [clients, setClients] = useState([]);
	const [clientPage, setClientPage] = useState(1);
	const [productPage, setProductPage] = useState(1);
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

	const loadClients = useCallback(() => {
		fetchClients({ page: clientPage })
			.then((res) => {
				setClients(
					(res?.data ?? []).map((c) => ({
						...c,
						label:
							[c.firstname, c.lastname].filter(Boolean).join(" ") ||
							c.name ||
							c.email ||
							"Client",
					}))
				);
				setLastClientPage(res?.last_page ?? 1);
			})
			.catch(() => {});
	}, [clientPage]);

	const loadProducts = useCallback(() => {
		fetchProducts({ page: productPage })
			.then((res) => {
				setAvailableProducts((res?.data ?? []).map((p) => ({ ...p, label: p.name })));
				setLastProductPage(res?.last_page ?? 1);
			})
			.catch(() => {});
	}, [productPage]);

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
				title="Add client"
			>
				<ClientForm
					action="add"
					data={{}}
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
						<label className={`mb-1.5 ${labelCls}`}>Client</label>
						<div className="flex flex-col gap-2 sm:flex-row sm:items-center">
							<div className="flex-1">
								<SelectOption
									dataLabel="order-client"
									data={clients}
									value={client}
									placeholder="Select client..."
									onChange={(option) => {
										setClient(option ?? {});
										clearFieldError("clientId");
									}}
									page={clientPage}
									setPage={setClientPage}
									withPagination={true}
									lastPage={lastClientPage}
								/>
							</div>
							<ActionButton
								type="button"
								variant="secondary"
								size="md"
								onClick={() => setForm(true)}
							>
								<Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
								<span>Add client</span>
							</ActionButton>
						</div>
						<FieldError error={fieldErrors.clientId} />
					</div>
					<div className="space-y-3">
						<div className="flex items-center justify-between gap-3">
							<label className={labelCls}>Products</label>
							<ActionButton
								type="button"
								variant="secondary"
								size="sm"
								onClick={() => {
									setProducts((prev) => [...prev, { id: "", price: "", qte: 1 }]);
									clearFieldError("products");
								}}
							>
								<Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
								<span>Add product</span>
							</ActionButton>
						</div>
						<FieldError error={fieldErrors.products} />
						<div className="divide-y divide-md-outline-variant overflow-hidden rounded-[20px] border border-md-outline-variant bg-md-surface-low">
							{products.map((product, index) => (
								<div key={index} className="p-3">
									<div className="grid grid-cols-1 items-center gap-2 sm:grid-cols-12">
										<div className="sm:col-span-6">
											<SelectOption
												dataLabel={`order-product-${index + 1}`}
												data={availableProducts}
												value={product.id}
												placeholder="Select product..."
												onChange={(option) => handleSelectProduct(index, option)}
												page={productPage}
												setPage={setProductPage}
												withPagination={true}
												lastPage={lastProductPage}
											/>
										</div>
										<div className="sm:col-span-3">
											<input
												type="number"
												onWheel={(e) => e.target.blur()}
												className={inputCls}
												aria-label={`Product ${index + 1} price`}
												data-label={`order-product-price-${index + 1}`}
												placeholder="Price"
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
												aria-label={`Product ${index + 1} quantity`}
												data-label={`order-product-qty-${index + 1}`}
												placeholder="Qty"
												value={product.qte}
												onChange={(e) => handleInputChange(index, "qte", e.target.value)}
											/>
										</div>
										<div className="flex justify-end sm:col-span-1">
											<IconButton
												tone="danger"
												size="lg"
												aria-label="Remove product row"
												title="Remove product row"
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
					<span className="text-xs font-medium text-muted">Order total</span>
					<span className="font-mono-num text-base font-bold text-foreground">
						{orderTotal.toFixed(2)} DA
					</span>
				</div>
				<div>
					<ActionButton
						type="submit"
						dataLabel="order-save"
						size="lg"
						loading={isPending}
						loadingText="Saving..."
						className="w-full"
					>
						Save order
					</ActionButton>
				</div>
			</form>
		</div>
	);
}
