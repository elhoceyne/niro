import { useEffect, useMemo, useState } from "react";
import { useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";
import Select from "react-select";
import makeAnimated from "react-select/animated";
import { z } from "zod";
import { ActionButton, FieldError, FormErrorBanner } from "@/Components/Resilience";
import { IconButton, StatusBadge } from "@/Components/UI/Primitives";
import { activeSchoolIdAtom, schoolsAtom } from "@/config/tenantAtoms.js";
import { useUserMutation } from "@/hooks/useUsers.js";
import { translateGender } from "@/utils/i18nDynamic.js";
import {
	dateSchema,
	emailSchema,
	phoneSchema,
	requiredString,
	validateSchema,
} from "@/utils/validation.js";
import { PERMISSION_OPTIONS } from "./permissionOptions.js";

export { PERMISSION_OPTIONS };

const animatedComponents = makeAnimated();

const extractFirstPhone = (raw) => {
	if (Array.isArray(raw)) {
		const first = raw[0];
		return typeof first === "string" ? first : first?.value ?? "";
	}
	return raw ?? "";
};

const extractPermissionNames = (raw) => {
	if (!Array.isArray(raw)) return [];
	return raw.map((item) => (typeof item === "string" ? item : item?.name)).filter(Boolean);
};

const inputCls =
	"my-1.5 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest p-2.5 text-sm text-foreground placeholder:text-placeholder transition-colors duration-150 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";

const selectStyles = {
	control: (base, state) => ({
		...base,
		backgroundColor: "var(--md-surface-lowest)",
		borderColor: state.isFocused ? "var(--primary)" : "var(--md-outline-variant)",
		borderRadius: "0.75rem",
		minHeight: "42px",
		boxShadow: state.isFocused
			? "0 0 0 2px color-mix(in srgb, var(--primary) 20%, transparent)"
			: "none",
		"&:hover": {
			borderColor: state.isFocused ? "var(--primary)" : "var(--md-outline)",
		},
	}),
	menu: (base) => ({
		...base,
		backgroundColor: "var(--md-surface-lowest)",
		border: "1px solid var(--md-outline-variant)",
		borderRadius: "1rem",
		zIndex: 30,
	}),
	option: (base, state) => ({
		...base,
		backgroundColor: state.isSelected
			? "var(--primary)"
			: state.isFocused
				? "var(--md-surface-high)"
				: "transparent",
		color: state.isSelected ? "var(--on-primary)" : "var(--foreground)",
		cursor: "pointer",
	}),
	multiValue: (base) => ({
		...base,
		backgroundColor: "var(--md-secondary-container)",
		border: "1px solid var(--md-outline-variant)",
		borderRadius: "9999px",
	}),
	multiValueLabel: (base) => ({
		...base,
		color: "var(--md-on-secondary-container)",
		fontSize: "0.75rem",
	}),
	multiValueRemove: (base) => ({
		...base,
		color: "var(--md-on-secondary-container)",
		borderRadius: "9999px",
		"&:hover": {
			backgroundColor: "var(--md-surface-highest)",
			color: "var(--foreground)",
		},
	}),
	input: (base) => ({
		...base,
		color: "var(--foreground)",
	}),
	placeholder: (base) => ({
		...base,
		color: "var(--placeholder)",
	}),
};

export function UserForm({ action, data, hide, onSuccess }) {
	const { t } = useTranslation();
	const activeSchoolId = useAtomValue(activeSchoolIdAtom);
	const schools = useAtomValue(schoolsAtom);
	const activeSchool = useMemo(
		() => (schools || []).find((s) => String(s.id) === String(activeSchoolId)) || null,
		[schools, activeSchoolId]
	);
	const [email, setEmail] = useState("");
	const [permissions, setPermissions] = useState([]);
	const [gender, setGender] = useState("male");
	const [phone_numbers, setPhoneNumbers] = useState("");
	const [firstName, setFirstName] = useState("");
	const [lastName, setLastName] = useState("");
	const [birthdate, setBirthdate] = useState("");
	const [birthplace, setBirthplace] = useState("");
	const [address, setAddress] = useState("");
	const [localErrors, setLocalErrors] = useState({});
	const [localErrorBanner, setLocalErrorBanner] = useState("");

	const { dispatch, isPending, error, fieldErrors } = useUserMutation(action, data, () => {
		onSuccess?.();
		hide?.();
	});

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
			setFirstName(data.firstname ?? "");
			setLastName(data.lastname ?? "");
			setBirthdate(data.birthdate ?? "");
			setBirthplace(data.birthplace ?? "");
			setAddress(data.address ?? "");
			setGender(data.gender || "male");
			setPhoneNumbers(extractFirstPhone(data.phone_numbers));
			setEmail(data.email ?? "");
			setPermissions(extractPermissionNames(data.permissions));
		} else {
			setFirstName("");
			setLastName("");
			setBirthdate("");
			setBirthplace("");
			setAddress("");
			setGender("male");
			setPhoneNumbers("");
			setEmail("");
			setPermissions([]);
		}
		setLocalErrors({});
		setLocalErrorBanner("");
	}, [action, data]);

	const mergedErrors = { ...localErrors, ...fieldErrors };
	const bannerMessage =
		!Object.keys(mergedErrors).length ? localErrorBanner || error : "";

	const isSchoolOwner =
		action === "edit" &&
		(Boolean(data?.is_school_owner) || data?.school_role === "owner");
	const isEditableStaffRole =
		action === "add" || ["employee", "sub-admin"].includes(data?.role);
	const showPermissionsField = isEditableStaffRole && !isSchoolOwner;

	const initialPermissions = useMemo(
		() => (action === "edit" && data ? extractPermissionNames(data.permissions) : []),
		[action, data]
	);

	const permissionOptions = useMemo(
		() =>
			PERMISSION_OPTIONS.map((opt) => ({
				value: opt.value,
				label: t(`perm_${opt.value.toLowerCase().replace(/-/g, "_")}`, {
					defaultValue: opt.label,
				}),
			})),
		[t]
	);

	const selectedPermissionOptions = permissions.map(
		(perm) =>
			permissionOptions.find((opt) => opt.value === perm) ?? {
				value: perm,
				label: perm,
			}
	);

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
			gender: z.enum(["male", "female"], {
				errorMap: () => ({ message: t("genderValidationError") }),
			}),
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

		const normalizedCurrent = [...permissions].map((p) => p.trim()).filter(Boolean).sort();
		const normalizedInitial = [...initialPermissions].map((p) => p.trim()).filter(Boolean).sort();
		const permissionsModified =
			normalizedCurrent.length !== normalizedInitial.length ||
			normalizedCurrent.some((perm, idx) => perm !== normalizedInitial[idx]);

		const payload = {
			role: data?.role || "employee",
			email: email.trim(),
			firstname: firstName.trim(),
			lastname: lastName.trim(),
			address: address.trim(),
			birthdate,
			birthplace: birthplace.trim(),
			phone_numbers: String(phone_numbers ?? "").trim(),
			gender,
		};

		if (action === "add" || (showPermissionsField && permissionsModified)) {
			payload.permissions = permissions;
		}

		await dispatch(payload);
	};

	return (
		<div className="w-full">
			<form onSubmit={handleSubmit} noValidate>
				<FormErrorBanner message={bannerMessage} className="mb-4" />
				<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
					{showPermissionsField ? (
						<div className="md:col-span-2">
							<div className="flex flex-wrap items-center justify-between gap-2">
								<label className="block text-xs font-medium text-foreground" htmlFor="user-permissions">
									{t("permissionsLabel")}
								</label>
								{activeSchool ? (
									<StatusBadge tone="primary">
										{t("staffPermissionsScopedSchool", { school: activeSchool.name })}
									</StatusBadge>
								) : null}
							</div>
							<Select
								inputId="user-permissions"
								className="my-1.5 text-sm text-foreground"
								styles={selectStyles}
								closeMenuOnSelect={false}
								isSearchable
								placeholder={t("selectPermissionsPlaceholder")}
								noOptionsMessage={() => t("commonNoResults")}
								components={animatedComponents}
								isMulti
								value={selectedPermissionOptions}
								options={permissionOptions}
								onChange={(selected) =>
									setPermissions((selected ?? []).map((item) => item.value))
								}
							/>
							<FieldError error={mergedErrors.permissions} />
						</div>
					) : null}

					<div>
						<label className="block text-xs font-medium text-foreground" htmlFor="user-lastname">
							{t("lastName")}
						</label>
						<input
							id="user-lastname"
							data-label="user-lastname-input"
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
						<label className="block text-xs font-medium text-foreground" htmlFor="user-firstname">
							{t("firstName")}
						</label>
						<input
							id="user-firstname"
							data-label="user-firstname-input"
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
						<label className="block text-xs font-medium text-foreground" htmlFor="user-birthdate">
							{t("birthdate")}
						</label>
						<input
							id="user-birthdate"
							data-label="user-birthdate-input"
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
						<label className="block text-xs font-medium text-foreground" htmlFor="user-birthplace">
							{t("birthplace")}
						</label>
						<input
							id="user-birthplace"
							data-label="user-birthplace-input"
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
						<label className="block text-xs font-medium text-foreground" htmlFor="user-address">
							{t("addressLabel")}
						</label>
						<input
							id="user-address"
							data-label="user-address-input"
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
						<label className="block text-xs font-medium text-foreground" htmlFor="user-gender">
							{t("colGender")}
						</label>
						<select
							id="user-gender"
							data-label="user-gender-select"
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
						<label className="block text-xs font-medium text-foreground" htmlFor="user-phone">
							{t("contactPhoneNumber")}
						</label>
						<input
							id="user-phone"
							data-label="user-phone-input"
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
						<label className="block text-xs font-medium text-foreground" htmlFor="user-email">
							{t("authEmailLabel")}
						</label>
						<div className="my-1.5 flex items-center gap-2">
							<input
								id="user-email"
								data-label="user-email-input"
								type="email"
								className="w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest p-2.5 text-sm text-foreground placeholder:text-placeholder transition-colors duration-150 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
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
									data-label="user-generate-email-btn"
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

				<div className="mt-5 flex w-full justify-end">
					<ActionButton
						type="submit"
						variant="primary"
						data-label="user-form-submit-btn"
						loading={isPending}
						className="w-full"
					>
						{t("save")}
					</ActionButton>
				</div>
			</form>
		</div>
	);
}
