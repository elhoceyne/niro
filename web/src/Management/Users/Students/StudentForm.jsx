import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { SelectOption } from "@/Components/Dropdowns/SelectOption";
import { ActionButton, FieldError, FormErrorBanner } from "@/Components/Resilience";
import { IconButton } from "@/Components/UI/Primitives";
import { useSchoolOptions } from "@/hooks/useSchoolOptions.js";
import { useStudentMutation } from "@/hooks/useStudents.js";
import { notifySuccess } from "@/utils/feedback.js";
import { translateGender } from "@/utils/i18nDynamic.js";
import {
	dateSchema,
	emailSchema,
	phoneSchema,
	requiredString,
	validateSchema,
} from "@/utils/validation.js";

const normalizePhonesList = (user) => {
	if (Array.isArray(user?.phone_numbers) && user.phone_numbers.length > 0) {
		const items = user.phone_numbers
			.map((p) => (typeof p === "string" ? p : p?.value ?? ""))
			.filter(Boolean);
		return items.length > 0 ? items : [""];
	}
	if (typeof user?.phone_numbers === "string" && user.phone_numbers.trim()) {
		return [user.phone_numbers.trim()];
	}
	if (user?.phone_number) {
		return [String(user.phone_number)];
	}
	return [""];
};

const labelCls = "block text-xs font-medium text-foreground";

const inputCls =
	"mt-1.5 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 py-2.5 text-sm text-foreground placeholder:text-placeholder transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-60";

