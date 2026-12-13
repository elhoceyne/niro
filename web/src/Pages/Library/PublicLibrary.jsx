import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import { useCallback, useEffect, useState } from "react";
import { useAtom } from "jotai";
import { Link } from "react-router-dom";
import { formVisibilityAtom, cartCountAtom } from "@/Components/Atoms/CartFormAtoms";
import { CartForm } from "./Components/CartForm";
import { PublicLibrary as PublicLibraryCarousel } from "@/Components/Carousels/PublicLibrary";
import { Footer } from "@/Components/Footers/Footer";
import { Products } from "./Products";
import { FormModal } from "@/Components/Dropdowns/FormModal";
import { CardGridSkeleton, SafeBoundary } from "@/Components/Resilience";
import { fetchProducts } from "@/services/products.js";

export function PublicLibrary() {
	const [form, setForm] = useAtom(formVisibilityAtom);
	const [cartCount] = useAtom(cartCountAtom);
	const [products, setProducts] = useState([]);
	const [isLoading, setIsLoading] = useState(true);
	const [searchQuery, setSearchQuery] = useState("");
	const [currentPage, setCurrentPage] = useState(1);
	const [totalPages, setTotalPages] = useState(1);

	const loadProducts = useCallback(async () => {
		setIsLoading(true);
		try {
			const res = await fetchProducts({ page: currentPage });
			setProducts(res?.data ?? []);
			setTotalPages(res?.last_page ?? 1);
		} catch {
			// Handled by axios interceptor
		} finally {
			setIsLoading(false);
		}
	}, [currentPage]);

	useEffect(() => {
		loadProducts();
	}, [loadProducts]);

	const filteredProducts = products.filter((p) =>
		(p.name ?? "").toLowerCase().includes(searchQuery.toLowerCase())
	);

	return (
		<div className="flex relative justify-center items-center flex-col w-full">
			<IndexNavbar className="z-50 w-full flex flex-wrap items-center justify-between navbar-expand-lg text-foreground bg-linear-to-r from-[rgb(1,42,74)] to-[rgb(42,111,150)] font-poppins px-12 py-4" />
			<SafeBoundary title="Library showcase unavailable">
				<PublicLibraryCarousel />
			</SafeBoundary>
			<div className="sticky top-0 w-full flex flex-col z-20">
				<div className="flex flex-row w-full items-center justify-between bg-linear-to-r from-[rgb(1,42,74)] to-[rgb(42,111,150)] gap-4 px-24 py-4 h-fit">
					<div className="flex items-center space-x-4 flex-1 justify-end relative">
						<Link
							to="/library/cart"
							className="transition duration-150 ease-in-out text-foreground font-semibold text-center relative w-fit p-3 bg-canvas hover:text-[rgb(1,42,74)] rounded-full"
						>
							Go To Cart Page
						</Link>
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
							className="transition duration-150 ease-in-out text-accent-hover text-center relative p-3 aspect-square bg-canvas hover:text-[rgb(1,42,74)] rounded-full"
							onClick={() => setForm(true)}
						>
							<i className="fa-solid fa-cart-shopping text-lg" />
							{cartCount > 0 && (
								<div className="bg-danger text-foreground p-1 text-sm rounded-full aspect-square text-center absolute font-bold top-0 right-0 -translate-y-1/4">
									{cartCount}
								</div>
							)}
						</button>
					</div>
				</div>
			</div>
			{form && (
				<FormModal hide={() => setForm(false)} title="Cart">
					<CartForm />
				</FormModal>
			)}
			<main className="w-full px-24 my-8 min-h-screen">
				<div className="w-full">
					<h2 className="font-poppins font-semibold bg-linear-to-r bg-clip-text from-[rgb(1,42,74)] to-[rgb(42,111,150)] text-transparent text-left w-fit">
						Niro Library
					</h2>
				</div>
				<SafeBoundary title="Unable to display products" onReset={loadProducts}>
					{isLoading ? (
						<CardGridSkeleton count={8} />
					) : (
						<Products
							products={filteredProducts}
							setProducts={setProducts}
							setCurrentPage={setCurrentPage}
							currentPage={currentPage}
							totalPages={totalPages}
						/>
					)}
				</SafeBoundary>
			</main>
			<Footer />
		</div>
	);
}
