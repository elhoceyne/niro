import { useAtom } from "jotai";
import { Link } from "react-router-dom";
import { cartProductsAtom, cartCountAtom } from "@/Components/Atoms/CartFormAtoms";
import { ProductPhotos } from "@/Components/Carousels/ProductPhotos";
import { SafeBoundary } from "@/Components/Resilience";

export function Products({ products, setCurrentPage, currentPage = 1, totalPages = 1 }) {
	const [cartCount, setCartCount] = useAtom(cartCountAtom);
	const [cartProducts, setCartProducts] = useAtom(cartProductsAtom);

	const handlePageChange = (page) => {
		setCurrentPage?.(page);
	};

	const handleAddButton = (data) => {
		const existingProduct = cartProducts.find((product) => product.id === data.id);

		if (existingProduct) {
			const updatedCartProducts = cartProducts.map((product) =>
				product.id === data.id ? { ...product, qte: product.qte + 1 } : product
			);
			setCartProducts(updatedCartProducts);
		} else {
			setCartProducts([...cartProducts, { ...data, qte: 1 }]);
		}
		setCartCount(cartCount + 1);
	};

	return (
		<>
			<div className="grid lg:grid-cols-4 md:grid-cols-2 w-full gap-6 z-10">
				{products &&
					products.map((product) => (
						<div className="w-full rounded-md bg-surface shadow-md hover:shadow-2xl p-4 z-10" key={product.id}>
							<SafeBoundary variant="inline" fallback={null}>
								<ProductPhotos product={product} />
							</SafeBoundary>
							<div>
								<div className="flex justify-between items-start hover:cursor-pointer my-2">
									<Link to={"/products/" + product.id} className="flex-1">
										<p className="text-s font-bold text-foreground overflow-hidden text-ellipsis h-[3.35em]">{product.name}</p>
									</Link>
									<p className="text-s font-bold text-foreground-hover self-start">{product.price}.00 DA</p>
								</div>

								<div className="my-4 flex-wrap flex flex-row gap-4 h-fit">
									{product.tags?.split("-").map((tag, index) => (
										<span key={index} className="w-fit rounded-lg bg-canvas-700 text-foreground p-2">
											{tag.trim()}
										</span>
									))}
								</div>

								<button
									type="button"
									className="transition duration-150 ease-in-out px-4 py-2 text-surface bg-primary-hover rounded-lg w-full flex items-center justify-center gap-4 hover:scale-105"
									onClick={() => handleAddButton(product)}
								>
									<span>
										Add to cart <i className="fa-solid fa-plus" />
									</span>
								</button>
							</div>
						</div>
					))}
			</div>

			<div className="flex flex-row justify-center gap-2 mt-4 mb-24">
				<button
					type="button"
					className="px-4 py-2 flex items-center justify-center gap-4 shadow hover:shadow-lg bg-canvas rounded-lg cursor-pointer disabled:cursor-default bg-accent"
					disabled={currentPage <= 1}
					onClick={() => handlePageChange(currentPage - 1)}
				>
					<i className="fa-solid fa-backward" />
					Previous
				</button>
				<button
					type="button"
					className="px-4 py-2 flex items-center justify-center gap-4 shadow hover:shadow-lg bg-canvas rounded-lg cursor-pointer disabled:cursor-default bg-accent"
					disabled={currentPage >= totalPages}
					onClick={() => handlePageChange(currentPage + 1)}
				>
					Next
					<i className="fa-solid fa-forward" />
				</button>
			</div>
		</>
	);
}
