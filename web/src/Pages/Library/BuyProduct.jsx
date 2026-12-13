import { useCallback, useEffect, useState } from "react";
import { useAtom } from "jotai";
import { useNavigate, useParams } from "react-router-dom";
import { z } from "zod";
import { formVisibilityAtom, genderAtom, emailAtom, phoneNumAtom } from "@/Components/Atoms/CartFormAtoms";
import { ProductPhotos } from "@/Components/Carousels/ProductPhotos";
import { FooterSmallDark } from "@/Components/Footers/FooterSmallDark";
import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import {
	ActionButton,
	DetailSkeleton,
	FieldError,
	FormErrorBanner,
	SafeBoundary,
} from "@/Components/Resilience";
import { extractApiErrors } from "@/config/axios.js";
import { fetchProduct } from "@/services/products.js";
import { createGuestOrder } from "@/services/orders.js";
import { notifyError, notifySuccess } from "@/utils/feedback.js";
import {
	emailSchema,
	phoneSchema,
	positiveNumberSchema,
	requiredString,
	validateSchema,
} from "@/utils/validation.js";

const buyProductSchema = z.object({
	firstName: requiredString("First name"),
	lastName: requiredString("Last name"),
	phone_numbers: phoneSchema,
	email: emailSchema,
	gender: z.string().refine((v) => v === "male" || v === "female", "Please select a gender"),
	qte: positiveNumberSchema("Quantity"),
});

export function BuyProduct() {
	const [, setForm] = useAtom(formVisibilityAtom);
	const [gender, setGender] = useAtom(genderAtom);
	const [email, setEmail] = useAtom(emailAtom);
	const [phone_numbers, setPhones] = useAtom(phoneNumAtom);
	const [loading, setLoading] = useState(false);
	const [isProductLoading, setIsProductLoading] = useState(true);
	const [qte, setQte] = useState(1);
	const [product, setProduct] = useState({});
	const [firstName, setFirstName] = useState("");
	const [lastName, setLastName] = useState("");
	const [fieldErrors, setFieldErrors] = useState({});
	const [formError, setFormError] = useState("");

	const { productId } = useParams();
	const navigate = useNavigate();

	const loadProduct = useCallback(async () => {
		if (!productId) {
			setIsProductLoading(false);
			return;
		}
		setIsProductLoading(true);
		try {
			const data = await fetchProduct(productId);
			setProduct(data ?? {});
		} catch {
			// Handled by axios interceptor
		} finally {
			setIsProductLoading(false);
		}
	}, [productId]);

	useEffect(() => {
		loadProduct();
	}, [loadProduct]);

	const clearFieldError = (field) => {
		setFieldErrors((prev) => {
			if (!prev[field]) return prev;
			const next = { ...prev };
			delete next[field];
			return next;
		});
		if (formError) setFormError("");
	};

	const create_order = async (event) => {
		event?.preventDefault();
		if (loading) return;

		const validation = validateSchema(buyProductSchema, {
			firstName,
			lastName,
			phone_numbers,
			email,
			gender,
			qte,
		});
		if (!validation.success) {
			setFieldErrors(validation.fieldErrors);
			setFormError(validation.message);
			return;
		}
		if (!product?.id) {
			setFormError("Product details are still loading.");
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
				products: [{ ...product, qte: Number(qte) }],
			});
			setForm(false);
			notifySuccess("Ordered successfully");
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

	return (
		<div className="flex flex-col bg-linear-to-r min-h-screen from-[rgb(1,42,74)] to-primary-hover w-full justify-between">
			<IndexNavbar className="z-50 w-full flex items-center justify-between navbar-expand-lg text-foreground bg-linear-to-r from-[rgb(1,42,74)] to-primary-hover font-poppins px-12 py-4" />
			<div className="flex justify-center w-full p-8 m-auto">
				<div className="relative w-full sm:w-4/5 shadow-lg rounded-3xl bg-accent p-6">
					<SafeBoundary title="Unable to load product checkout" onReset={loadProduct}>
						{isProductLoading ? (
							<DetailSkeleton />
						) : (
							<div className="flex flex-col lg:flex-row gap-10 w-full items-start">
								<div className="w-full lg:w-1/2 z-40">
									<div className="flex flex-col w-full rounded-lg bg-canvas shadow-md hover:shadow-lg p-4 gap-4 z-50" key={product.id}>
										<div className="aspect-square">
											<SafeBoundary variant="inline" fallback={null}>
												<ProductPhotos product={product} />
											</SafeBoundary>
										</div>
										<div className="flex flex-col flex-1 justify-between items-start gap-4">
											<div className="flex justify-between items-start w-full">
												<p className="text-s font-bold text-foreground">{product.name}</p>
												<p className="text-s font-bold text-foreground-hover">{product.price}.00 DA</p>
											</div>
											<div className="w-full">
												<div className="flex items-center w-full gap-2">
													<label className="whitespace-nowrap">Quantity:</label>
													<input
														type="number"
														min={1}
														onWheel={(e) => e.target.blur()}
														value={qte}
														onChange={(e) => {
															setQte(e.target.value);
															clearFieldError("qte");
														}}
														className="p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow flex-1"
													/>
												</div>
												<FieldError error={fieldErrors.qte} />
											</div>
										</div>
									</div>
								</div>
								<form onSubmit={create_order} noValidate className="lg:w-1/2 lg:sticky w-full bottom-0 h-fit">
									<h4 className="font-bold mb-4">Buy Product Now</h4>
									<div className="w-full flex flex-wrap gap-4 justify-center">
										<div className="w-full">
											<FormErrorBanner message={formError} />
										</div>
										<div className="flex-1 min-w-[140px]">
											<label className="block uppercase text-foreground font-bold">Last Name</label>
											<input
												type="text"
												className="my-2 p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full transition-all duration-150"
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
												className="my-2 p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full transition-all duration-150"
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
												className="my-2 p-3 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full transition-all duration-150"
												placeholder="Phone Number"
												value={phone_numbers}
												onChange={(e) => {
													setPhones(e.target.value);
													clearFieldError("phone_numbers");
												}}
											/>
											<FieldError error={fieldErrors.phone_numbers} />
										</div>
										<div className="w-full">
											<label className="block uppercase text-foreground font-bold">Email</label>
											<input
												type="email"
												className="my-2 p-3 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full transition-all duration-150"
												placeholder="Email"
												onChange={(e) => {
													setEmail(e.target.value);
													clearFieldError("email");
												}}
												value={email}
											/>
											<FieldError error={fieldErrors.email} />
										</div>
										<div className="w-full">
											<label className="block uppercase text-foreground font-bold">Gender</label>
											<select
												className="my-2 p-3 text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full transition-all duration-150"
												onChange={(e) => {
													setGender(e.target.value);
													clearFieldError("gender");
												}}
												value={gender}
											>
												<option value="">Select Gender</option>
												<option value="male">Male</option>
												<option value="female">Female</option>
											</select>
											<FieldError error={fieldErrors.gender} />
										</div>
										<div className="flex justify-center w-full my-4">
											<ActionButton
												type="submit"
												loading={loading}
												loadingText="Ordering..."
												className="w-full py-2.5 font-bold uppercase shadow hover:shadow-md"
											>
												Order now
											</ActionButton>
										</div>
									</div>
								</form>
							</div>
						)}
					</SafeBoundary>
				</div>
			</div>
			<FooterSmallDark />
		</div>
	);
}
