import { useEffect, useState } from "react";
import { Settings } from "lucide-react";
import { z } from "zod";
import {
	ActionButton,
	FieldError,
	FormErrorBanner,
} from "@/Components/Resilience";
import { IconButton } from "@/Components/UI/Primitives";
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

function formatPhoneValue(raw) {
	if (Array.isArray(raw)) {
		return raw
			.map((p) => (typeof p === "string" ? p : p?.value ?? ""))
			.filter(Boolean)[0] ?? "";
	}
	return raw ? String(raw) : "";
}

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
			const fullName =
				[data.firstname, data.lastname].filter(Boolean).join(" ").trim() ||
				data.name ||
				"";
			setName(fullName);
			setGender(data.gender ?? "male");
			setPhones(formatPhoneValue(data.phone_numbers));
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
		const trimmedCity = city.trim();
		const trimmedWilaya = wilaya.trim();
		const nameParts = name.trim().split(/\s+/).filter(Boolean);
		const payloadFirstname =
			action === "add" ? firstName.trim() : nameParts[0] || "";
		const payloadLastname =
			action === "add"
				? lastName.trim()
				: nameParts.slice(1).join(" ") || payloadFirstname;

		await dispatch({
			email: email.trim(),
			firstname: payloadFirstname,
			lastname: payloadLastname,
			role: "client",
			phone_numbers: [String(phone_numbers).trim()],
			gender,
			address: [trimmedCity, trimmedWilaya].filter(Boolean).join(", ") || "N/A",
			birthdate: data?.birthdate || "2000-01-01",
			birthplace: data?.birthplace || trimmedWilaya || trimmedCity || "N/A",
			city: trimmedCity,
			wilaya: trimmedWilaya,
		});
	};

	const hasClientErrors = Object.keys(clientErrors).length > 0;
	const fieldErrors = hasClientErrors ? clientErrors : serverFieldErrors ?? {};
	const bannerError = clientBanner || (!hasClientErrors ? serverError : "");

	const inputCls =
		"h-10 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3.5 text-sm text-foreground placeholder:text-placeholder transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";
	const labelCls = "mb-1.5 block text-xs font-medium text-muted";

	return (
		<form className="w-full" onSubmit={handleSave} noValidate>
			<div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-2">
				<div className="sm:col-span-2">
					<FormErrorBanner message={bannerError} />
				</div>
				{action === "edit" ? (
					<div className="sm:col-span-2">
						<label htmlFor="client-name" className={labelCls}>
							Name
						</label>
						<input
							id="client-name"
							type="text"
							className={inputCls}
							placeholder="Full name"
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
						<div>
							<label htmlFor="client-last-name" className={labelCls}>
								Last name
							</label>
							<input
								id="client-last-name"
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
							<label htmlFor="client-first-name" className={labelCls}>
								First name
							</label>
							<input
								id="client-first-name"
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
					</>
				)}
				<div className="sm:col-span-2">
					<label htmlFor="client-phone" className={labelCls}>
						Phone number
					</label>
					<input
						id="client-phone"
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
					<label htmlFor="client-email" className={labelCls}>
						Email address
					</label>
					<div className="flex items-center gap-2">
						<input
							id="client-email"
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
					<label htmlFor="client-gender" className={labelCls}>
						Gender
					</label>
					<select
						id="client-gender"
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
					<label htmlFor="client-wilaya" className={labelCls}>
						Wilaya
					</label>
					<input
						id="client-wilaya"
						type="text"
						className={inputCls}
						placeholder="Wilaya"
						onChange={(e) => setWilaya(e.target.value)}
						value={wilaya}
					/>
				</div>
				<div>
					<label htmlFor="client-city" className={labelCls}>
						City
					</label>
					<input
						id="client-city"
						type="text"
						className={inputCls}
						placeholder="City"
						onChange={(e) => setCity(e.target.value)}
						value={city}
					/>
				</div>
				<div className="pt-2 sm:col-span-2">
					<ActionButton
						type="submit"
						size="lg"
						loading={isPending}
						loadingText="Saving..."
						className="w-full"
					>
						{action === "edit" ? "Save changes" : "Register now"}
					</ActionButton>
				</div>
			</div>
		</form>
	);
}
