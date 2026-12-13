import { useState } from "react";
import { useAtom } from "jotai";
import { Link } from "react-router-dom";
import { z } from "zod";
import {
	formVisibilityAtom,
	emailAtom,
	phoneNumAtom,
	cityAtom,
	wilayaAtom,
	cartProductsAtom,
	cartCountAtom,
	genderAtom,
	streetAtom,
} from "@/Components/Atoms/CartFormAtoms";
import { ProductPhotos } from "@/Components/Carousels/ProductPhotos";
import {
	ActionButton,
	FieldError,
	FormErrorBanner,
	SafeBoundary,
} from "@/Components/Resilience";
import { extractApiErrors } from "@/config/axios.js";
import { createGuestOrder } from "@/services/orders.js";
import { notifyError, notifySuccess } from "@/utils/feedback.js";
import {
	emailSchema,
	phoneSchema,
	positiveNumberSchema,
	requiredString,
	validateSchema,
} from "@/utils/validation.js";

const cartSchema = z.object({
	firstName: requiredString("First name"),
	lastName: requiredString("Last name"),
	phone_numbers: phoneSchema,
	email: emailSchema,
	gender: z.string().refine((v) => v === "male" || v === "female", "Please select a gender"),
	products: z
		.array(
			z.object({
				id: z.union([z.string(), z.number()]),
				qte: positiveNumberSchema("Quantity"),
			})
		)
		.min(1, "Your cart is empty"),
});

