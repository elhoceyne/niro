import { useState } from "react";
import { useNavigate } from "react-router-dom";
import moment from "moment";
import FormModal from "@/Components/Dropdowns/FormModal";
import { SafeBoundary, TableSkeleton } from "@/Components/Resilience";
import { useProducts, useDeleteProduct } from "@/hooks/useProducts.js";
import { Form } from "./Form";

export function Products() {
	const [method, setMethod] = useState("add");
	const [form, setForm] = useState(false);
	const [product, setProduct] = useState({});
	const [currentPage, setCurrentPage] = useState(1);
	const navigate = useNavigate();
	const destroy = useDeleteProduct();

	const productsQuery = useProducts({ page: currentPage });
	const products = productsQuery.products ?? [];
	const totalPages = productsQuery.totalPages ?? 1;

	const showForm = (action, data = {}) => {
		setMethod(action);
		setProduct(data);
		setForm(true);
	};
	const hide = () => setForm(false);

	return (
		<>
			{form && (
				<FormModal hide={hide} title="Product Form">
					<Form action={method} data={product} hide={hide} />
				</FormModal>
			)}
			<h4 className="font-bold">Products</h4>
			<SafeBoundary title="Unable to display products table" onReset={productsQuery.reload}>
				{productsQuery.isLoading ? (
					<TableSkeleton rows={6} columns={7} />
				) : (
					<div className="w-full shadow-lg border-0">
						<div className="w-full">
							<table className="w-full border-collapse">
								<thead className="sticky top-0 whitespace-nowrap">
									<tr>
										<th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">Name</th>
										<th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">Purchase price</th>
										<th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">Price</th>
										<th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">Qte</th>
										<th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">Level</th>
										<th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">Purchase date</th>
										<th className="uppercase font-semibold flex justify-around transition-all duration-150 bg-primary text-foreground bg-primary">
											<button type="button" className="w-full ease-linear" onClick={() => showForm("add")}>
												Add <i className="fa-solid fa-plus" />
											</button>
										</th>
									</tr>
								</thead>
								<tbody>
									{products.map((p, idx) => (
										<tr key={p.id ?? idx} className="bg-canvas bg-surface">
											<th className="whitespace-nowrap border-accent text-left align-middle">
												<span className="font-bold">{p.name}</span>
											</th>
											<td className="whitespace-nowrap border-accent text-left align-middle">{p.purchase_price}.00 DA</td>
											<td className="whitespace-nowrap border-accent text-left align-middle">{p.price}.00 DA</td>
											<td className="whitespace-nowrap border-accent text-left align-middle">{p.qte}</td>
											<td className="whitespace-nowrap border-accent text-left align-middle">{p.level}</td>
											<td className="whitespace-nowrap border-accent text-left align-middle">
												{moment(p.purchase_date).format("DD-MMMM hh:mm")}
											</td>
											<td className="whitespace-nowrap border-accent text-left items-center flex justify-evenly gap-2">
												<button
													type="button"
													onClick={() => navigate("/library/buy/products/" + p.id)}
													className="hover:text-foreground transition duration-150 ease-in-out bg-canvas rounded-full shadow-md hover:shadow-lg w-8 h-8 text-center"
												>
													<i className="fa-solid fa-link" />
												</button>
												<button
													type="button"
													onClick={() => navigate("/library/products/" + p.id)}
													className="hover:text-foreground transition duration-150 ease-in-out bg-canvas rounded-full shadow-md hover:shadow-lg w-8 h-8 text-center"
												>
													<i className="fa-solid fa-info" />
												</button>
												<button
													type="button"
													onClick={() => showForm("edit", p)}
													className="hover:text-warning transition duration-150 ease-in-out bg-canvas rounded-full shadow-md hover:shadow-lg w-8 h-8 text-center"
												>
													<i className="fa-solid fa-pen-to-square" />
												</button>
												<button
													type="button"
													disabled={destroy.deletingId === p.id}
													onClick={() => destroy(p.id)}
													className="text-danger transition duration-150 ease-in-out bg-canvas rounded-full shadow-md hover:shadow-lg w-8 h-8 text-center disabled:opacity-50"
												>
													<i className="fa-solid fa-trash" />
												</button>
											</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
					</div>
				)}
			</SafeBoundary>
			<div className="flex flex-row justify-center gap-2 my-4">
				<button
					type="button"
					className="px-4 py-2 flex items-center justify-center gap-4 shadow hover:shadow-lg bg-canvas rounded-lg cursor-pointer disabled:cursor-default bg-accent"
					disabled={currentPage <= 1}
					onClick={() => setCurrentPage((p) => p - 1)}
				>
					<i className="fa-solid fa-backward" /> Previous
				</button>
				<button
					type="button"
					className="px-4 py-2 flex items-center justify-center gap-4 shadow hover:shadow-lg bg-canvas rounded-lg cursor-pointer disabled:cursor-default bg-accent"
					disabled={currentPage >= totalPages}
					onClick={() => setCurrentPage((p) => p + 1)}
				>
					Next <i className="fa-solid fa-forward" />
				</button>
			</div>
		</>
	);
}
