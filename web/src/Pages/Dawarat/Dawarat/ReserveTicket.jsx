import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { z } from "zod";
import Swal from "sweetalert2";
import { DawaratPhotos } from "@/Components/Carousels/DawaratPhotos";
import { FooterSmallDark } from "@/Components/Footers/FooterSmallDark";
import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import { SelectOption } from "@/Components/Dropdowns/SelectOption";
import { fetchDawaratPublic, reserveGuestTicket } from "@/services/dawarat.js";
import { fetchLevels } from "@/services/levels.js";
import { useAsyncAction } from "@/hooks/useAsyncAction.js";
import { ActionButton, DetailSkeleton, FieldError, FormErrorBanner, SafeBoundary } from "@/Components/Resilience";
import { emailSchema, phoneSchema, requiredString, validateSchema } from "@/utils/validation.js";

const reserveTicketSchema = z.object({
	firstName: requiredString("First name"),
	lastName: requiredString("Last name"),
	name: requiredString("Full name"),
	email: emailSchema,
	phone_numbers: phoneSchema,
	gender: z.enum(["male", "female"], { message: "Select a valid gender" }),
	level_id: z
		.union([z.string(), z.number()], { required_error: "Level is required" })
		.transform((val) => String(val ?? "").trim())
		.refine((val) => val.length > 0, "Level is required"),
});

