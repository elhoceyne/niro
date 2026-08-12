import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import { useEffect, useState } from "react";
import { useAtom } from "jotai";
import { Link, useNavigate, useParams } from "react-router-dom";
import { formVisibilityAtom, cartCountAtom } from "@/Components/Atoms/CartFormAtoms";
import { CartForm } from "./Components/CartForm";
import { Footer } from "@/Components/Footers/Footer";
import { Products } from "./Products";
import { FormModal } from "@/Components/Dropdowns/FormModal";
import { ProductPhotos } from "@/Components/Carousels/ProductPhotos";
import { Loading } from "@/Components/Loaders/Loading";
import { toast } from "react-toastify";
import { fetchProduct, fetchProducts } from "@/services/products.js";
import { createGuestOrder } from "@/services/orders.js";

export function ProductDetails() {
	const navigate = useNavigate();
	const [form, setForm] = useAtom(formVisibilityAtom);
	const [cartCount] = useAtom(cartCountAtom);
	const [products, setProducts] = useState([]);
	const [searchQuery, setSearchQuery] = useState("");
	const [currentPage, setCurrentPage] = useState(1);
	const [totalPages, setTotalPages] = useState(1);
	const [product, setProduct] = useState({});
	const [gender, setGender] = useState("male");
	const [email, setEmail] = useState("");
	const [phone_numbers, setPhones] = useState("");
	const [loading, setLoading] = useState(false);
	const [qte, setQte] = useState(1);
	const [firstName, setFirstName] = useState("");
	const [lastName, setLastName] = useState("");

	const { id } = useParams();

	useEffect(() => {
		fetchProduct(id).then(setProduct).catch(() => { });
		fetchProducts().then((res) => {
			setProducts(res.data ?? []);
			setTotalPages(res.last_page ?? 1);
		}).catch(() => { });
	}, [id]);

	const filteredProducts = products.filter((p) => p.name.toLowerCase().includes(searchQuery.toLowerCase()));

	const create_order = async () => {
		setLoading(true);
		await createGuestOrder({
			name: lastName + " " + firstName,
			email,
			phone_numbers,
			gender,
			products: [{ ...product, qte }],
		}).then(() => {
			setForm(false);
			toast.success("Ordered successfully", {
				position: "top-center", autoClose: 3000, hideProgressBar: true,
				closeOnClick: true, pauseOnHover: true, draggable: true, theme: "light",
			});
			navigate("/library");
		}).catch(() => { }).finally(() => setLoading(false));
	};

	return (
		<div className="flex relative justify-center items-center flex-col w-full">
			<IndexNavbar className="z-50 w-full flex flex-wrap items-center justify-between navbar-expand-lg text-foreground bg-linear-to-r from-[rgb(1,42,74)] to-[rgb(42,111,150)] font-poppins px-12 py-4" />
			<div className="flex flex-col items-center w-full p-8 pb-16 m-auto bg-linear-to-r from-[rgb(1,42,74)] to-[rgb(42,111,150)]">
				<div className="relative w-full sm:w-4/5 shadow-lg rounded-3xl bg-accent p-6">
					<div className="flex flex-col lg:flex-row gap-10 w-full items-start">
						<div className="w-full lg:w-1/2 z-40">
							<div className="flex flex-col w-full rounded-lg bg-canvas shadow-md hover:shadow-lg p-4 gap-4 z-50" key={product.id}>
								<div className="aspect-square"><ProductPhotos product={product} /></div>
								<div className="flex flex-col flex-1 justify-between items-start gap-4">
									<div className="flex justify-between items-start w-full">
										<p className="text-s font-bold text-foreground">{product.name}</p>
										<p className="text-s font-bold text-foreground-hover">{product.price}.00 DA</p>
									</div>
									<div className="flex items-center w-full gap-2">
										<label className="whitespace-nowrap">Quantity:</label>
										<input type="number" onWheel={(e) => e.target.blur()} value={qte}
											onChange={(e) => setQte(e.target.value)}
											className="p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow flex-1" />
									</div>
								</div>
							</div>
						</div>
						<div className="lg:w-1/2 lg:sticky w-full bottom-0 h-fit">
							<div className="w-full flex flex-wrap gap-4 justify-center">
								<div className="flex-1">
									<label className="block uppercase text-foreground font-bold">Last Name</label>
									<input type="text" className="my-2 p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full transition-all duration-150"
										placeholder="Last Name" onChange={(e) => setLastName(e.target.value)} value={lastName} />
								</div>
								<div className="flex-1">
									<label className="block uppercase text-foreground font-bold">First Name</label>
									<input type="text" className="my-2 p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full transition-all duration-150"
										placeholder="First Name" onChange={(e) => setFirstName(e.target.value)} value={firstName} />
								</div>
								<div className="w-full">
									<label className="block uppercase text-foreground font-bold">Phone Number</label>
									<input type="number" onWheel={(e) => e.target.blur()}
										className="my-2 p-3 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full transition-all duration-150"
										placeholder="Phone Number" onChange={(e) => setPhones(e.target.value)} />
								</div>
								<div className="w-full">
									<label className="block uppercase text-foreground font-bold">Email</label>
									<input type="email"
										className="my-2 p-3 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full transition-all duration-150"
										placeholder="Email" onChange={(e) => setEmail(e.target.value)} value={email} />
								</div>
								<div className="w-full">
									<label className="block uppercase text-foreground font-bold">Gender</label>
									<select className="my-2 p-3 text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full transition-all duration-150"
										onChange={(e) => setGender(e.target.value)} value={gender}>
										<option value="">Select Gender</option>
										<option value="male">Male</option>
										<option value="female">Female</option>
									</select>
								</div>
								<div className="flex justify-center w-full my-4">
									<button className="px-4 py-2 w-full text-foreground bg-primary bg-primary font-bold uppercase rounded-lg shadow hover:shadow-md transition-all duration-150"
										type="button" onClick={create_order} disabled={loading}>
										{loading ? <Loading width="20px" height="20px" color="white" weight="2px" /> : "Order now"}
									</button>
								</div>
							</div>
						</div>
					</div>
				</div>
			</div>
			<div className="sticky top-0 w-full flex flex-col z-20">
				<div className="flex flex-row w-full items-center justify-between bg-linear-to-r from-[rgb(1,42,74)] to-[rgb(42,111,150)] gap-4 px-24 py-4 h-fit">
					<div className="flex items-center space-x-4 flex-1 justify-end relative">
						<Link to="/library/cart"
							className="transition duration-150 ease-in-out text-foreground font-semibold text-center relative w-fit p-3 bg-canvas hover:text-[rgb(1,42,74)] rounded-full">
							Go To Cart Page
						</Link>
						<div className="relative flex items-center max-w-lg flex-1">
							<input type="text" placeholder="Search..."
								className=" border-accent rounded-full p-3 focus:outline-none focus:border-primary flex-1"
								onChange={(e) => setSearchQuery(e.target.value)} />
							<div className="absolute inset-y-0 right-0 flex items-center pointer-events-none mx-4">
								<i className="fa-solid fa-search text-placeholder" />
							</div>
						</div>
						<button type="button"
							className="transition duration-150 ease-in-out text-accent-hover text-center relative p-3 aspect-square bg-canvas hover:text-[rgb(1,42,74)] rounded-full"
							onClick={() => setForm(true)}>
							<i className="fa-solid fa-cart-shopping text-lg" />
							{cartCount > 0 && (
								<div className="bg-danger text-foreground p-1 text-sm rounded-full aspect-square text-center absolute font-bold top-0 right-0 -translate-y-1/4">{cartCount}</div>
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
					<h2 className="font-poppins font-semibold bg-linear-to-r bg-clip-text from-[rgb(1,42,74)] to-[rgb(42,111,150)] text-transparent text-left w-fit">Numidia Library</h2>
				</div>
				<Products products={filteredProducts} setProducts={setProducts} setCurrentPage={setCurrentPage} currentPage={currentPage} totalPages={totalPages} />
			</main>
			<Footer />
		</div>
	);
}
