import { useEffect, useState } from "react";
import { z } from "zod";
import { ActionButton, FieldError, FormErrorBanner } from "@/Components/Resilience";
import { useParentMutation } from "@/hooks/useParents.js";
import {
	dateSchema,
	emailSchema,
	phoneSchema,
	requiredString,
	validateSchema,
} from "@/utils/validation.js";

const extractFirstPhone = (raw) => {
	if (Array.isArray(raw)) {
		const first = raw[0];
		return typeof first === "string" ? first : first?.value ?? "";
	}
	return raw ?? "";
};

const inputCls =
	"my-2 w-full rounded-lg border border-border bg-canvas p-2.5 text-sm text-foreground placeholder:text-placeholder shadow-sm transition-all duration-150 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30";

export function ParentForm({ action, data, hide }) {
	const [email, setEmail] = useState("");
	const [firstName, setFirstName] = useState("");
	const [lastName, setLastName] = useState("");
	const [birthdate, setBirthdate] = useState("");
	const [birthplace, setBirthplace] = useState("");
	const [address, setAddress] = useState("");
	const [gender, setGender] = useState("male");
	const [phone_numbers, setPhoneNumbers] = useState("");
	const [localErrors, setLocalErrors] = useState({});
	const [localErrorBanner, setLocalErrorBanner] = useState("");

	const { dispatch, isPending, error, fieldErrors } = useParentMutation(action, data, hide);

	function generateEmail(event) {
		event.preventDefault();
		const formattedName =
			lastName.toLowerCase().replace(/\s/g, "") +
			firstName.toLowerCase().replace(/\s/g, "");
		const randomNumber = Math.floor(Math.random() * 9000) + 1000;
		setEmail(`${formattedName}${randomNumber}@niro.edu`);
		setLocalErrors((prev) => ({ ...prev, email: undefined }));
	}

	useEffect(() => {
		if (action === "edit" && data) {
			setEmail(data.user?.email ?? "");
			setFirstName(data.user?.firstname ?? "");
			setLastName(data.user?.lastname ?? "");
			setBirthdate(data.user?.birthdate ?? "");
			setBirthplace(data.user?.birthplace ?? "");
			setAddress(data.user?.address ?? "");
			setPhoneNumbers(extractFirstPhone(data.user?.phone_numbers));
			setGender(data.user?.gender || "male");
		} else {
			setEmail("");
			setFirstName("");
			setLastName("");
			setBirthdate("");
			setBirthplace("");
			setAddress("");
			setPhoneNumbers("");
			setGender("male");
		}
		setLocalErrors({});
		setLocalErrorBanner("");
	}, [action, data]);

	const mergedErrors = { ...localErrors, ...fieldErrors };
	const bannerMessage =
		!Object.keys(mergedErrors).length ? localErrorBanner || error : "";

	const handleSubmit = async (event) => {
		event.preventDefault();
		setLocalErrors({});
		setLocalErrorBanner("");

		const schema = z.object({
			firstname: requiredString("First name"),
			lastname: requiredString("Last name"),
			birthdate: dateSchema("Birthdate"),
			birthplace: requiredString("Birthplace"),
			address: requiredString("Address"),
			gender: z.enum(["male", "female"]),
			phone_numbers:
				action === "add"
					? phoneSchema
					: z
							.string()
							.trim()
							.refine(
								(val) => val === "" || (val.length >= 8 && val.length <= 20),
								"Enter a valid phone number"
							),
			...(action === "add" ? { email: emailSchema } : {}),
		});

		const validation = validateSchema(schema, {
			firstname: firstName,
			lastname: lastName,
			birthdate,
			birthplace,
			address,
			gender,
			phone_numbers: String(phone_numbers ?? ""),
			...(action === "add" ? { email } : {}),
		});

		if (!validation.success) {
			setLocalErrors(validation.fieldErrors);
			setLocalErrorBanner(validation.message);
			return;
		}

		await dispatch({
			email: email.trim(),
			firstname: firstName.trim(),
			lastname: lastName.trim(),
			address: address.trim(),
			birthdate,
			birthplace: birthplace.trim(),
			phone_numbers: String(phone_numbers ?? "").trim(),
			gender,
		});
	};

	return (
		<form onSubmit={handleSubmit} noValidate className="p-2">
			<FormErrorBanner message={bannerMessage} className="mb-4" />
			<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
				<div>
					<label className="block text-xs font-bold uppercase text-foreground" htmlFor="parent-lastname">
						Last Name
					</label>
					<input
						id="parent-lastname"
						type="text"
						className={inputCls}
						placeholder="Last Name"
						onChange={(event) => {
							setLastName(event.target.value);
							if (mergedErrors.lastname) setLocalErrors((prev) => ({ ...prev, lastname: undefined }));
						}}
						value={lastName}
					/>
					<FieldError error={mergedErrors.lastname} />
				</div>

				<div>
					<label className="block text-xs font-bold uppercase text-foreground" htmlFor="parent-firstname">
						First Name
					</label>
					<input
						id="parent-firstname"
						type="text"
						className={inputCls}
						placeholder="First Name"
						onChange={(event) => {
							setFirstName(event.target.value);
							if (mergedErrors.firstname) setLocalErrors((prev) => ({ ...prev, firstname: undefined }));
						}}
						value={firstName}
					/>
					<FieldError error={mergedErrors.firstname} />
				</div>

				<div>
					<label className="block text-xs font-bold uppercase text-foreground" htmlFor="parent-birthdate">
						Birthdate
					</label>
					<input
						id="parent-birthdate"
						type="date"
						className={inputCls}
						onChange={(event) => {
							setBirthdate(event.target.value);
							if (mergedErrors.birthdate) setLocalErrors((prev) => ({ ...prev, birthdate: undefined }));
						}}
						value={birthdate}
					/>
					<FieldError error={mergedErrors.birthdate} />
				</div>

				<div>
					<label className="block text-xs font-bold uppercase text-foreground" htmlFor="parent-birthplace">
						Birthplace
					</label>
					<input
						id="parent-birthplace"
						type="text"
						className={inputCls}
						placeholder="Birthplace"
						onChange={(event) => {
							setBirthplace(event.target.value);
							if (mergedErrors.birthplace) setLocalErrors((prev) => ({ ...prev, birthplace: undefined }));
						}}
						value={birthplace}
					/>
					<FieldError error={mergedErrors.birthplace} />
				</div>

				<div className="md:col-span-2">
					<label className="block text-xs font-bold uppercase text-foreground" htmlFor="parent-address">
						Address
					</label>
					<input
						id="parent-address"
						type="text"
						className={inputCls}
						placeholder="Address"
						onChange={(event) => {
							setAddress(event.target.value);
							if (mergedErrors.address) setLocalErrors((prev) => ({ ...prev, address: undefined }));
						}}
						value={address}
					/>
					<FieldError error={mergedErrors.address} />
				</div>

				<div>
					<label className="block text-xs font-bold uppercase text-foreground" htmlFor="parent-gender">
						Gender
					</label>
					<select
						id="parent-gender"
						className={inputCls}
						value={gender}
						onChange={(event) => setGender(event.target.value)}
					>
						<option value="male">Male</option>
						<option value="female">Female</option>
					</select>
					<FieldError error={mergedErrors.gender} />
				</div>

				<div>
					<label className="block text-xs font-bold uppercase text-foreground" htmlFor="parent-phone">
						Phone Number
					</label>
					<input
						id="parent-phone"
						type="tel"
						className={inputCls}
						placeholder="Phone Number"
						value={phone_numbers}
						onChange={(event) => {
							setPhoneNumbers(event.target.value);
							if (mergedErrors.phone_numbers) setLocalErrors((prev) => ({ ...prev, phone_numbers: undefined }));
						}}
					/>
					<FieldError error={mergedErrors.phone_numbers} />
				</div>

				<div className="md:col-span-2">
					<label className="block text-xs font-bold uppercase text-foreground" htmlFor="parent-email">
						Email address
					</label>
					<div className="my-2 flex gap-2">
						<input
							id="parent-email"
							type="email"
							className="w-full rounded-lg border border-border bg-canvas p-2.5 text-sm text-foreground placeholder:text-placeholder shadow-sm transition-all duration-150 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30"
							placeholder="Email"
							disabled={action === "edit"}
							onChange={(event) => {
								setEmail(event.target.value);
								if (mergedErrors.email) setLocalErrors((prev) => ({ ...prev, email: undefined }));
							}}
							value={email}
						/>
						{action === "add" ? (
							<button
								type="button"
								title="Generate email"
								className="flex items-center justify-center rounded-lg border border-border bg-surface-elevated px-3 text-foreground transition-colors hover:bg-accent"
								onClick={generateEmail}
							>
								<i className="fa-solid fa-gear" />
							</button>
						) : null}
					</div>
					<FieldError error={mergedErrors.email} />
				</div>
			</div>

			<div className="my-4 flex w-full justify-center">
				<ActionButton
					type="submit"
					loading={isPending}
					className="w-full font-bold uppercase"
				>
					Save
				</ActionButton>
			</div>
		</form>
	);
}
