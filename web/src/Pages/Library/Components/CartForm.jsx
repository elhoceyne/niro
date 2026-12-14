import { useState } from "react";
import { useAtom } from "jotai";
import { Link } from "react-router-dom";
import { Settings, Trash2 } from "lucide-react";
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
import { EmptyState, IconButton } from "@/Components/UI/Primitives";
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

	const inputCls =
		"h-10 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3.5 text-sm text-foreground placeholder:text-placeholder transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";
	const labelCls = "mb-1.5 block text-xs font-medium text-muted";
	const orderTotal = cartProducts.reduce(
		(sum, p) => sum + (Number(p.price) || 0) * (Number(p.qte) || 0),
		0
	);

	return (
		<div className="flex w-full flex-col items-start gap-6 lg:flex-row">
			<div className="flex w-full flex-col lg:w-3/5">
				<FieldError error={fieldErrors.products} />
				{cartProducts.length === 0 ? (
					<EmptyState
						title="Your cart is empty"
						description="Add products from the library catalog to place an order."
					/>
				) : (
					<div className="divide-y divide-md-outline-variant overflow-hidden rounded-[24px] border border-md-outline-variant bg-md-surface-low">
						{cartProducts.map((product, index) => (
							<div
								className="flex w-full flex-col gap-4 p-4 sm:flex-row"
								key={product.id}
							>
								<div className="aspect-square w-full shrink-0 overflow-hidden rounded-[20px] border border-md-outline-variant bg-md-surface-lowest sm:w-32">
									<SafeBoundary variant="inline" fallback={null}>
										<ProductPhotos product={product} />
									</SafeBoundary>
								</div>
								<div className="flex flex-1 flex-col justify-between gap-3">
									<Link to={"/products/" + product.id} className="flex items-start justify-between gap-3">
										<p className="text-sm font-semibold text-foreground hover:text-primary">{product.name}</p>
										<p className="font-mono-num shrink-0 text-sm font-bold text-primary">
											{Number.isFinite(Number(product.price))
												? `${Number(product.price).toFixed(2)} DA`
												: `${product.price}.00 DA`}
										</p>
									</Link>
									<div className="w-full">
										<div className="flex w-full items-center gap-2">
											<label
												htmlFor={`cart-qty-${product.id ?? index}`}
												className="text-xs font-medium text-muted whitespace-nowrap"
											>
												Quantity
											</label>
											<input
												id={`cart-qty-${product.id ?? index}`}
												type="number"
												min={1}
												onWheel={(e) => e.target.blur()}
												value={product.qte}
												onChange={(e) => handleInputChange(index, "qte", e.target.value)}
												className={inputCls}
											/>
											<IconButton
												tone="danger"
												size="lg"
												aria-label="Remove product"
												title="Remove product"
												onClick={() => handleRemoveProduct(product.id)}
											>
												<Trash2 className="h-4 w-4" aria-hidden="true" />
											</IconButton>
										</div>
										<FieldError error={fieldErrors[`products.${index}.qte`]} />
									</div>
								</div>
							</div>
						))}
					</div>
				)}
			</div>
			<form
				onSubmit={create_order}
				noValidate
				className="flex w-full flex-col rounded-[24px] border border-md-outline-variant bg-md-surface-low p-5 lg:sticky lg:top-0 lg:w-2/5"
			>
				<div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-2">
					<div className="sm:col-span-2">
						<FormErrorBanner message={formError} />
					</div>
					<div>
						<label htmlFor="cart-last-name" className={labelCls}>
							Last name
						</label>
						<input
							id="cart-last-name"
							type="text"
							className={inputCls}
							placeholder="Last name"
							onChange={(e) => {
								setLastName(e.target.value);
								clearFieldError("lastName");
							}}
							value={lastName}
						/>
						<FieldError error={fieldErrors.lastName || fieldErrors.lastname} />
					</div>
					<div>
						<label htmlFor="cart-first-name" className={labelCls}>
							First name
						</label>
						<input
							id="cart-first-name"
							type="text"
							className={inputCls}
							placeholder="First name"
							onChange={(e) => {
								setFirstName(e.target.value);
								clearFieldError("firstName");
							}}
							value={firstName}
						/>
						<FieldError error={fieldErrors.firstName || fieldErrors.firstname} />
					</div>
					<div className="sm:col-span-2">
						<label htmlFor="cart-phone" className={labelCls}>
							Phone number
						</label>
						<input
							id="cart-phone"
							type="tel"
							inputMode="tel"
							className={inputCls}
							placeholder="Phone number"
							value={phone_numbers}
							onChange={(e) => {
								setPhones(e.target.value);
								clearFieldError("phone_numbers");
							}}
						/>
						<FieldError error={fieldErrors.phone_numbers} />
					</div>
					<div className="sm:col-span-2">
						<label htmlFor="cart-email" className={labelCls}>
							Email address
						</label>
						<div className="flex items-center gap-2">
							<input
								id="cart-email"
								type="email"
								className={inputCls}
								placeholder="Email"
								onChange={(e) => {
									setEmail(e.target.value);
									clearFieldError("email");
								}}
								value={email}
							/>
							<IconButton
								tone="neutral"
								size="lg"
								onClick={generateEmail}
								aria-label="Generate email"
								title="Generate email"
							>
								<Settings className="h-4 w-4" aria-hidden="true" />
							</IconButton>
						</div>
						<FieldError error={fieldErrors.email} />
					</div>
					<div className="sm:col-span-2">
						<label htmlFor="cart-gender" className={labelCls}>
							Gender
						</label>
						<select
							id="cart-gender"
							className={inputCls}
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
					<div>
						<label htmlFor="cart-wilaya" className={labelCls}>
							Wilaya
						</label>
						<input
							id="cart-wilaya"
							type="text"
							className={inputCls}
							placeholder="Wilaya"
							onChange={(e) => setWilaya(e.target.value)}
							value={wilaya}
						/>
					</div>
					<div>
						<label htmlFor="cart-city" className={labelCls}>
							City
						</label>
						<input
							id="cart-city"
							type="text"
							className={inputCls}
							placeholder="City"
							onChange={(e) => setCity(e.target.value)}
							value={city}
						/>
					</div>
					<div className="sm:col-span-2">
						<label htmlFor="cart-street" className={labelCls}>
							Street
						</label>
						<input
							id="cart-street"
							type="text"
							className={inputCls}
							placeholder="Street"
							onChange={(e) => setStreet(e.target.value)}
							value={street}
						/>
					</div>
					{cartProducts.length > 0 ? (
						<div className="flex items-center justify-between border-t border-md-outline-variant pt-3 sm:col-span-2">
							<span className="text-xs font-medium text-muted">Order total</span>
							<span className="font-mono-num text-base font-bold text-foreground">
								{orderTotal.toFixed(2)} DA
							</span>
						</div>
					) : null}
					<div className="pt-1 sm:col-span-2">
						<ActionButton
							type="submit"
							size="lg"
							loading={loading}
							loadingText="Ordering..."
							className="w-full"
						>
							Order now
						</ActionButton>
					</div>
				</div>
			</form>
		</div>
	);
}