export function CartForm() {
	const [, setForm] = useAtom(formVisibilityAtom);
	const [, setCartCount] = useAtom(cartCountAtom);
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
	const [fieldErrors, setFieldErrors] = useState({});
	const [formError, setFormError] = useState("");

	const clearFieldError = (field) => {
		setFieldErrors((prev) => {
			if (!prev[field]) return prev;
			const next = { ...prev };
			delete next[field];
			return next;
		});
		if (formError) setFormError("");
	};

	const generateEmail = (e) => {
		e.preventDefault();
		const formatted =
			lastName.toLowerCase().replace(/\s/g, "") +
			firstName.toLowerCase().replace(/\s/g, "");
		const rand = Math.floor(Math.random() * 9000) + 1000;
		setEmail(`${formatted}${rand}@niro.edu`);
		clearFieldError("email");
	};

	const handleInputChange = (index, field, value) => {
		const trimmed = value.trim();
		const parsed = trimmed === "" ? 0 : parseInt(trimmed, 10);
		if (Number.isNaN(parsed) || parsed < 0) return;

		const updated = cartProducts.map((item, i) =>
			i === index ? { ...item, [field]: parsed } : item
		);
		setCartProducts(updated);
		setCartCount(updated.reduce((sum, p) => sum + (Number(p.qte) || 0), 0));
		clearFieldError(`products.${index}.qte`);
		clearFieldError("products");
	};

	const handleRemoveProduct = (id) => {
		const updated = cartProducts.filter((p) => p.id !== id);
		setCartProducts(updated);
		setCartCount(updated.reduce((sum, p) => sum + (Number(p.qte) || 0), 0));
		clearFieldError("products");
	};

	const create_order = async (event) => {
		event?.preventDefault();
		if (loading) return;

		const validation = validateSchema(cartSchema, {
			firstName,
			lastName,
			phone_numbers,
			email,
			gender,
			products: cartProducts,
		});
		if (!validation.success) {
			setFieldErrors(validation.fieldErrors);
			setFormError(validation.message);
			return;
		}

		setFieldErrors({});
		setFormError("");
		setLoading(true);
		try {
			await createGuestOrder({
				name: `${lastName.trim()} ${firstName.trim()}`.trim(),
				email: email.trim(),
				phone_numbers: phone_numbers.trim(),
				gender,
				city,
				wilaya,
				street,
				products: cartProducts.map((item) => ({ ...item, qte: Number(item.qte) })),
			});
			setCartProducts([]);
			setCartCount(0);
			setForm(false);
			notifySuccess("Ordered successfully");
		} catch (err) {
			const extracted = extractApiErrors(err);
			setFieldErrors(extracted.fieldErrors);
			setFormError(extracted.message);
			notifyError(extracted.message);
		} finally {
			setLoading(false);
		}
	};

	return (
		<div className="flex-col lg:flex-row flex gap-6 w-full relative items-start">
			<div className="flex w-full flex-col lg:w-3/5 z-40">
				<FieldError error={fieldErrors.products} />
				{cartProducts.length === 0 ? (
					<div className="rounded-xl border border-border bg-canvas p-6 text-center text-sm text-muted">
						Your cart is empty.
					</div>
				) : (
					<div className="flex flex-wrap justify-center gap-6">
						{cartProducts.map((product, index) => (
							<div className="flex w-full rounded-lg bg-canvas shadow-md hover:shadow-lg p-4 gap-4 z-50" key={product.id}>
								<div className="flex w-64 aspect-square">
									<SafeBoundary variant="inline" fallback={null}>
										<ProductPhotos product={product} />
									</SafeBoundary>
								</div>
								<div className="flex flex-col flex-1 justify-between items-start gap-4">
									<Link to={"/products/" + product.id} className="flex justify-between items-start w-full">
										<p className="text-s font-bold text-foreground">{product.name}</p>
										<p className="text-s font-bold text-foreground-hover">{product.price}.00 DA</p>
									</Link>
									<div className="w-full">
										<div className="flex items-center w-full gap-2">
											<label className="whitespace-nowrap">Quantity:</label>
											<input
												type="number"
												min={1}
												onWheel={(e) => e.target.blur()}
												value={product.qte}
												onChange={(e) => handleInputChange(index, "qte", e.target.value)}
												className="p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow flex-1"
											/>
											<button
												type="button"
												className="text-danger transition duration-150 ease-in-out bg-canvas rounded-full justify-center shadow-md hover:shadow-lg p-3 flex items-center"
												onClick={() => handleRemoveProduct(product.id)}
											>
												<i className="fa-solid fa-trash" />
											</button>
										</div>
										<FieldError error={fieldErrors[`products.${index}.qte`]} />
									</div>
								</div>
							</div>
						))}
					</div>
				)}
			</div>
			<form onSubmit={create_order} noValidate className="lg:w-2/5 lg:sticky p-6 rounded-lg bg-canvas w-full flex top-0 h-full">
				<div className="w-full flex flex-row flex-wrap gap-4 justify-center">
					<div className="w-full">
						<FormErrorBanner message={formError} />
					</div>
					<div className="flex-1 min-w-[140px]">
						<label className="block uppercase text-foreground font-bold">Last Name</label>
						<input
							type="text"
							className="my-2 p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
							placeholder="Last Name"
							onChange={(e) => {
								setLastName(e.target.value);
								clearFieldError("lastName");
							}}
							value={lastName}
						/>
						<FieldError error={fieldErrors.lastName || fieldErrors.lastname} />
					</div>
					<div className="flex-1 min-w-[140px]">
						<label className="block uppercase text-foreground font-bold">First Name</label>
						<input
							type="text"
							className="my-2 p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
							placeholder="First Name"
							onChange={(e) => {
								setFirstName(e.target.value);
								clearFieldError("firstName");
							}}
							value={firstName}
						/>
						<FieldError error={fieldErrors.firstName || fieldErrors.firstname} />
					</div>
					<div className="w-full">
						<label className="block uppercase text-foreground font-bold">Phone Number</label>
						<input
							type="tel"
							inputMode="tel"
							className="my-2 p-3 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
							placeholder="Phone number"
							value={phone_numbers}
							onChange={(e) => {
								setPhones(e.target.value);
								clearFieldError("phone_numbers");
							}}
						/>
						<FieldError error={fieldErrors.phone_numbers} />
					</div>
					<div className="w-full">
						<label className="block uppercase text-foreground font-bold">Email address</label>
						<div className="flex my-2 gap-4">
							<input
								type="email"
								className="p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
								placeholder="Email"
								onChange={(e) => {
									setEmail(e.target.value);
									clearFieldError("email");
								}}
								value={email}
							/>
							<button
								type="button"
								className="bg-canvas rounded-lg shadow p-2 flex items-center justify-center"
								onClick={generateEmail}
							>
								<i className="fa-solid fa-gear" />
							</button>
						</div>
						<FieldError error={fieldErrors.email} />
					</div>
					<div className="w-full">
						<label className="block uppercase text-foreground font-bold">Gender</label>
						<select
							className="my-2 p-3 text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
							onChange={(e) => {
								setGender(e.target.value);
								clearFieldError("gender");
							}}
							value={gender}
						>
							<option value="">Select gender</option>
							<option value="male">Male</option>
							<option value="female">Female</option>
						</select>
						<FieldError error={fieldErrors.gender} />
					</div>
					<div className="w-full">
						<label className="block uppercase text-foreground font-bold">Wilaya</label>
						<input
							type="text"
							className="my-2 p-3 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
							placeholder="Wilaya"
							onChange={(e) => setWilaya(e.target.value)}
							value={wilaya}
						/>
					</div>
					<div className="w-full">
						<label className="block uppercase text-foreground font-bold">City</label>
						<input
							type="text"
							className="my-2 p-3 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
							placeholder="City"
							onChange={(e) => setCity(e.target.value)}
							value={city}
						/>
					</div>
					<div className="w-full">
						<label className="block uppercase text-foreground font-bold">Street</label>
						<input
							type="text"
							className="my-2 p-3 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
							placeholder="Street"
							onChange={(e) => setStreet(e.target.value)}
							value={street}
						/>
					</div>
					<div className="flex justify-center w-full my-4">
						<ActionButton
							type="submit"
							loading={loading}
							loadingText="Ordering..."
							className="w-full py-2.5 whitespace-nowrap font-bold uppercase shadow hover:shadow-md"
						>
							Order now
						</ActionButton>
					</div>
				</div>
			</form>
		</div>
	);
}
