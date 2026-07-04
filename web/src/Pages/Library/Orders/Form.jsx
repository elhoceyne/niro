import { useEffect, useState } from "react";
import { Loading } from "@/Components/Loaders/Loading";
import { SelectOption } from "@/Components/Dropdowns/SelectOption";
import { FormModal } from "@/Components/Dropdowns/FormModal";
import { ClientForm } from "../Clients/ClientForm";
import { fetchClients } from "@/services/clients.js";
import { fetchProducts } from "@/services/products.js";
import { createOrder } from "@/services/orders.js";
import { useAtom } from "jotai";
import { ordersAtom } from "@/hooks/useOrders.js";

export function Form({ hide }) {
	const [, setOrders] = useAtom(ordersAtom);
	const [products, setProducts] = useState([{ id: "", price: "", qte: 1 }]);
	const [availableProducts, setAvailableProducts] = useState([]);
	const [loading, setLoading] = useState(false);
	const [form, setForm] = useState(false);
	const [client, setClient] = useState({});
	const [clients, setClients] = useState([]);
	const [clientPage, setClientPage] = useState(1);
	const [productPage, setProductPage] = useState(1);
	const [lastClientPage, setLastClientPage] = useState(1);
	const [lastProductPage, setLastProductPage] = useState(1);

	const loadClients = () => {
		fetchClients({ page: clientPage }).then((res) => {
			setClients((res.data ?? []).map((c) => ({ ...c, label: c.name })));
			setLastClientPage(res.last_page ?? 1);
		}).catch(() => { });
	};

	const loadProducts = () => {
		fetchProducts({ page: productPage }).then((res) => {
			setAvailableProducts((res.data ?? []).map((p) => ({ ...p, label: p.name })));
			setLastProductPage(res.last_page ?? 1);
		}).catch(() => { });
	};

	useEffect(() => { loadClients(); }, [clientPage]);
	useEffect(() => { loadProducts(); }, [productPage]);

	const handleInputChange = (index, field, value) => {
		const updated = [...products];
		updated[index][field] = value;
		setProducts(updated);
	};

	const add_order = async () => {
		setLoading(true);
		await createOrder(client.id, { products }).catch(() => { }).finally(() => setLoading(false));
		hide();
	};

	return (
		<div className="w-full p-4">
			{form && (
				<FormModal hide={() => { setForm(false); loadClients(); }} title="Client Form">
					<ClientForm action="add" data={{}} hide={() => { setForm(false); loadClients(); }} />
				</FormModal>
			)}
			<form>
				<div className="w-full flex flex-wrap gap-4">
					<div className="flex flex-row gap-4 w-full">
						<div className="flex-1">
							<SelectOption
								data={clients}
								onChange={(option) => setClient(option)}
								page={clientPage}
								setPage={setClientPage}
								withPagination={true}
								lastPage={lastClientPage}
							/>
						</div>
						<button type="button" onClick={() => setForm(true)} className="px-4 py-2 bg-primary hover:bg-primary-hover rounded-lg text-foreground w-fit whitespace-nowrap">
							Add Client
						</button>
					</div>
					<div className="w-full">
						<div className="flex flex-row justify-between items-center">
							<label className="block uppercase text-foreground font-bold">Products</label>
							<button type="button" onClick={() => setProducts([...products, { id: "", price: "", qte: 1 }])} className="px-4 py-2 bg-primary hover:bg-primary-hover rounded-lg text-foreground">
								Add Product
							</button>
						</div>
						{products.map((product, index) => (
							<div key={index} className="flex gap-4 items-center">
								<SelectOption
									data={availableProducts}
									onChange={(option) => {
										handleInputChange(index, "id", option.id);
										handleInputChange(index, "price", option.price);
									}}
									page={productPage}
									setPage={setProductPage}
									withPagination={true}
									lastPage={lastProductPage}
								/>
								<input type="number" onWheel={(e) => e.target.blur()}
									className="my-2 p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
									placeholder="Price" value={product.price}
									onChange={(e) => handleInputChange(index, "price", e.target.value)} />
								<input type="number" onWheel={(e) => e.target.blur()}
									className="my-2 p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
									placeholder="Quantity" value={product.qte}
									onChange={(e) => handleInputChange(index, "qte", e.target.value)} />
								<button type="button"
									className="p-2 text-danger transition duration-150 ease-in-out bg-canvas rounded-lg shadow-md hover:shadow-lg min-w-fit flex items-center"
									onClick={() => setProducts(products.filter((_, i) => i !== index))}>
									<i className="fa-solid fa-trash" />
								</button>
							</div>
						))}
					</div>
				</div>
				<div className="flex justify-center w-full my-4">
					<button
						className="py-2 px-4 w-full text-foreground bg-primary bg-primary font-bold uppercase rounded-lg shadow hover:shadow-md outline-none focus:outline-none ease-linear transition-all duration-150"
						type="button" onClick={add_order} disabled={loading}>
						{loading ? <Loading width="20px" height="20px" color="white" weight="2px" /> : "Save"}
					</button>
				</div>
			</form>
		</div>
	);
}
