import { useEffect, useState } from "react";
import { z } from "zod";
import {
	ActionButton,
	FieldError,
	FormErrorBanner,
} from "@/Components/Resilience";
import { useClientMutation } from "@/hooks/useClients.js";
import {
	emailSchema,
	phoneSchema,
	requiredString,
	validateSchema,
} from "@/utils/validation.js";

const addClientSchema = z.object({
	lastName: requiredString("Last name"),
	firstName: requiredString("First name"),
	phone_numbers: phoneSchema,
	email: emailSchema,
	gender: z.string().refine((v) => v === "male" || v === "female", "Please select a gender"),
});

const editClientSchema = z.object({
	name: requiredString("Name"),
	phone_numbers: phoneSchema,
	email: emailSchema,
	gender: z.string().refine((v) => v === "male" || v === "female", "Please select a gender"),
});

export function ClientForm({ action, data, hide }) {
	const [name, setName] = useState("");
	const [firstName, setFirstName] = useState("");
	const [lastName, setLastName] = useState("");
	const [email, setEmail] = useState("");
	const [gender, setGender] = useState("male");
	const [phone_numbers, setPhones] = useState("");
	const [city, setCity] = useState("");
	const [wilaya, setWilaya] = useState("");
	const [clientErrors, setClientErrors] = useState({});
	const [clientBanner, setClientBanner] = useState("");

	const {
		dispatch,
		isPending,
		error: serverError,
		fieldErrors: serverFieldErrors,
	} = useClientMutation(action, data, hide);

	useEffect(() => {
		if (action === "edit" && data) {
			setName(data.name ?? "");
			setGender(data.gender ?? "male");
			setPhones(data.phone_numbers ?? "");
			setEmail(data.email ?? "");
			setWilaya(data.address?.wilaya ?? "");
			setCity(data.address?.city ?? "");
		} else {
			setName("");
			setFirstName("");
			setLastName("");
			setEmail("");
			setGender("male");
			setPhones("");
			setCity("");
			setWilaya("");
		}
		setClientErrors({});
		setClientBanner("");
	}, [action, data]);

	const clearFieldError = (field) => {
		setClientErrors((prev) => {
			if (!prev[field]) return prev;
			const next = { ...prev };
			delete next[field];
			return next;
		});
		if (clientBanner) setClientBanner("");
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

	const handleSave = async (e) => {
		e?.preventDefault();
		const schema = action === "edit" ? editClientSchema : addClientSchema;
		const payloadToValidate =
			action === "edit"
				? { name, phone_numbers, email, gender }
				: { lastName, firstName, phone_numbers, email, gender };

		const validation = validateSchema(schema, payloadToValidate);
		if (!validation.success) {
			setClientErrors(validation.fieldErrors);
			setClientBanner(validation.message);
			return;
		}

		setClientErrors({});
		setClientBanner("");
		await dispatch({
			email: email.trim(),
			name: action === "add" ? `${lastName.trim()} ${firstName.trim()}`.trim() : name.trim(),
			phone_numbers: String(phone_numbers).trim(),
			gender,
			city,
			wilaya,
		});
	};

	const hasClientErrors = Object.keys(clientErrors).length > 0;
	const fieldErrors = hasClientErrors ? clientErrors : serverFieldErrors ?? {};
	const bannerError = clientBanner || (!hasClientErrors ? serverError : "");

	return (
		<form className="w-fit" onSubmit={handleSave} noValidate>
			<div className="w-full flex flex-row flex-wrap gap-4 justify-center">
				<div className="w-full">
					<FormErrorBanner message={bannerError} />
				</div>
				{action === "edit" ? (
					<div className="w-full">
						<label className="block uppercase text-foreground font-bold">Name</label>
						<input
							type="text"
							className="my-2 p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
							placeholder="Full Name"
							onChange={(e) => {
								setName(e.target.value);
								clearFieldError("name");
							}}
							value={name}
						/>
						<FieldError error={fieldErrors.name} />
					</div>
				) : (
					<>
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
					</>
				)}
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
				<div className="flex justify-center w-full my-4">
					<ActionButton
						type="submit"
						loading={isPending}
						loadingText="Saving..."
						className="w-full py-2.5 whitespace-nowrap font-bold uppercase shadow hover:shadow-md"
					>
						Register now
					</ActionButton>
				</div>
			</div>
		</form>
	);
}
