import { useEffect, useState } from "react";
import { useAtom } from "jotai";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Trash2 } from "lucide-react";
import { z } from "zod";
import {
	formVisibilityAtom,
	emailAtom,
	phoneNumAtom,
	cartProductsAtom,
	cartCountAtom,
	genderAtom,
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
import { fetchProduct } from "@/services/products.js";
import { notifyError, notifySuccess } from "@/utils/feedback.js";
import {
	emailSchema,
	phoneSchema,
	positiveNumberSchema,
	requiredString,
	validateSchema,
} from "@/utils/validation.js";

const cartPageSchema = z.object({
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

function CartItemSkeleton() {
	return (
		<div
			className="flex w-full animate-pulse flex-col gap-4 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-4 sm:flex-row"
			aria-busy="true"
			aria-label="Loading cart item"
		>
			<div className="aspect-square w-full shrink-0 rounded-[20px] bg-skeleton sm:w-32" />
			<div className="flex flex-1 flex-col justify-between gap-3">
				<div className="flex items-start justify-between gap-3">
					<div className="h-4 w-48 rounded-full bg-skeleton" />
					<div className="h-4 w-20 rounded-full bg-skeleton" />
				</div>
				<div className="flex items-center gap-2">
					<div className="h-4 w-16 rounded-full bg-skeleton" />
					<div className="h-10 flex-1 rounded-xl bg-skeleton" />
					<div className="h-9 w-9 shrink-0 rounded-full bg-skeleton" />
				</div>
			</div>
		</div>
	);
}

export function CartPageForm() {
	const [, setForm] = useAtom(formVisibilityAtom);
	const [, setCartCount] = useAtom(cartCountAtom);
	const [gender, setGender] = useAtom(genderAtom);
	const [email, setEmail] = useAtom(emailAtom);
	const [phone_numbers, setPhones] = useAtom(phoneNumAtom);
	const [cartProducts, setCartProducts] = useAtom(cartProductsAtom);
	const [loading, setLoading] = useState(false);
	const [isFetchingProduct, setIsFetchingProduct] = useState(false);
	const [firstName, setFirstName] = useState("");
	const [lastName, setLastName] = useState("");
	const [fieldErrors, setFieldErrors] = useState({});
	const [formError, setFormError] = useState("");
	const { productId } = useParams();
	const navigate = useNavigate();

	const clearFieldError = (field) => {
		setFieldErrors((prev) => {
			if (!prev[field]) return prev;
			const next = { ...prev };
			delete next[field];
			return next;
		});
		if (formError) setFormError("");
	};

	useEffect(() => {
		if (!productId) {
			setIsFetchingProduct(false);
			return undefined;
		}
		let cancelled = false;
		setIsFetchingProduct(true);
		fetchProduct(productId)
			.then((data) => {
				if (cancelled || !data?.id) return;
				setCartProducts((prev) => {
					const existing = prev.find((p) => p.id === data.id);
					if (existing) {
						return prev.map((p) => (p.id === data.id ? { ...p, qte: p.qte + 1 } : p));
					}
					return [...prev, { ...data, qte: 1 }];
				});
				setCartCount((prev) => prev + 1);
			})
			.catch(() => {})
			.finally(() => {
				if (!cancelled) setIsFetchingProduct(false);
			});
		return () => {
			cancelled = true;
		};
	}, [productId, setCartProducts, setCartCount]);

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

		const validation = validateSchema(cartPageSchema, {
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
				products: cartProducts.map((item) => ({ ...item, qte: Number(item.qte) })),
			});
			setForm(false);
			notifySuccess("Ordered successfully");
			setCartCount(0);
			setCartProducts([]);
			navigate("/library");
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
			<div className="flex w-full flex-col gap-4 lg:w-2/3">
				<FieldError error={fieldErrors.products} />
				{isFetchingProduct && cartProducts.length === 0 ? (
					<CartItemSkeleton />
				) : cartProducts.length === 0 ? (
					<EmptyState
						title="Your cart is empty"
						description="Add products from the library catalog below to place an order."
					/>
				) : (
					<div className="divide-y divide-md-outline-variant overflow-hidden rounded-[24px] border border-md-outline-variant bg-md-surface-lowest">
						{cartProducts.map((product, index) => (
							<div
								className="flex w-full flex-col gap-4 p-4 sm:flex-row"
								key={product.id}
							>
								<div className="aspect-square w-full shrink-0 overflow-hidden rounded-[20px] border border-md-outline-variant bg-md-surface-low sm:w-32">
									<SafeBoundary variant="inline" fallback={null}>
										<ProductPhotos product={product} />
									</SafeBoundary>
								</div>
								<div className="flex flex-1 flex-col justify-between gap-3">
									<Link
										to={`/products/${product.id}`}
										className="flex items-start justify-between gap-3 rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
									>
										<p className="text-sm font-semibold text-foreground transition-colors hover:text-primary">
											{product.name}
										</p>
										<p className="font-mono-num shrink-0 text-sm font-bold text-primary">
											{Number.isFinite(Number(product.price))
												? `${Number(product.price).toFixed(2)} DA`
												: `${product.price}.00 DA`}
										</p>
									</Link>
									<div className="w-full">
										<div className="flex w-full items-center gap-2">
											<label
												htmlFor={`cart-page-qty-${product.id ?? index}`}
												className="text-xs font-medium text-muted whitespace-nowrap"
											>
												Quantity
											</label>
											<input
												id={`cart-page-qty-${product.id ?? index}`}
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
				className="flex w-full flex-col rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5 lg:sticky lg:top-20 lg:w-1/3"
			>
				<div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-2">
					<div className="sm:col-span-2">
						<FormErrorBanner message={formError} />
					</div>
					<div>
						<label htmlFor="cart-page-last-name" className={labelCls}>
							Last name
						</label>
						<input
							id="cart-page-last-name"
							type="text"
							className={inputCls}
							placeholder="Last Name"
							onChange={(e) => {
								setLastName(e.target.value);
								clearFieldError("lastName");
							}}
							value={lastName}
						/>
						<FieldError error={fieldErrors.lastName || fieldErrors.lastname} />
					</div>
					<div>
						<label htmlFor="cart-page-first-name" className={labelCls}>
							First name
						</label>
						<input
							id="cart-page-first-name"
							type="text"
							className={inputCls}
							placeholder="First Name"
							onChange={(e) => {
								setFirstName(e.target.value);
								clearFieldError("firstName");
							}}
							value={firstName}
						/>
						<FieldError error={fieldErrors.firstName || fieldErrors.firstname} />
					</div>
					<div className="sm:col-span-2">
						<label htmlFor="cart-page-phone" className={labelCls}>
							Phone number
						</label>
						<input
							id="cart-page-phone"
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
						<label htmlFor="cart-page-email" className={labelCls}>
							Email
						</label>
						<input
							id="cart-page-email"
							type="email"
							className={inputCls}
							placeholder="Email"
							onChange={(e) => {
								setEmail(e.target.value);
								clearFieldError("email");
							}}
							value={email}
						/>
						<FieldError error={fieldErrors.email} />
					</div>
					<div className="sm:col-span-2">
						<label htmlFor="cart-page-gender" className={labelCls}>
							Gender
						</label>
						<select
							id="cart-page-gender"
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
