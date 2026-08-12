import { useState } from "react";
import { useAtom } from "jotai";
import { Link } from "react-router-dom";
import { formVisibilityAtom, emailAtom, phoneNumAtom, cityAtom, wilayaAtom, cartProductsAtom, cartCountAtom, genderAtom, streetAtom } from "@/Components/Atoms/CartFormAtoms";
import { ProductPhotos } from "@/Components/Carousels/ProductPhotos";
import { toast } from "react-toastify";
import { Loading } from "@/Components/Loaders/Loading";
import { createGuestOrder } from "@/services/orders.js";

export function CartForm() {
	const [, setForm] = useAtom(formVisibilityAtom);
	const [cartCount, setCartCount] = useAtom(cartCountAtom);
	const [firstName, setFirstName] = useState("");
	const [lastName, setLastName] = useState("");
	const [loading, setLoading] = useState(false);
	const [gender, setGender] = useAtom(genderAtom);
	const [email, setEmail] = useAtom(emailAtom);
	const [phone_numbers, setPhones] = useAtom(phoneNumAtom);
	const [city, setCity] = useAtom(cityAtom);
	const [wilaya, setWilaya] = useAtom(wilayaAtom);
	const [street, setStreet] = useAtom(streetAtom);
	const [cartProducts, setCartProducts] = useAtom(cartProductsAtom);

	const generateEmail = (e) => {
		e.preventDefault();
		const formatted = lastName.toLowerCase().replace(/\s/g, "") + firstName.toLowerCase().replace(/\s/g, "");
		const rand = Math.floor(Math.random() * 9000) + 1000;
		setEmail(formatted + rand + "@numidia.com");
	};

	const handleInputChange = (index, field, value) => {
		value = value.trim();
		if (value === "") value = "0";
		value = parseInt(value, 10);
		if (isNaN(value) || value < 0) return;

		const updated = [...cartProducts];
		updated[index][field] = value;
		setCartProducts(updated);
		setCartCount(updated.reduce((sum, p) => sum + p.qte, 0));
	};

	const handleRemoveProduct = (id, qte) => {
		setCartCount(cartCount - qte);
		setCartProducts(cartProducts.filter((p) => p.id !== id));
	};

	const create_order = async () => {
		setLoading(true);
		await createGuestOrder({
			name: lastName + " " + firstName,
			email,
			phone_numbers,
			gender,
			city,
			wilaya,
			street,
			products: cartProducts,
		}).then(() => {
			setForm(false);
			toast.success("Ordered successfully", {
				position: "top-center", autoClose: 3000, hideProgressBar: true,
				closeOnClick: true, pauseOnHover: true, draggable: true, theme: "light",
			});
		}).catch(() => { }).finally(() => setLoading(false));
	};

	return (
		<div className="flex-col lg:flex-row flex gap-6 w-full relative items-start">
			<div className="flex w-full flex-col lg:w-3/5 z-40">
				{cartProducts && (
					<div className="flex flex-wrap justify-center gap-6">
						{cartProducts.map((product, index) => (
							<div className="flex w-full rounded-lg bg-canvas shadow-md hover:shadow-lg p-4 gap-4 z-50" key={product.id}>
								<div className="flex w-64 aspect-square">
									<ProductPhotos product={product} />
								</div>
								<div className="flex flex-col flex-1 justify-between items-start gap-4">
									<Link to={"/products/" + product.id} className="flex justify-between items-start w-full">
										<p className="text-s font-bold text-foreground">{product.name}</p>
										<p className="text-s font-bold text-foreground-hover">{product.price}.00 DA</p>
									</Link>
									<div className="flex items-center w-full gap-2">
										<label className="whitespace-nowrap">Quantity:</label>
										<input
											type="number"
											onWheel={(e) => e.target.blur()}
											value={product.qte}
											onChange={(e) => handleInputChange(index, "qte", e.target.value)}
											className="p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow flex-1"
										/>
										<button
											type="button"
											className="text-danger transition duration-150 ease-in-out bg-canvas rounded-full justify-center shadow-md hover:shadow-lg p-3 flex items-center"
											onClick={() => handleRemoveProduct(product.id, product.qte)}
										>
											<i className="fa-solid fa-trash" />
										</button>
									</div>
								</div>
							</div>
						))}
					</div>
				)}
			</div>
			<div className="lg:w-2/5 lg:sticky p-6 rounded-lg bg-canvas w-full flex top-0 h-full">
				<div className="w-full flex flex-row flex-wrap gap-4 justify-center">
					<div className="flex-1">
						<label className="block uppercase text-foreground font-bold">Last Name</label>
						<input type="text"
							className="my-2 p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
							placeholder="Last Name" onChange={(e) => setLastName(e.target.value)} value={lastName} />
					</div>
					<div className="flex-1">
						<label className="block uppercase text-foreground font-bold">First Name</label>
						<input type="text"
							className="my-2 p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
							placeholder="First Name" onChange={(e) => setFirstName(e.target.value)} value={firstName} />
					</div>
					<div className="w-full">
						<label className="block uppercase text-foreground font-bold">Phone Number</label>
						<input type="number" onWheel={(e) => e.target.blur()}
							className="my-2 p-3 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
							placeholder="Phone number" onChange={(e) => setPhones(e.target.value)} />
					</div>
					<div className="w-full">
						<label className="block uppercase text-foreground font-bold">Email address</label>
						<div className="flex my-2 gap-4">
							<input type="email"
								className="p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
								placeholder="Email" onChange={(e) => setEmail(e.target.value)} value={email} />
							<button className="bg-canvas rounded-lg shadow p-2 flex items-center justify-center" onClick={generateEmail}>
								<i className="fa-solid fa-gear" />
							</button>
						</div>
					</div>
					<div className="w-full">
						<label className="block uppercase text-foreground font-bold">Gender</label>
						<select
							className="my-2 p-3 text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
							onChange={(e) => setGender(e.target.value)} value={gender}>
							<option value="">Select gender</option>
							<option value="male">Male</option>
							<option value="female">Female</option>
						</select>
					</div>
					<div className="w-full">
						<label className="block uppercase text-foreground font-bold">Wilaya</label>
						<input type="text"
							className="my-2 p-3 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
							placeholder="Wilaya" onChange={(e) => setWilaya(e.target.value)} value={wilaya} />
					</div>
					<div className="w-full">
						<label className="block uppercase text-foreground font-bold">City</label>
						<input type="text"
							className="my-2 p-3 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
							placeholder="City" onChange={(e) => setCity(e.target.value)} value={city} />
					</div>
					<div className="w-full">
						<label className="block uppercase text-foreground font-bold">Street</label>
						<input type="text"
							className="my-2 p-3 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
							placeholder="Street" onChange={(e) => setStreet(e.target.value)} value={street} />
					</div>
					<div className="flex justify-center w-full my-4">
						<button
							className="px-4 py-2 whitespace-nowrap w-full text-foreground bg-primary bg-primary font-bold uppercase rounded-lg shadow hover:shadow-md outline-none focus:outline-none ease-linear transition-all duration-150"
							type="button" onClick={create_order} disabled={loading}>
							{loading ? <Loading width="20px" height="20px" color="white" weight="2px" /> : "Order now"}
						</button>
					</div>
				</div>
			</div>
		</div>
	);
}
