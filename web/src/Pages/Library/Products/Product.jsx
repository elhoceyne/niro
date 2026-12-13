import { Fragment, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ProductPhotos } from "@/Components/Carousels/ProductPhotos";
import { FormModal } from "@/Components/Dropdowns/FormModal";
import { DetailSkeleton, SafeBoundary } from "@/Components/Resilience";
import { useDeleteProduct, useProduct } from "@/hooks/useProducts.js";
import { Form } from "./Form";

export function Product() {
	const { id } = useParams();
	const navigate = useNavigate();
	const [method, setMethod] = useState("edit");
	const [form, setForm] = useState(false);
	const { product, isLoading, reload } = useProduct(id);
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

	return (
		<>
			{form && (
				<FormModal hide={hide} title="Product Form">
					<Form action={method} data={product} hide={hide} onSuccess={reload} />
				</FormModal>
			)}
			<SafeBoundary title="Unable to display product details" onReset={reload}>
				{isLoading ? (
					<DetailSkeleton />
				) : (
					<div className="w-full flex justify-between gap-4 lg:flex-row flex-col rounded-lg bg-surface shadow-md hover:shadow-2xl p-4 z-10" key={product.id}>
						<div className="lg:w-1/3 w-full">
							<SafeBoundary variant="inline" fallback={null}>
								<ProductPhotos product={product} />
							</SafeBoundary>
						</div>
						<div className="h-auto flex-1 flex justify-between flex-col">
							<div className="flex justify-between items-start hover:cursor-pointer my-2 gap-4">
								<Link to={"/library/buy/products/" + product.id}>
									<h4 className="text-s font-bold text-foreground overflow-hidden text-ellipsis">{product.name}</h4>
									<h4 className="text-s font-bold text-foreground-hover self-start">{product.price}.00 DA</h4>
								</Link>
								<div className="flex justify-end items-start hover:cursor-pointer my-2 gap-4">
									<button
										type="button"
										onClick={() => showForm("edit")}
										className="hover:text-warning transition duration-150 ease-in-out bg-canvas rounded-full shadow-md hover:shadow-lg text-center p-2"
									>
										<i className="fa-solid fa-pen-to-square" />
									</button>
									<button
										type="button"
										disabled={destroy.deletingId === product.id}
										onClick={handleDelete}
										className="text-danger transition duration-150 ease-in-out bg-canvas rounded-full shadow-md hover:shadow-lg text-center p-2 disabled:opacity-50"
									>
										<i className="fa-solid fa-trash" />
									</button>
								</div>
							</div>
							<div className="my-4 flex flex-wrap flex-row gap-4 h-fit">
								{product.tags?.split("-").map((tag, i) => (
									<Fragment key={i}>
										<span className="w-fit rounded-lg bg-canvas-700 text-foreground p-2">{tag.trim()}</span>
									</Fragment>
								))}
							</div>
						</div>
					</div>
				)}
			</SafeBoundary>
		</>
	);
}
