import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Footer } from "@/Components/Footers/Footer";
import { Products } from "./Products";
import { CartPageForm } from "./Components/CartPageForm";
import { CardGridSkeleton, SafeBoundary } from "@/Components/Resilience";
import { fetchProducts } from "@/services/products.js";

export function CartPage() {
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
		<div className="flex flex-col items-center w-full">
			<IndexNavbar className="z-50 w-full flex flex-wrap items-center justify-between navbar-expand-lg text-foreground bg-linear-to-r from-[rgb(1,42,74)] to-[rgb(42,111,150)] font-poppins px-12 py-4" />
			<main className="w-full min-h-screen bg-linear-to-r from-[rgb(1,42,74)] to-[rgb(42,111,150)] px-24 pb-24">
				<div className="w-full">
					<h2 className="font-poppins font-semibold text-foreground text-left w-fit">Niro Cart</h2>
				</div>
				<SafeBoundary title="Cart form unavailable">
					<CartPageForm />
				</SafeBoundary>
			</main>
			<hr className=" w-full" />
			<div className="sticky top-0 w-full flex flex-col z-30">
				<div className="flex flex-row w-full items-center justify-between bg-surface/50 backdrop-blur-md gap-4 px-24 py-4 h-fit">
					<div className="flex items-center space-x-4 flex-1 justify-end relative">
						<Link
							to="/library"
							className="transition duration-150 ease-in-out hover:text-foreground font-semibold text-center relative w-fit p-3 hover:bg-[rgb(1,42,74)] bg-canvas text-[rgb(1,42,74)] rounded-full"
						>
							Go To Library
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
					</div>
				</div>
			</div>
			<main className="w-full px-24">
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
							currentPage={currentPage}
							setCurrentPage={setCurrentPage}
							totalPages={totalPages}
						/>
					)}
				</SafeBoundary>
			</main>
			<div className="w-full -z-10 mt-96">
				<Footer />
			</div>
		</div>
	);
}