export function StudentForm({ action, hide, data }) {
	const { t } = useTranslation();
	const [email, setEmail] = useState("");
	const [birthplace, setBirthplace] = useState("");
	const [address, setAddress] = useState("");
	const [birthdate, setBirthdate] = useState("");
	const [firstname, setFirstName] = useState("");
	const [lastname, setLastName] = useState("");
	const [gender, setGender] = useState("male");
	const [phoneNumbers, setPhoneNumbers] = useState([""]);
	const [level_id, setLevelId] = useState("");
	const [localErrors, setLocalErrors] = useState({});
	const [localErrorBanner, setLocalErrorBanner] = useState("");

	const { levels: rawLevels, isLoading: levelsLoading } = useSchoolOptions(["levels"]);

	const levels = useMemo(
		() =>
			(rawLevels ?? []).map((item) => ({
				...item,
				label: [item.education, item.year, item.specialty].filter(Boolean).join(" "),
			})),
		[rawLevels]
	);

	const { dispatch, isPending, error, fieldErrors } = useStudentMutation(
		action,
		data,
		(userId) => {
			notifySuccess(
				action === "add" ? t("studentAddedSuccess") : t("studentUpdatedSuccess")
			);
			hide?.(userId);
		}
	);

	function generateEmail(event) {
		event.preventDefault();
		const formattedName =
			lastname.toLowerCase().replace(/\s/g, "") +
			firstname.toLowerCase().replace(/\s/g, "");
		const randomNumber = Math.floor(Math.random() * 9000) + 1000;
		setEmail(`${formattedName}${randomNumber}@niro.edu`);
		setLocalErrors((prev) => ({ ...prev, email: undefined }));
	}

	const editData = action === "edit" ? data : null;
	useEffect(() => {
		if (action === "edit" && editData) {
			setFirstName(editData.user?.firstname ?? "");
			setLastName(editData.user?.lastname ?? "");
			setBirthplace(editData.user?.birthplace ?? "");
			setAddress(editData.user?.address ?? "");
			setBirthdate(editData.user?.birthdate ?? "");
			setGender(editData.user?.gender || "male");
			setPhoneNumbers(normalizePhonesList(editData.user));
			setEmail(editData.user?.email ?? "");
			setLevelId(editData.level_id ?? "");
		} else if (action === "add") {
			setFirstName("");
			setLastName("");
			setBirthplace("");
			setAddress("");
			setBirthdate("");
			setGender("male");
			setPhoneNumbers([""]);
			setEmail("");
			setLevelId("");
		}
		setLocalErrors({});
		setLocalErrorBanner("");
	}, [action, editData]);

	const updatePhoneNumber = (index, value) => {
		setPhoneNumbers((prev) =>
			prev.map((item, itemIndex) => (itemIndex === index ? value : item))
		);
		if (localErrors.phone_numbers || fieldErrors.phone_numbers) {
			setLocalErrors((prev) => ({ ...prev, phone_numbers: undefined }));
		}
	};

	const addPhoneNumber = () => {
		setPhoneNumbers((prev) => [...prev, ""]);
	};

	const removePhoneNumber = (index) => {
		setPhoneNumbers((prev) =>
			prev.length === 1 ? prev : prev.filter((_, itemIndex) => itemIndex !== index)
		);
	};

	const mergedErrors = { ...localErrors, ...fieldErrors };
	const bannerMessage =
		!Object.keys(mergedErrors).length ? localErrorBanner || error : "";

	const handleSubmit = async (event) => {
		event.preventDefault();
		setLocalErrors({});
		setLocalErrorBanner("");

		const cleanedPhones = phoneNumbers.map((n) => n.trim()).filter(Boolean);

		const schema = z.object({
			firstname: requiredString("First name"),
			lastname: requiredString("Last name"),
			birthplace: requiredString("Birthplace"),
			address: requiredString("Address"),
			birthdate: dateSchema("Birthdate"),
			gender: z.enum(["male", "female"]),
			level_id: requiredString("Level"),
			phone_numbers:
				action === "add"
					? z.array(phoneSchema).min(1, t("atLeastOnePhoneRequired"))
					: z.array(phoneSchema),
			...(action === "add" ? { email: emailSchema } : {}),
		});

		const validation = validateSchema(schema, {
			firstname,
			lastname,
			birthplace,
			address,
			birthdate,
			gender,
			level_id: String(level_id ?? ""),
			phone_numbers: cleanedPhones,
			...(action === "add" ? { email } : {}),
		});

		if (!validation.success) {
			setLocalErrors(validation.fieldErrors);
			setLocalErrorBanner(validation.message);
			return;
		}

		await dispatch({
			email: email.trim(),
			firstname: firstname.trim(),
			lastname: lastname.trim(),
			address: address.trim(),
			birthplace: birthplace.trim(),
			birthdate,
			phone_number: cleanedPhones,
			level_id,
			gender,
		});
	};

	return (
		<form onSubmit={handleSubmit} noValidate className="w-full space-y-5">
			<FormErrorBanner message={bannerMessage} />
			<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
				<div>
					<label className={labelCls} htmlFor="student-lastname">
						{t("lastName")}
					</label>
					<input
						id="student-lastname"
						data-label="student-lastname-input"
						type="text"
						className={inputCls}
						placeholder={t("lastName")}
						onChange={(event) => {
							setLastName(event.target.value);
							if (mergedErrors.lastname) setLocalErrors((prev) => ({ ...prev, lastname: undefined }));
						}}
						value={lastname}
					/>
					<FieldError error={mergedErrors.lastname} />
				</div>

				<div>
					<label className={labelCls} htmlFor="student-firstname">
						{t("firstName")}
					</label>
					<input
						id="student-firstname"
						data-label="student-firstname-input"
						type="text"
						className={inputCls}
						placeholder={t("firstName")}
						onChange={(event) => {
							setFirstName(event.target.value);
							if (mergedErrors.firstname) setLocalErrors((prev) => ({ ...prev, firstname: undefined }));
						}}
						value={firstname}
					/>
					<FieldError error={mergedErrors.firstname} />
				</div>

				<div>
					<label className={labelCls} htmlFor="student-birthplace">
						{t("birthplace")}
					</label>
					<input
						id="student-birthplace"
						data-label="student-birthplace-input"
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

				<div>
					<label className={labelCls} htmlFor="student-address">
						{t("addressLabel")}
					</label>
					<input
						id="student-address"
						data-label="student-address-input"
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
					<label className={labelCls} htmlFor="student-birthdate">
						{t("birthdate")}
					</label>
					<input
						id="student-birthdate"
						data-label="student-birthdate-input"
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
					<label className={labelCls} htmlFor="student-gender">
						{t("colGender")}
					</label>
					<select
						id="student-gender"
						data-label="student-gender-select"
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
					<label className={labelCls} htmlFor="student-email">
						{t("authEmailLabel")}
					</label>
					<div className="mt-1.5 flex items-center gap-2">
						<input
							id="student-email"
							data-label="student-email-input"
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
								dataLabel="student-generate-email-btn"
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

				<div>
					<label className={labelCls}>
						{t("level")}
					</label>
					<div className="mt-1.5">
						<SelectOption
							dataLabel="student-level"
							disabled={levelsLoading}
							placeholder={levelsLoading ? t("loadingLevels") : t("selectLevelPlaceholder")}
							value={level_id}
							onChange={(option) => {
								setLevelId(option?.id ?? "");
								if (mergedErrors.level_id) setLocalErrors((prev) => ({ ...prev, level_id: undefined }));
							}}
							data={levels}
						/>
					</div>
					<FieldError error={mergedErrors.level_id} />
				</div>

				<div className="md:col-span-2">
					<label className={labelCls}>
						{t("phoneNumbersLabel")}
					</label>
					<div className="mt-1.5 space-y-2">
						{phoneNumbers.map((phoneNumber, index) => (
							<div className="flex items-center gap-2" key={index}>
								<input
									type="tel"
									aria-label={t("phoneNumberIndex", { index: index + 1 })}
									data-label={`student-phone-${index + 1}`}
									className="w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 py-2.5 text-sm text-foreground placeholder:text-placeholder transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
									placeholder={t("contactPhoneNumber")}
									value={phoneNumber}
									onChange={(event) => updatePhoneNumber(index, event.target.value)}
								/>
								<IconButton
									tone="danger"
									size="lg"
									dataLabel={`student-remove-phone-${index + 1}`}
									aria-label={t("removePhone")}
									onClick={() => removePhoneNumber(index)}
									disabled={phoneNumbers.length === 1}
									className="h-[42px] w-[42px]"
								>
									<i className="fa-solid fa-minus" aria-hidden="true" />
								</IconButton>
							</div>
						))}
					</div>
					<ActionButton
						type="button"
						variant="secondary"
						size="sm"
						dataLabel="student-add-phone-btn"
						onClick={addPhoneNumber}
						className="mt-2"
					>
						<i className="fa-solid fa-plus" aria-hidden="true" />
						<span>{t("addPhone")}</span>
					</ActionButton>
					<FieldError error={mergedErrors.phone_numbers || mergedErrors["phone_numbers.0"]} />
				</div>
			</div>

			<div className="flex w-full justify-end pt-1">
				<ActionButton
					type="submit"
					dataLabel="student-save"
					loading={isPending}
					className="w-full"
				>
					{t("save")}
				</ActionButton>
			</div>
		</form>
	);
}
