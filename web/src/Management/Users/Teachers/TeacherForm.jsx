import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { SelectOption } from "@/Components/Dropdowns/SelectOption";
import { ActionButton, FieldError, FormErrorBanner } from "@/Components/Resilience";
import { IconButton } from "@/Components/UI/Primitives";
import { useSchoolOptions } from "@/hooks/useSchoolOptions.js";
import { useTeacherMutation } from "@/hooks/useTeachers.js";
import { translateGender } from "@/utils/i18nDynamic.js";
import {
	dateSchema,
	emailSchema,
	phoneSchema,
	requiredString,
	validateSchema,
} from "@/utils/validation.js";

const DEFAULT_EDUCATIONS = [
	"preschool",
	"primary school",
	"middle school",
	"high school",
	"higher education",
];

const SUBJECT_IDS = [
	"arabic",
	"french",
	"english",
	"mathematics",
	"islamic_education",
	"civic_education",
	"history",
	"geography",
	"science",
	"physics",
	"chemistry",
	"biology",
	"geology",
	"arts",
	"music",
	"physical_education",
	"technology",
	"computer_science",
	"berber_languages",
	"spanish",
	"italian",
	"german",
	"philosophy",
	"sociology",
	"economics",
	"psychology",
	"electrotechnology",
	"mechanics",
	"public_works",
	"construction",
	"accounting",
	"agriculture",
	"tourism",
	"health",
	"administration",
];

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

const inputCls =
	"mt-1.5 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 py-2 text-sm text-foreground placeholder:text-placeholder transition-colors duration-150 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";

const inlineInputCls =
	"w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 py-2 text-sm text-foreground placeholder:text-placeholder transition-colors duration-150 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";

const labelCls = "block text-xs font-medium text-muted";

