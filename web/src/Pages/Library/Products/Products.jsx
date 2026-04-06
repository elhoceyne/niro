import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAtom } from "jotai";
import moment from "moment";
import FormModal from "@/Components/Dropdowns/FormModal.jsx";
import { productsAtom, productsTotalPagesAtom, useProducts, useDeleteProduct } from "@/hooks/useProducts.js";
import { Form } from "./Form.jsx";

export function Products() {
	const [method, setMethod] = useState("add");
	const [form, setForm] = useState(false);
	const [product, setProduct] = useState({});
	const [currentPage, setCurrentPage] = useState(1);
	const [products] = useAtom(productsAtom);
	const [totalPages] = useAtom(productsTotalPagesAtom);
	const navigate = useNavigate();
	const destroy = useDeleteProduct();

	useProducts({ page: currentPage });

	const showForm = (action, data = {}) => { setMethod(action); setProduct(data); setForm(true); };
	const hide = () => setForm(false);

	return (
		<>
			{form && (
				<FormModal hide={hide} title="Product Form">
					<Form action={method} data={product} hide={hide} />
				</FormModal>
			)}
			<h4 className="font-bold">Products</h4>
			<div className="w-full shadow-lg border-0">
				<div className="w-full">
					<table className="w-full border-collapse">
						<thead className="sticky top-0 whitespace-nowrap">
							<tr>
								<th className="align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500">Name</th>
								<th className="align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500">Purchase price</th>
								<th className="align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500">Price</th>
								<th className="align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500">Qte</th>
								<th className="align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500">Level</th>
								<th className="align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500">Purchase date</th>
								<th className="uppercase font-semibold flex justify-around transition-all duration-150 hover:bg-sky-900 text-white bg-blue-500">
									<button className="w-full ease-linear" onClick={() => showForm("add")}>
										Add <i className="fa-solid fa-plus" />
									</button>
								</th>
							</tr>
						</thead>
						<tbody>
							{products.map((p, idx) => (
								<tr key={idx} className="bg-white hover:bg-slate-100">
									<th className="whitespace-nowrap border border-slate-200 text-left align-middle">
										<span className="font-bold">{p.name}</span>
									</th>
									<td className="whitespace-nowrap border border-slate-200 text-left align-middle">{p.purchase_price}.00 DA</td>
									<td className="whitespace-nowrap border border-slate-200 text-left align-middle">{p.price}.00 DA</td>
									<td className="whitespace-nowrap border border-slate-200 text-left align-middle">{p.qte}</td>
									<td className="whitespace-nowrap border border-slate-200 text-left align-middle">{p.level}</td>
									<td className="whitespace-nowrap border border-slate-200 text-left align-middle">{moment(p.purchase_date).format("DD-MMMM hh:mm")}</td>
									<td className="whitespace-nowrap border border-slate-200 text-left items-center flex justify-evenly gap-2">
										<button
											onClick={() => navigate("/library/buy/products/" + p.id)}
											className="hover:text-blue-500 transition duration-150 ease-in-out bg-white rounded-full shadow-md hover:shadow-lg w-8 h-8 text-center"
										>
											<i className="fa-solid fa-link" />
										</button>
										<button
											onClick={() => navigate("/library/products/" + p.id)}
											className="hover:text-blue-500 transition duration-150 ease-in-out bg-white rounded-full shadow-md hover:shadow-lg w-8 h-8 text-center"
										>
											<i className="fa-solid fa-info" />
										</button>
										<button
											onClick={() => showForm("edit", p)}
											className="hover:text-yellow-400 transition duration-150 ease-in-out bg-white rounded-full shadow-md hover:shadow-lg w-8 h-8 text-center"
										>
											<i className="fa-solid fa-pen-to-square" />
										</button>
										<button
											onClick={() => destroy(p.id)}
											className="hover:text-red-600 transition duration-150 ease-in-out bg-white rounded-full shadow-md hover:shadow-lg w-8 h-8 text-center"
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
			<div className="flex flex-row justify-center gap-2 my-4">
				<button
					className="px-4 py-2 flex items-center justify-center gap-4 shadow hover:shadow-lg bg-white rounded-lg cursor-pointer disabled:cursor-default disabled:bg-slate-100"
					disabled={currentPage === 1}
					onClick={() => setCurrentPage((p) => p - 1)}
				>
					<i className="fa-solid fa-backward" /> Previous
				</button>
				<button
					className="px-4 py-2 flex items-center justify-center gap-4 shadow hover:shadow-lg bg-white rounded-lg cursor-pointer disabled:cursor-default disabled:bg-slate-100"
					disabled={currentPage === totalPages}
					onClick={() => setCurrentPage((p) => p + 1)}
				>
					Next <i className="fa-solid fa-forward" />
				</button>
			</div>
		</>
	);
}
