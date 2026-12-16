import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Settings } from "lucide-react";
import { z } from "zod";
import {
	ActionButton,
	FieldError,
	FormErrorBanner,
} from "@/Components/Resilience";
import { IconButton } from "@/Components/UI/Primitives";
import { useClientMutation } from "@/hooks/useClients.js";
import { translateGender } from "@/utils/i18nDynamic.js";
import {
	emailSchema,
	phoneSchema,
	validateSchema,
} from "@/utils/validation.js";

function buildAddClientSchema(t) {
	return z.object({
		lastName: z
			.string({ error: t("valFieldRequired", { field: t("lastName") }) })
			.trim()
			.min(1, t("valFieldRequired", { field: t("lastName") })),
		firstName: z
			.string({ error: t("valFieldRequired", { field: t("contactFirstName") }) })
			.trim()
			.min(1, t("valFieldRequired", { field: t("contactFirstName") })),
		phone_numbers: phoneSchema,
		email: emailSchema,
		gender: z.string().refine((v) => v === "male" || v === "female", t("valSelectGender")),
	});
}

function buildEditClientSchema(t) {
	return z.object({
		name: z
			.string({ error: t("valFieldRequired", { field: t("colName") }) })
			.trim()
			.min(1, t("valFieldRequired", { field: t("colName") })),
		phone_numbers: phoneSchema,
		email: emailSchema,
		gender: z.string().refine((v) => v === "male" || v === "female", t("valSelectGender")),
	});
}

function formatPhoneValue(raw) {
	if (Array.isArray(raw)) {
		return raw
			.map((p) => (typeof p === "string" ? p : p?.value ?? ""))
			.filter(Boolean)[0] ?? "";
	}
	return raw ? String(raw) : "";
}

export function ClientForm({ action, data, hide }) {
	const { t } = useTranslation();
	const addClientSchema = useMemo(() => buildAddClientSchema(t), [t]);
	const editClientSchema = useMemo(() => buildEditClientSchema(t), [t]);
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
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [action, data?.id, data?.email, data?.updated_at]);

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
							{t("colName")}
						</label>
						<input
							id="client-name"
							data-label="client-name"
							type="text"
							className={inputCls}
							placeholder={t("fullName")}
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
								{t("lastName")}
							</label>
							<input
								id="client-last-name"
								data-label="client-last-name"
								type="text"
								className={inputCls}
								placeholder={t("lastName")}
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
								{t("contactFirstName")}
							</label>
							<input
								id="client-first-name"
								data-label="client-first-name"
								type="text"
								className={inputCls}
								placeholder={t("contactFirstName")}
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
						{t("contactPhoneNumber")}
					</label>
					<input
						id="client-phone"
						data-label="client-phone"
						type="tel"
						inputMode="tel"
						className={inputCls}
						placeholder={t("contactPhoneNumber")}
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
						{t("contactEmailAddress")}
					</label>
					<div className="flex items-center gap-2">
						<input
							id="client-email"
							data-label="client-email"
							type="email"
							className={inputCls}
							placeholder={t("colEmail")}
							onChange={(e) => {
								setEmail(e.target.value);
								clearFieldError("email");
							}}
							value={email}
						/>
						<IconButton
							tone="neutral"
							size="lg"
							dataLabel="client-generate-email"
							onClick={generateEmail}
							aria-label={t("generateEmail")}
							title={t("generateEmail")}
						>
							<Settings className="h-4 w-4" aria-hidden="true" />
						</IconButton>
					</div>
					<FieldError error={fieldErrors.email} />
				</div>
				<div className="sm:col-span-2">
					<label htmlFor="client-gender" className={labelCls}>
						{t("colGender")}
					</label>
					<select
						id="client-gender"
						data-label="client-gender"
						className={inputCls}
						onChange={(e) => {
							setGender(e.target.value);
							clearFieldError("gender");
						}}
						value={gender}
					>
						<option value="">{t("selectGender")}</option>
						<option value="male">{translateGender("male")}</option>
						<option value="female">{translateGender("female")}</option>
					</select>
					<FieldError error={fieldErrors.gender} />
				</div>
				<div>
					<label htmlFor="client-wilaya" className={labelCls}>
						{t("wilaya")}
					</label>
					<input
						id="client-wilaya"
						data-label="client-wilaya"
						type="text"
						className={inputCls}
						placeholder={t("wilaya")}
						onChange={(e) => setWilaya(e.target.value)}
						value={wilaya}
					/>
				</div>
				<div>
					<label htmlFor="client-city" className={labelCls}>
						{t("city")}
					</label>
					<input
						id="client-city"
						data-label="client-city"
						type="text"
						className={inputCls}
						placeholder={t("city")}
						onChange={(e) => setCity(e.target.value)}
						value={city}
					/>
				</div>
				<div className="pt-2 sm:col-span-2">
					<ActionButton
						type="submit"
						dataLabel="client-save-btn"
						size="lg"
						loading={isPending}
						loadingText={t("saving")}
						className="w-full"
					>
						{action === "edit" ? t("saveChanges") : t("registerNow")}
					</ActionButton>
				</div>
			</div>
		</form>
	);
}
