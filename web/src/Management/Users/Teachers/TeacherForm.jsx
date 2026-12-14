import { useEffect, useMemo, useState } from "react";
import { z } from "zod";
import { SelectOption } from "@/Components/Dropdowns/SelectOption";
import { ActionButton, FieldError, FormErrorBanner } from "@/Components/Resilience";
import { IconButton } from "@/Components/UI/Primitives";
import { useSchoolOptions } from "@/hooks/useSchoolOptions.js";
import { useTeacherMutation } from "@/hooks/useTeachers.js";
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

const subjects = [
	{ id: "arabic", label: "Arabic" },
	{ id: "french", label: "French" },
	{ id: "english", label: "English" },
	{ id: "mathematics", label: "Mathematics" },
	{ id: "islamic_education", label: "Islamic Education" },
	{ id: "civic_education", label: "Civic Education" },
	{ id: "history", label: "History" },
	{ id: "geography", label: "Geography" },
	{ id: "science", label: "Science" },
	{ id: "physics", label: "Physics" },
	{ id: "chemistry", label: "Chemistry" },
	{ id: "biology", label: "Biology" },
	{ id: "geology", label: "Geology" },
	{ id: "arts", label: "Arts" },
	{ id: "music", label: "Music" },
	{ id: "physical_education", label: "Physical Education" },
	{ id: "technology", label: "Technology" },
	{ id: "computer_science", label: "Computer Science" },
	{ id: "berber_languages", label: "Berber Languages" },
	{ id: "spanish", label: "Spanish" },
	{ id: "italian", label: "Italian" },
	{ id: "german", label: "German" },
	{ id: "philosophy", label: "Philosophy" },
	{ id: "sociology", label: "Sociology" },
	{ id: "economics", label: "Economics" },
	{ id: "psychology", label: "Psychology" },
	{ id: "electrotechnology", label: "Electrotechnology" },
	{ id: "mechanics", label: "Mechanics" },
	{ id: "public_works", label: "Public Works" },
	{ id: "construction", label: "Construction" },
	{ id: "accounting", label: "Accounting" },
	{ id: "agriculture", label: "Agriculture" },
	{ id: "tourism", label: "Tourism" },
	{ id: "health", label: "Health" },
	{ id: "administration", label: "Administration" },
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

const subjectLabel = (id) => subjects.find((s) => s.id === id)?.label ?? id;

export function TeacherForm({ action, data, hide }) {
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
					? z.array(phoneSchema).min(1, "At least one valid phone number is required")
					: z.array(phoneSchema),
			percentage: z
				.union([z.literal(""), z.coerce.number()])
				.refine(
					(val) => val === "" || (Number.isFinite(val) && val >= 0 && val <= 100),
					"Percentage must be between 0 and 100"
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
							Last name
						</label>
						<input
							id="teacher-lastname"
							type="text"
							className={inputCls}
							placeholder="Last name"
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
							First name
						</label>
						<input
							id="teacher-firstname"
							type="text"
							className={inputCls}
							placeholder="First name"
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
							Birthdate
						</label>
						<input
							id="teacher-birthdate"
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
							Birthplace
						</label>
						<input
							id="teacher-birthplace"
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
						<label className={labelCls} htmlFor="teacher-address">
							Address
						</label>
						<input
							id="teacher-address"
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
						<label className={labelCls} htmlFor="teacher-gender">
							Gender
						</label>
						<select
							id="teacher-gender"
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
						<label className={labelCls} htmlFor="teacher-percentage">
							Percentage
						</label>
						<input
							id="teacher-percentage"
							type="number"
							min={0}
							max={100}
							onWheel={(event) => event.target.blur()}
							className={inputCls}
							placeholder="Percentage"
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
							Phone numbers
						</label>
						<div className="mt-1.5 space-y-2">
							{phoneNumbers.map((phoneNumber, index) => (
								<div className="flex items-center gap-2" key={index}>
									<input
										type="tel"
										className={inlineInputCls}
										placeholder="Phone number"
										aria-label={`Phone number ${index + 1}`}
										data-label={`teacher-phone-${index + 1}`}
										value={phoneNumber}
										onChange={(event) => updatePhoneNumber(index, event.target.value)}
									/>
									<IconButton
										tone="danger"
										size="lg"
										title="Remove phone"
										aria-label="Remove phone"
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
							<span>Add phone</span>
						</ActionButton>
						<FieldError error={mergedErrors.phone_numbers || mergedErrors["phone_numbers.0"]} />
					</div>

					<div className="md:col-span-2">
						<label className={labelCls} htmlFor="teacher-email">
							Email address
						</label>
						<div className="mt-1.5 flex items-center gap-2">
							<input
								id="teacher-email"
								type="email"
								className={inlineInputCls}
								placeholder="Email"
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
									title="Generate email"
									aria-label="Generate email"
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
							Levels
						</label>
						<select
							id="teacher-levels"
							className={inputCls}
							value=""
							onChange={(event) => {
								const l = event.target.value;
								if (l.trim() !== "") {
									setLevelList((prev) => (prev.includes(l) ? prev : [...prev, l]));
								}
							}}
						>
							<option value="">Select education</option>
							{educationOptions.map((ed) => (
								<option key={ed} value={ed} className="capitalize">
									{ed}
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
										<span>{item}</span>
										<IconButton
											tone="danger"
											size="sm"
											title={`Remove ${item}`}
											aria-label={`Remove ${item}`}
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
							Modules
						</label>
						<div className="mt-1.5 w-full">
							<SelectOption
								dataLabel="teacher-module"
								placeholder="Select module..."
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
											title={`Remove ${item}`}
											aria-label={`Remove ${item}`}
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
						loading={isPending}
						className="w-full"
					>
						Save
					</ActionButton>
				</div>
			</form>
		</div>
	);
}
