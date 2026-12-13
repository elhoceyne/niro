import { useCallback, useEffect, useState } from "react";
import { z } from "zod";
import { SelectOption } from "@/Components/Dropdowns/SelectOption";
import { FormModal } from "@/Components/Dropdowns/FormModal";
import {
	ActionButton,
	FieldError,
	FormErrorBanner,
} from "@/Components/Resilience";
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
				setClients((res?.data ?? []).map((c) => ({ ...c, label: c.name })));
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

	return (
		<div className="w-full p-4">
			{form && (
				<FormModal
					hide={() => {
						setForm(false);
						loadClients();
					}}
					title="Client Form"
				>
					<ClientForm
						action="add"
						data={{}}
						hide={() => {
							setForm(false);
							loadClients();
						}}
					/>
				</FormModal>
			)}
			<form onSubmit={add_order} noValidate>
				<FormErrorBanner message={bannerError} className="mb-4" />
				<div className="w-full flex flex-wrap gap-4">
					<div className="w-full">
						<div className="flex flex-row gap-4 w-full">
							<div className="flex-1">
								<SelectOption
									data={clients}
									value={client}
									placeholder="Select Client..."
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
							<button
								type="button"
								onClick={() => setForm(true)}
								className="px-4 py-2 bg-primary hover:bg-primary-hover rounded-lg text-foreground w-fit whitespace-nowrap"
							>
								Add Client
							</button>
						</div>
						<FieldError error={fieldErrors.clientId} />
					</div>
					<div className="w-full">
						<div className="flex flex-row justify-between items-center">
							<label className="block uppercase text-foreground font-bold">Products</label>
							<button
								type="button"
								onClick={() => {
									setProducts((prev) => [...prev, { id: "", price: "", qte: 1 }]);
									clearFieldError("products");
								}}
								className="px-4 py-2 bg-primary hover:bg-primary-hover rounded-lg text-foreground"
							>
								Add Product
							</button>
						</div>
						<FieldError error={fieldErrors.products} />
						{products.map((product, index) => (
							<div key={index} className="my-2">
								<div className="flex gap-4 items-center">
									<div className="flex-1">
										<SelectOption
											data={availableProducts}
											value={product.id}
											placeholder="Select Product..."
											onChange={(option) => handleSelectProduct(index, option)}
											page={productPage}
											setPage={setProductPage}
											withPagination={true}
											lastPage={lastProductPage}
										/>
									</div>
									<input
										type="number"
										onWheel={(e) => e.target.blur()}
										className="my-2 p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
										placeholder="Price"
										value={product.price}
										onChange={(e) => handleInputChange(index, "price", e.target.value)}
									/>
									<input
										type="number"
										min={1}
										onWheel={(e) => e.target.blur()}
										className="my-2 p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
										placeholder="Quantity"
										value={product.qte}
										onChange={(e) => handleInputChange(index, "qte", e.target.value)}
									/>
									<button
										type="button"
										className="p-2 text-danger transition duration-150 ease-in-out bg-canvas rounded-lg shadow-md hover:shadow-lg min-w-fit flex items-center"
										onClick={() => {
											setProducts((prev) => prev.filter((_, i) => i !== index));
											clearFieldError("products");
										}}
									>
										<i className="fa-solid fa-trash" />
									</button>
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
				<div className="flex justify-center w-full my-4">
					<ActionButton
						type="submit"
						loading={isPending}
						loadingText="Saving..."
						className="w-full py-2.5 font-bold uppercase shadow hover:shadow-md"
					>
						Save
					</ActionButton>
				</div>
			</form>
		</div>
	);
}
