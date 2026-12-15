import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import Select from "react-select";
import makeAnimated from "react-select/animated";
import { z } from "zod";
import { ActionButton, FieldError, FormErrorBanner } from "@/Components/Resilience";
import { IconButton } from "@/Components/UI/Primitives";
import { useUserMutation } from "@/hooks/useUsers.js";
import { translateGender } from "@/utils/i18nDynamic.js";
import {
	dateSchema,
	emailSchema,
	phoneSchema,
	requiredString,
	validateSchema,
} from "@/utils/validation.js";

const animatedComponents = makeAnimated();

const PERMISSION_OPTIONS = [
	{ value: "financials", label: "Financials" },
	{ value: "statistics", label: "Statistics" },
	{ value: "news", label: "News" },
	{ value: "user-management", label: "User Management" },
	{ value: "users", label: "Users" },
	{ value: "delete-users", label: "Delete Users" },
	{ value: "edit-users", label: "Edit Users" },
	{ value: "create-users", label: "Create Users" },
	{ value: "teachers", label: "Teachers" },
	{ value: "delete-teachers", label: "Delete Teachers" },
	{ value: "edit-teachers", label: "Edit Teachers" },
	{ value: "create-teachers", label: "Create Teachers" },
	{ value: "students", label: "Students" },
	{ value: "delete-students", label: "Delete Students" },
	{ value: "edit-students", label: "Edit Students" },
	{ value: "create-students", label: "Create Students" },
	{ value: "parents", label: "Parents" },
	{ value: "delete-parents", label: "Delete Parents" },
	{ value: "edit-parents", label: "Edit Parents" },
	{ value: "create-parents", label: "Create Parents" },
	{ value: "department-management", label: "Department Management" },
	{ value: "groups", label: "Groups" },
	{ value: "delete-groups", label: "Delete Groups" },
	{ value: "edit-groups", label: "Edit Groups" },
	{ value: "create-groups", label: "Create Groups" },
	{ value: "levels", label: "Levels" },
	{ value: "delete-levels", label: "Delete Levels" },
	{ value: "edit-levels", label: "Edit Levels" },
	{ value: "create-levels", label: "Create Levels" },
	{ value: "sessions", label: "Sessions" },
	{ value: "delete-sessions", label: "Delete Sessions" },
	{ value: "edit-sessions", label: "Edit Sessions" },
	{ value: "create-sessions", label: "Create Sessions" },
	{ value: "attendance", label: "Attendance" },
	{ value: "delete-attendance", label: "Delete Attendance" },
	{ value: "edit-attendance", label: "Edit Attendance" },
	{ value: "create-attendance", label: "Create Attendance" },
	{ value: "exams", label: "Exams" },
	{ value: "delete-exams", label: "Delete Exams" },
	{ value: "edit-exams", label: "Edit Exams" },
	{ value: "create-exams", label: "Create Exams" },
	{ value: "library-management", label: "Library Management" },
	{ value: "library", label: "Library" },
	{ value: "clients", label: "Clients" },
	{ value: "delete-clients", label: "Delete Clients" },
	{ value: "edit-clients", label: "Edit Clients" },
	{ value: "create-clients", label: "Create Clients" },
	{ value: "orders", label: "Orders" },
	{ value: "delete-orders", label: "Delete Orders" },
	{ value: "edit-orders", label: "Edit Orders" },
	{ value: "create-orders", label: "Create Orders" },
	{ value: "products", label: "Products" },
	{ value: "delete-products", label: "Delete Products" },
	{ value: "edit-products", label: "Edit Products" },
	{ value: "create-products", label: "Create Products" },
	{ value: "dawarat-management", label: "Dawarat Management" },
	{ value: "dawarat", label: "Dawarat" },
	{ value: "amphis", label: "Amphis" },
	{ value: "delete-amphis", label: "Delete Amphis" },
	{ value: "edit-amphis", label: "Edit Amphis" },
	{ value: "create-amphis", label: "Create Amphis" },
	{ value: "dawarat-groups", label: "Dawarat Groups" },
	{ value: "delete-dawarat-groups", label: "Delete Dawarat Groups" },
	{ value: "edit-dawarat-groups", label: "Edit Dawarat Groups" },
	{ value: "create-dawarat-groups", label: "Create Dawarat Groups" },
	{ value: "dawarat-sessions", label: "Dawarat Sessions" },
	{ value: "delete-dawarat-sessions", label: "Delete Dawarat Sessions" },
	{ value: "edit-dawarat-sessions", label: "Edit Dawarat Sessions" },
	{ value: "create-dawarat-sessions", label: "Create Dawarat Sessions" },
	{ value: "tickets", label: "Tickets" },
	{ value: "delete-tickets", label: "Delete Tickets" },
	{ value: "edit-Tickets", label: "Edit Tickets" },
	{ value: "create-Tickets", label: "Create Tickets" },
	{ value: "dawarat-attendance", label: "Dawarat Attendance" },
	{ value: "delete-dawarat-attendance", label: "Delete Dawarat Attendance" },
	{ value: "edit-dawarat-attendance", label: "Edit Dawarat Attendance" },
	{ value: "create-dawarat-attendance", label: "Create Dawarat Attendance" },
	{ value: "waiting-list", label: "Waiting List" },
	{ value: "delete-waiting-list", label: "Delete Waiting List" },
	{ value: "edit-waiting-list", label: "Edit Waiting List" },
	{ value: "create-waiting-list", label: "Create Waiting List" },
];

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

export function UserForm({ action, data, hide }) {
	const { t } = useTranslation();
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

		await dispatch({
			role: data?.role || "employee",
			permissions,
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
		<div className="w-full">
			<form onSubmit={handleSubmit} noValidate>
				<FormErrorBanner message={bannerMessage} className="mb-4" />
				<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
					<div className="md:col-span-2">
						<label className="block text-xs font-medium text-foreground" htmlFor="user-permissions">
							{t("permissionsLabel")}
						</label>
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

					<div>
						<label className="block text-xs font-medium text-foreground" htmlFor="user-lastname">
							{t("lastName")}
						</label>
						<input
							id="user-lastname"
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
									title={t("generateEmail")}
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
