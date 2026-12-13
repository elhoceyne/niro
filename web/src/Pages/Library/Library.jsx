import { useState } from "react";
import { Link } from "react-router-dom";
import { Orders } from "./Orders/Orders";
import { ProductPhotos } from "@/Components/Carousels/ProductPhotos";
import { Form } from "./Products/Form";
import { FormModal } from "@/Components/Dropdowns/FormModal";
import { CardGridSkeleton, SafeBoundary } from "@/Components/Resilience";
import { useDeleteProduct, useProducts } from "@/hooks/useProducts.js";

export function Library() {
	const [searchQuery, setSearchQuery] = useState("");
	const [method, setMethod] = useState("add");
	const [form, setForm] = useState(false);
	const [product, setProduct] = useState({});
	const [currentPage, setCurrentPage] = useState(1);

	const productsQuery = useProducts({ page: currentPage });
	const destroy = useDeleteProduct();

	const showForm = (action, data = {}) => {
		setMethod(action);
		setProduct(data);
		setForm(true);
	};
	const hide = () => setForm(false);

	const filteredProducts = (productsQuery.products ?? []).filter((p) =>
		(p.name ?? "").toLowerCase().includes(searchQuery.toLowerCase())
	);

	return (
		<>
			{form && (
				<FormModal hide={hide} title="Product Form">
					<Form action={method} data={product} hide={hide} />
				</FormModal>
			)}
			<div className="flex flex-col items-center w-full">
				<div className="flex flex-col w-full gap-4">
					<SafeBoundary title="Unable to load orders">
						<Orders />
					</SafeBoundary>
					<h4 className="font-bold">Products</h4>
					<div className="flex justify-between items-center gap-4">
						<div className="relative flex items-center max-w-lg flex-1">
							<input
								type="text"
								placeholder="Search..."
								value={searchQuery}
								className=" border-accent rounded-full p-3 focus:outline-none focus:border-primary flex-1"
								onChange={(e) => setSearchQuery(e.target.value)}
							/>
							<div className="absolute inset-y-0 right-0 flex items-center pointer-events-none mx-4">
								<i className="fa-solid fa-search text-placeholder" />
							</div>
						</div>
						<button
							type="button"
							className="flex items-center font-semibold transition duration-150 ease-in-out text-foreground text-center relative px-8 py-3 gap-2 bg-primary rounded-lg"
							onClick={() => showForm("add", {})}
						>
							<i className="fa-solid fa-plus text-lg" /> Add Product
						</button>
					</div>
					<SafeBoundary title="Unable to display products" onReset={productsQuery.reload}>
						{productsQuery.isLoading ? (
							<CardGridSkeleton count={8} />
						) : (
							<div className="grid lg:grid-cols-4 md:grid-cols-1 w-full gap-6 z-10">
								{filteredProducts.map((p) => (
									<div className="w-full rounded-md bg-surface shadow-md hover:shadow-2xl p-4 z-10" key={p.id}>
										<SafeBoundary variant="inline" fallback={null}>
											<ProductPhotos product={p} />
										</SafeBoundary>
										<div>
											<div className="flex justify-between items-start hover:cursor-pointer my-2">
												<Link to={"/library/products/" + p.id} className="flex-1">
													<p className="text-s font-bold text-foreground overflow-hidden text-ellipsis h-[3.35em]">{p.name}</p>
												</Link>
												<p className="text-s font-bold text-foreground-hover self-start">{p.price}.00 DA</p>
											</div>
											<div className="my-4 flex-wrap flex flex-row gap-4 h-fit">
												{p.tags?.split("-").map((tag, i) => (
													<span key={i} className="w-fit rounded-lg bg-canvas-700 text-foreground p-2">
														{tag.trim()}
													</span>
												))}
											</div>
											<div className="flex gap-4 items-center justify-end">
												<Link
													to={"/library/products/" + p.id}
													className="hover:text-foreground p-2 transition duration-150 ease-in-out bg-canvas rounded-full shadow-md hover:shadow-lg text-center"
												>
													<i className="fa-solid fa-info" />
												</Link>
												<button
													type="button"
													onClick={() => showForm("edit", p)}
													className="hover:text-warning p-2 transition duration-150 ease-in-out bg-canvas rounded-full shadow-md hover:shadow-lg text-center"
												>
													<i className="fa-solid fa-pen-to-square" />
												</button>
												<button
													type="button"
													disabled={destroy.deletingId === p.id}
													onClick={() => destroy(p.id)}
													className="text-danger p-2 transition duration-150 ease-in-out bg-canvas rounded-full shadow-md hover:shadow-lg text-center disabled:opacity-50"
												>
													<i className="fa-solid fa-trash" />
												</button>
											</div>
										</div>
									</div>
								))}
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
							disabled={currentPage >= productsQuery.totalPages}
							onClick={() => setCurrentPage((p) => p + 1)}
						>
							Next <i className="fa-solid fa-forward" />
						</button>
					</div>
				</div>
			</div>
		</>
	);
}
