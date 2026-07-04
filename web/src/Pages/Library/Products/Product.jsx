import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Fragment } from "react";
import { ProductPhotos } from "@/Components/Carousels/ProductPhotos";
import { FormModal } from "@/Components/Dropdowns/FormModal";
import { fetchProduct } from "@/services/products.js";
import { useDeleteProduct } from "@/hooks/useProducts.js";
import { Form } from "./Form";

export function Product() {
	const { id } = useParams();
	const navigate = useNavigate();
	const [method, setMethod] = useState("edit");
	const [form, setForm] = useState(false);
	const [product, setProduct] = useState({});
	const destroy = useDeleteProduct();

	const reload = () => fetchProduct(id).then(setProduct).catch(() => { });

	useEffect(() => { reload(); }, [id]);

	const showForm = (action, data) => { setMethod(action); setProduct(data); setForm(true); };
	const hide = () => setForm(false);

	return (
		<>
			{form && (
				<FormModal hide={hide} title="Product Form">
					<Form action={method} data={product} hide={hide} />
				</FormModal>
			)}
			<div className="w-full flex justify-between gap-4 lg:flex-row flex-col rounded-lg bg-surface shadow-md hover:shadow-2xl p-4 z-10" key={product.id}>
				<div className="lg:w-1/3 w-full">
					<ProductPhotos product={product} />
				</div>
				<div className="h-auto flex-1 flex justify-between flex-col">
					<div className="flex justify-between items-start hover:cursor-pointer my-2 gap-4">
						<Link to={"/library/buy/products/" + product.id}>
							<h4 className="text-s font-bold text-foreground overflow-hidden text-ellipsis">{product.name}</h4>
							<h4 className="text-s font-bold text-foreground-hover self-start">{product.price}.00 DA</h4>
						</Link>
						<div className="flex justify-end items-start hover:cursor-pointer my-2 gap-4">
							<button
								onClick={() => showForm("edit", product)}
								className="hover:text-warning transition duration-150 ease-in-out bg-canvas rounded-full shadow-md hover:shadow-lg text-center p-2"
							>
								<i className="fa-solid fa-pen-to-square" />
							</button>
							<button
								onClick={() => destroy(product.id).then(() => navigate("/library/products"))}
								className="text-danger transition duration-150 ease-in-out bg-canvas rounded-full shadow-md hover:shadow-lg text-center p-2"
							>
								<i className="fa-solid fa-trash" />
							</button>
						</div>
					</div>
					<div className="my-4 flex flex-wrap flex-row gap-4 h-fit">
						{product.tags?.split("-").map((tag, i) => (
							<Fragment key={i}>
								<span className="w-fit rounded-lg bg-canvas-700 text-foreground  p-2">{tag.trim()}</span>
							</Fragment>
						))}
					</div>
				</div>
			</div>
		</>
	);
}
