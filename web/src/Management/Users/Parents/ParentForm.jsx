import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { ActionButton, FieldError, FormErrorBanner } from "@/Components/Resilience";
import { IconButton } from "@/Components/UI/Primitives";
import { useParentMutation } from "@/hooks/useParents.js";
import { translateGender } from "@/utils/i18nDynamic.js";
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

const labelCls = "block text-xs font-medium text-foreground";

const inputCls =
	"mt-1.5 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 py-2.5 text-sm text-foreground placeholder:text-placeholder transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-60";

export function ParentForm({ action, data, hide }) {
	const { t } = useTranslation();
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
		<form onSubmit={handleSubmit} noValidate className="w-full space-y-5">
			<FormErrorBanner message={bannerMessage} />
			<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
				<div>
					<label className={labelCls} htmlFor="parent-lastname">
						{t("lastName")}
					</label>
					<input
						id="parent-lastname"
						data-label="parent-lastname-input"
						type="text"
						className={inputCls}
						placeholder={t("lastName")}
						onChange={(event) => {
							setLastName(event.target.value);
							if (mergedErrors.lastname) setLocalErrors((prev) => ({ ...prev, lastname: undefined }));
						}}
						value={lastName}
					/>
					<FieldError error={mergedErrors.lastname} />
				</div>

				<div>
					<label className={labelCls} htmlFor="parent-firstname">
						{t("firstName")}
					</label>
					<input
						id="parent-firstname"
						data-label="parent-firstname-input"
						type="text"
						className={inputCls}
						placeholder={t("firstName")}
						onChange={(event) => {
							setFirstName(event.target.value);
							if (mergedErrors.firstname) setLocalErrors((prev) => ({ ...prev, firstname: undefined }));
						}}
						value={firstName}
					/>
					<FieldError error={mergedErrors.firstname} />
				</div>

				<div>
					<label className={labelCls} htmlFor="parent-birthdate">
						{t("birthdate")}
					</label>
					<input
						id="parent-birthdate"
						data-label="parent-birthdate-input"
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
					<label className={labelCls} htmlFor="parent-birthplace">
						{t("birthplace")}
					</label>
					<input
						id="parent-birthplace"
						data-label="parent-birthplace-input"
						type="text"
						className={inputCls}
						placeholder={t("birthplace")}
						onChange={(event) => {
							setBirthplace(event.target.value);
							if (mergedErrors.birthplace) setLocalErrors((prev) => ({ ...prev, birthplace: undefined }));
						}}
						value={birthplace}
					/>
					<FieldError error={mergedErrors.birthplace} />
				</div>

				<div className="md:col-span-2">
					<label className={labelCls} htmlFor="parent-address">
						{t("addressLabel")}
					</label>
					<input
						id="parent-address"
						data-label="parent-address-input"
						type="text"
						className={inputCls}
						placeholder={t("addressLabel")}
						onChange={(event) => {
							setAddress(event.target.value);
							if (mergedErrors.address) setLocalErrors((prev) => ({ ...prev, address: undefined }));
						}}
						value={address}
					/>
					<FieldError error={mergedErrors.address} />
				</div>

				<div>
					<label className={labelCls} htmlFor="parent-gender">
						{t("colGender")}
					</label>
					<select
						id="parent-gender"
						data-label="parent-gender-select"
						className={inputCls}
						value={gender}
						onChange={(event) => setGender(event.target.value)}
					>
						<option value="male">{translateGender("male")}</option>
						<option value="female">{translateGender("female")}</option>
					</select>
					<FieldError error={mergedErrors.gender} />
				</div>

				<div>
					<label className={labelCls} htmlFor="parent-phone">
						{t("contactPhoneNumber")}
					</label>
					<input
						id="parent-phone"
						data-label="parent-phone-input"
						type="tel"
						className={inputCls}
						placeholder={t("contactPhoneNumber")}
						value={phone_numbers}
						onChange={(event) => {
							setPhoneNumbers(event.target.value);
							if (mergedErrors.phone_numbers) setLocalErrors((prev) => ({ ...prev, phone_numbers: undefined }));
						}}
					/>
					<FieldError error={mergedErrors.phone_numbers} />
				</div>

				<div className="md:col-span-2">
					<label className={labelCls} htmlFor="parent-email">
						{t("authEmailLabel")}
					</label>
					<div className="mt-1.5 flex items-center gap-2">
						<input
							id="parent-email"
							data-label="parent-email-input"
							type="email"
							className="w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 py-2.5 text-sm text-foreground placeholder:text-placeholder transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-60"
							placeholder={t("authEmailLabel")}
							disabled={action === "edit"}
							onChange={(event) => {
								setEmail(event.target.value);
								if (mergedErrors.email) setLocalErrors((prev) => ({ ...prev, email: undefined }));
							}}
							value={email}
						/>
						{action === "add" ? (
							<IconButton
								tone="neutral"
								size="lg"
								dataLabel="parent-generate-email-btn"
								aria-label={t("generateEmail")}
								onClick={generateEmail}
								className="h-[42px] w-[42px]"
							>
								<i className="fa-solid fa-gear" aria-hidden="true" />
							</IconButton>
						) : null}
					</div>
					<FieldError error={mergedErrors.email} />
				</div>
			</div>

			<div className="flex w-full justify-end pt-1">
				<ActionButton
					type="submit"
					dataLabel="parent-form-submit-btn"
					loading={isPending}
					className="w-full"
				>
					{t("save")}
				</ActionButton>
			</div>
		</form>
	);
}