export function ReserveTicket() {
	const { id } = useParams();
	const navigate = useNavigate();

	const [gender, setGender] = useState("male");
	const [email, setEmail] = useState("");
	const [phone_numbers, setPhones] = useState("");
	const [dawarat, setDawarat] = useState({});
	const [loadingDawarat, setLoadingDawarat] = useState(true);
	const [firstName, setFirstName] = useState("");
	const [lastName, setLastName] = useState("");
	const [level_id, setLevelId] = useState("");
	const [levels, setLevels] = useState([]);
	const [levelPage, setLevelPage] = useState(1);
	const [levelLastPage, setLevelLastPage] = useState(1);
	const [levelSearch, setLevelSearch] = useState("");
	const [clientErrors, setClientErrors] = useState({});
	const [clientBanner, setClientBanner] = useState("");

	const {
		execute,
		isPending,
		error: serverError,
		fieldErrors: serverFieldErrors,
	} = useAsyncAction(
		(payload) => reserveGuestTicket(payload),
		{
			toastOnError: true,
			onSuccess: () => {
				Swal.fire({
					title: "Success!",
					text: "Ticket reservation successfully",
					icon: "success",
					showConfirmButton: false,
					timer: 3000,
					didClose: () => navigate("/"),
				});
			},
		}
	);

	const clearFieldError = (field) => {
		if (clientErrors[field]) {
			setClientErrors((prev) => {
				const next = { ...prev };
				delete next[field];
				return next;
			});
		}
		if (clientBanner) setClientBanner("");
	};

	useEffect(() => {
		if (!id) return;
		let cancelled = false;
		setLoadingDawarat(true);
		fetchDawaratPublic(id)
			.then((data) => {
				if (cancelled) return;
				setDawarat({ ...data, pictures: data.photos });
			})
			.catch(() => {})
			.finally(() => {
				if (!cancelled) setLoadingDawarat(false);
			});
		return () => {
			cancelled = true;
		};
	}, [id]);

	useEffect(() => {
		let cancelled = false;
		fetchLevels({ page: levelPage, search: levelSearch })
			.then((res) => {
				if (cancelled) return;
				setLevels(
					(res.data ?? []).map((item) => ({
						...item,
						label: `${item.education ? item.education + " " : ""}${item.year ? item.year + " " : ""}${item.specialty ?? ""}`,
					}))
				);
				setLevelLastPage(res.last_page ?? 1);
			})
			.catch(() => {});
		return () => {
			cancelled = true;
		};
	}, [levelPage, levelSearch]);

	const hasClientErrors = Object.keys(clientErrors).length > 0;
	const fieldErrors = hasClientErrors ? clientErrors : serverFieldErrors ?? {};
	const bannerError = clientBanner || (!hasClientErrors ? serverError : "");

	const handleSubmit = async (event) => {
		event.preventDefault();
		const fullName = `${lastName} ${firstName}`.trim();
		const validation = validateSchema(reserveTicketSchema, {
			firstName,
			lastName,
			name: fullName,
			email,
			phone_numbers,
			gender,
			level_id,
		});

		if (!validation.success) {
			setClientErrors(validation.fieldErrors);
			setClientBanner(validation.message);
			return;
		}

		setClientErrors({});
		setClientBanner("");

		await execute({
			name: validation.data.name,
			firstname: validation.data.firstName,
			lastname: validation.data.lastName,
			email: validation.data.email,
			phone_numbers: validation.data.phone_numbers,
			gender: validation.data.gender,
			level_id: validation.data.level_id,
			dawarat_id: dawarat.id,
		});
	};

	return (
		<div className="flex flex-col bg-linear-to-r min-h-screen from-[rgb(1,42,74)] to-primary-hover w-full justify-between">
			<IndexNavbar className="z-50 w-full flex items-center justify-between navbar-expand-lg text-foreground bg-linear-to-r from-[rgb(1,42,74)] to-primary-hover font-poppins px-12 py-4" />
			<div className="flex relative z-30 justify-center w-full p-8 m-auto">
				<SafeBoundary variant="section" title="Reservation error">
					<div className="relative w-full sm:w-4/5 shadow-lg rounded-3xl bg-accent p-6">
						<div className="flex flex-col lg:flex-row gap-10 w-full items-start">
							<div className="w-full lg:w-1/2 z-40">
								{loadingDawarat ? (
									<DetailSkeleton />
								) : (
									<div
										className="flex flex-col w-full rounded-lg bg-canvas shadow-md hover:shadow-lg p-4 gap-4 z-50"
										key={dawarat.id}
									>
										<div className="aspect-square">
											<DawaratPhotos product={dawarat} />
										</div>
										<div className="flex flex-col flex-1 justify-between items-start gap-4">
											<div className="flex justify-between items-start w-full">
												<p className="text-s font-bold text-foreground">
													{dawarat.module} {dawarat.teacher?.user?.firstname} {dawarat.level?.year}{" "}
													{dawarat.level?.education} {dawarat.level?.specialty}
												</p>
												<p className="text-s font-bold text-foreground-hover">{dawarat.price_per_month}.00 DA</p>
											</div>
										</div>
									</div>
								)}
							</div>

							<form onSubmit={handleSubmit} noValidate className="lg:w-1/2 lg:sticky w-full bottom-0 h-fit">
								<h4 className="font-bold mb-4">Reserve Place Now</h4>
								<FormErrorBanner message={bannerError} className="mb-4" />
								<div className="w-full flex flex-wrap gap-4 justify-center">
									<div className="w-full">
										<label className="block capitalize text-infoGray-600 font-bold">Level</label>
										<SelectOption
											value={level_id}
											onChange={(option) => {
												setLevelId(option?.id || "");
												clearFieldError("level_id");
											}}
											data={levels}
											page={levelPage}
											setPage={setLevelPage}
											withPagination={true}
											lastPage={levelLastPage}
											setSearch={setLevelSearch}
										/>
										<FieldError error={fieldErrors.level_id} />
									</div>

									<div className="flex-1">
										<label className="block uppercase text-foreground font-bold" htmlFor="reserve-lastname">
											Last Name
										</label>
										<input
											id="reserve-lastname"
											type="text"
											className="my-2 p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full transition-all duration-150"
											placeholder="Last Name"
											onChange={(e) => {
												setLastName(e.target.value);
												clearFieldError("lastName");
												clearFieldError("name");
											}}
											value={lastName}
										/>
										<FieldError error={fieldErrors.lastName || fieldErrors.lastname} />
									</div>

									<div className="flex-1">
										<label className="block uppercase text-foreground font-bold" htmlFor="reserve-firstname">
											First Name
										</label>
										<input
											id="reserve-firstname"
											type="text"
											className="my-2 p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full transition-all duration-150"
											placeholder="First Name"
											onChange={(e) => {
												setFirstName(e.target.value);
												clearFieldError("firstName");
												clearFieldError("name");
											}}
											value={firstName}
										/>
										<FieldError error={fieldErrors.firstName || fieldErrors.firstname || fieldErrors.name} />
									</div>

									<div className="w-full">
										<label className="block uppercase text-foreground font-bold" htmlFor="reserve-phone">
											Phone Number
										</label>
										<input
											id="reserve-phone"
											type="tel"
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

									<div className="flex-1">
										<label className="block uppercase text-foreground font-bold" htmlFor="reserve-email">
											Email
										</label>
										<input
											id="reserve-email"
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

									<div className="flex-1">
										<label className="block uppercase text-foreground font-bold" htmlFor="reserve-gender">
											Gender
										</label>
										<select
											id="reserve-gender"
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
											loading={isPending}
											disabled={loadingDawarat || !dawarat?.id}
											loadingText="Reserving..."
											className="w-full py-2.5 font-bold uppercase"
										>
											Order Ticket Now
										</ActionButton>
									</div>
								</div>
							</form>
						</div>
					</div>
				</SafeBoundary>
			</div>
			<FooterSmallDark />
		</div>
	);
}