export function TeacherForm({ action, data, hide }) {
	const { t } = useTranslation();
	const [email, setEmail] = useState("");
	const [firstName, setFirstName] = useState("");
	const [lastName, setLastName] = useState("");
	const [birthdate, setBirthdate] = useState("");
	const [birthplace, setBirthplace] = useState("");
	const [address, setAddress] = useState("");
	const [gender, setGender] = useState("male");
	const [phoneNumbers, setPhoneNumbers] = useState([""]);
	const [module_list, setModuleList] = useState([]);
	const [level_list, setLevelList] = useState([]);
	const [percentage, setPercentage] = useState("");
	const [localErrors, setLocalErrors] = useState({});
	const [localErrorBanner, setLocalErrorBanner] = useState("");

	const subjects = useMemo(
		() =>
			SUBJECT_IDS.map((id) => ({
				id,
				label: t(`subject_${id}`, { defaultValue: id }),
			})),
		[t]
	);

	const subjectLabel = (id) => t(`subject_${id}`, { defaultValue: id });
	const educationLabel = (ed) =>
		t(`education_${String(ed).replace(/\s+/g, "_")}`, { defaultValue: ed });

	const { levels: schoolLevels } = useSchoolOptions(["levels"]);

	const educationOptions = useMemo(() => {
		const seen = new Set(DEFAULT_EDUCATIONS);
		const extras = [];
		for (const lvl of schoolLevels ?? []) {
			const ed = String(lvl?.education ?? "").trim().toLowerCase();
			if (ed && !seen.has(ed)) {
				seen.add(ed);
				extras.push(ed);
			}
		}
		return [...DEFAULT_EDUCATIONS, ...extras];
	}, [schoolLevels]);

	const { dispatch, isPending, error, fieldErrors } = useTeacherMutation(action, data, hide);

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
			setFirstName(data.user?.firstname ?? "");
			setLastName(data.user?.lastname ?? "");
			setBirthdate(data.user?.birthdate ?? "");
			setBirthplace(data.user?.birthplace ?? "");
			setAddress(data.user?.address ?? "");
			setGender(data.user?.gender || "male");
			setPhoneNumbers(normalizePhonesList(data.user));
			setEmail(data.user?.email ?? "");
			setPercentage(data.percentage ?? "");
			setModuleList(
				data.modules ? String(data.modules).split("|").filter(Boolean) : []
			);
			setLevelList(
				data.levels ? String(data.levels).split("|").filter(Boolean) : []
			);
		} else {
			setFirstName("");
			setLastName("");
			setBirthdate("");
			setBirthplace("");
			setAddress("");
			setGender("male");
			setPhoneNumbers([""]);
			setEmail("");
			setPercentage("");
			setModuleList([]);
			setLevelList([]);
		}
		setLocalErrors({});
		setLocalErrorBanner("");
	}, [action, data]);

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
			birthdate: dateSchema("Birthdate"),
			birthplace: requiredString("Birthplace"),
			address: requiredString("Address"),
			gender: z.enum(["male", "female"]),
			phone_numbers:
				action === "add"
					? z.array(phoneSchema).min(1, t("atLeastOnePhoneRequired"))
					: z.array(phoneSchema),
			percentage: z
				.union([z.literal(""), z.coerce.number()])
				.refine(
					(val) => val === "" || (Number.isFinite(val) && val >= 0 && val <= 100),
					t("percentageRangeError")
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
			phone_numbers: cleanedPhones,
			percentage: percentage === "" || percentage === undefined ? "" : percentage,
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
			phone_number: cleanedPhones,
			gender,
			modules: module_list,
			levels: level_list,
			percentage: percentage === "" ? null : Number(percentage),
		});
	};

	return (
		<div className="w-full">
			<form onSubmit={handleSubmit} noValidate className="space-y-4">
				<FormErrorBanner message={bannerMessage} />
				<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
					<div>
						<label className={labelCls} htmlFor="teacher-lastname">
							{t("lastName")}
						</label>
						<input
							id="teacher-lastname"
							data-label="teacher-lastname-input"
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
						<label className={labelCls} htmlFor="teacher-firstname">
							{t("firstName")}
						</label>
						<input
							id="teacher-firstname"
							data-label="teacher-firstname-input"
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
						<label className={labelCls} htmlFor="teacher-birthdate">
							{t("birthdate")}
						</label>
						<input
							id="teacher-birthdate"
							data-label="teacher-birthdate-input"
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
						<label className={labelCls} htmlFor="teacher-birthplace">
							{t("birthplace")}
						</label>
						<input
							id="teacher-birthplace"
							data-label="teacher-birthplace-input"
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
						<label className={labelCls} htmlFor="teacher-address">
							{t("addressLabel")}
						</label>
						<input
							id="teacher-address"
							data-label="teacher-address-input"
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
						<label className={labelCls} htmlFor="teacher-gender">
							{t("colGender")}
						</label>
						<select
							id="teacher-gender"
							data-label="teacher-gender-select"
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
						<label className={labelCls} htmlFor="teacher-percentage">
							{t("percentageLabel")}
						</label>
						<input
							id="teacher-percentage"
							data-label="teacher-percentage-input"
							type="number"
							min={0}
							max={100}
							onWheel={(event) => event.target.blur()}
							className={inputCls}
							placeholder={t("percentageLabel")}
							onChange={(event) => {
								setPercentage(event.target.value);
								if (mergedErrors.percentage) setLocalErrors((prev) => ({ ...prev, percentage: undefined }));
							}}
							value={percentage}
						/>
						<FieldError error={mergedErrors.percentage} />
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
										className={inlineInputCls}
										placeholder={t("contactPhoneNumber")}
										aria-label={t("phoneNumberIndex", { index: index + 1 })}
										data-label={`teacher-phone-${index + 1}`}
										value={phoneNumber}
										onChange={(event) => updatePhoneNumber(index, event.target.value)}
									/>
									<IconButton
										tone="danger"
										size="lg"
										aria-label={t("removePhone")}
										onClick={() => removePhoneNumber(index)}
										disabled={phoneNumbers.length === 1}
										className="h-[38px] w-[38px]"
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
							onClick={addPhoneNumber}
							className="mt-2"
						>
							<i className="fa-solid fa-plus" aria-hidden="true" />
							<span>{t("addPhone")}</span>
						</ActionButton>
						<FieldError error={mergedErrors.phone_numbers || mergedErrors["phone_numbers.0"]} />
					</div>

					<div className="md:col-span-2">
						<label className={labelCls} htmlFor="teacher-email">
							{t("authEmailLabel")}
						</label>
						<div className="mt-1.5 flex items-center gap-2">
							<input
								id="teacher-email"
								data-label="teacher-email-input"
								type="email"
								className={inlineInputCls}
								placeholder={t("colEmail")}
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
									data-label="teacher-generate-email-btn"
									aria-label={t("generateEmail")}
									onClick={generateEmail}
									className="h-[38px] w-[38px]"
								>
									<i className="fa-solid fa-gear" aria-hidden="true" />
								</IconButton>
							) : null}
						</div>
						<FieldError error={mergedErrors.email} />
					</div>

					<div className="md:col-span-2">
						<label className={labelCls} htmlFor="teacher-levels">
							{t("levelsLabel")}
						</label>
						<select
							id="teacher-levels"
							data-label="teacher-levels-select"
							className={inputCls}
							value=""
							onChange={(event) => {
								const l = event.target.value;
								if (l.trim() !== "") {
									setLevelList((prev) => (prev.includes(l) ? prev : [...prev, l]));
								}
							}}
						>
							<option value="">{t("selectEducation")}</option>
							{educationOptions.map((ed) => (
								<option key={ed} value={ed} className="capitalize">
									{educationLabel(ed)}
								</option>
							))}
						</select>
						{level_list.length > 0 ? (
							<ul className="mt-2.5 flex w-full flex-row flex-wrap gap-2">
								{level_list.map((item, index) => (
									<li
										key={index}
										className="flex flex-row items-center gap-2 rounded-full border border-md-outline-variant bg-md-secondary-container py-1 ps-3 pe-1.5 text-xs font-medium capitalize text-md-on-secondary-container"
									>
										<span>{educationLabel(item)}</span>
										<IconButton
											tone="danger"
											size="sm"
											aria-label={t("removeItem", { item: educationLabel(item) })}
											onClick={() => setLevelList((prev) => prev.filter((_, i) => i !== index))}
										>
											<i className="fa-solid fa-close" aria-hidden="true" />
										</IconButton>
									</li>
								))}
							</ul>
						) : null}
					</div>

					<div className="md:col-span-2">
						<label className={labelCls}>
							{t("modulesLabel")}
						</label>
						<div className="mt-1.5 w-full">
							<SelectOption
								dataLabel="teacher-module"
								placeholder={t("selectModulePlaceholder")}
								onChange={(option) => {
									setModuleList((prev) =>
										!prev.includes(option.id) && option.id ? [...prev, option.id] : prev
									);
								}}
								data={subjects}
							/>
						</div>
						{module_list.length > 0 ? (
							<ul className="mt-2.5 flex w-full flex-row flex-wrap gap-2">
								{module_list.map((item, index) => (
									<li
										key={index}
										className="flex flex-row items-center gap-2 rounded-full border border-md-outline-variant bg-md-secondary-container py-1 ps-3 pe-1.5 text-xs font-medium capitalize text-md-on-secondary-container"
									>
										<span>{subjectLabel(item)}</span>
										<IconButton
											tone="danger"
											size="sm"
											aria-label={t("removeItem", { item: subjectLabel(item) })}
											onClick={() => setModuleList((prev) => prev.filter((_, i) => i !== index))}
										>
											<i className="fa-solid fa-close" aria-hidden="true" />
										</IconButton>
									</li>
								))}
							</ul>
						) : null}
					</div>
				</div>

				<div className="pt-2">
					<ActionButton
						type="submit"
						data-label="teacher-form-submit-btn"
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
