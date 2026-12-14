import { useEffect, useState } from "react";
import { z } from "zod";
import { SelectOption } from "@/Components/Dropdowns/SelectOption";
import { useTeacherMutation } from "@/hooks/useTeachers.js";
import { ActionButton, FieldError, FormErrorBanner } from "@/Components/Resilience";
import { IconButton } from "@/Components/UI/Primitives";
import {
	dateSchema,
	emailSchema,
	nonNegativeNumberSchema,
	optionalEmailSchema,
	phoneSchema,
	requiredString,
	validateSchema,
} from "@/utils/validation.js";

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

const EDUCATION_LEVELS = [
	"preschool",
	"primary school",
	"middle school",
	"high school",
	"higher education",
];

const labelCls = "mb-1.5 block text-xs font-medium text-muted";
const inputCls =
	"h-9 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 text-sm text-foreground placeholder:text-placeholder transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";

const subjectLabel = (id) => subjects.find((s) => s.id === id)?.label ?? id;

function normalizePhonesList(user) {
	if (Array.isArray(user?.phone_numbers) && user.phone_numbers.length > 0) {
		const items = user.phone_numbers
			.map((p) => (typeof p === "string" ? p : p?.value ?? ""))
			.filter(Boolean);
		return items.length > 0 ? items : [""];
	}
	if (user?.phone_number) {
		return [String(user.phone_number)];
	}
	return [""];
}

function buildTeacherSchema(action) {
	return z.object({
		firstname: requiredString("First name"),
		lastname: requiredString("Last name"),
		birthdate: dateSchema("Birthdate"),
		birthplace: requiredString("Birthplace"),
		address: requiredString("Address"),
		gender: z.enum(["male", "female"], { message: "Select a valid gender" }),
		phone_numbers:
			action === "add"
				? z.array(phoneSchema).min(1, "At least one valid phone number is required")
				: z.array(phoneSchema),
		email: action === "add" ? emailSchema : optionalEmailSchema,
		percentage: nonNegativeNumberSchema("Percentage").refine(
			(n) => n <= 100,
			"Percentage cannot exceed 100"
		),
	});
}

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
	const [percentage, setPercentage] = useState("0");
	const [clientErrors, setClientErrors] = useState({});
	const [clientBanner, setClientBanner] = useState("");

	const {
		dispatch,
		isPending,
		error: serverError,
		fieldErrors: serverFieldErrors,
	} = useTeacherMutation(action, data, hide);

	const clearFieldError = (field) => {
		if (clientErrors[field]) {
			setClientErrors((prev) => {
				const next = { ...prev };
				delete next[field];
				return next;
			});
		}
		if (clientBanner) setClientBanner("");
	};

	function generateEmail(event) {
		event.preventDefault();
		const formattedName =
			lastName.toLowerCase().replace(/\s/g, "") + firstName.toLowerCase().replace(/\s/g, "");
		const randomNumber = Math.floor(Math.random() * 9000) + 1000;
		setEmail(`${formattedName}${randomNumber}@niro.edu`);
		clearFieldError("email");
	}

	useEffect(() => {
		if (action === "edit" && data?.user) {
			setFirstName(data.user.firstname ?? "");
			setLastName(data.user.lastname ?? "");
			setBirthdate(data.user.birthdate ?? "");
			setBirthplace(data.user.birthplace ?? "");
			setAddress(data.user.address ?? "");
			setGender(data.user.gender || "male");
			setPhoneNumbers(normalizePhonesList(data.user));
			setEmail(data.user.email ?? "");
			setPercentage(data.percentage ?? 0);
			setModuleList(data.modules ? String(data.modules).split("|").filter(Boolean) : []);
			setLevelList(data.levels ? String(data.levels).split("|").filter(Boolean) : []);
		} else {
			setFirstName("");
			setLastName("");
			setBirthdate("");
			setBirthplace("");
			setAddress("");
			setGender("male");
			setPhoneNumbers([""]);
			setEmail("");
			setPercentage("0");
			setModuleList([]);
			setLevelList([]);
		}
		setClientErrors({});
		setClientBanner("");
	}, [action, data]);

	const updatePhoneNumber = (index, value) => {
		setPhoneNumbers((prev) => prev.map((item, itemIndex) => (itemIndex === index ? value : item)));
		clearFieldError("phone_numbers");
	};

	const addPhoneNumber = () => {
		setPhoneNumbers((prev) => [...prev, ""]);
	};

	const removePhoneNumber = (index) => {
		setPhoneNumbers((prev) => (prev.length === 1 ? prev : prev.filter((_, itemIndex) => itemIndex !== index)));
	};

	const hasClientErrors = Object.keys(clientErrors).length > 0;
	const fieldErrors = hasClientErrors ? clientErrors : serverFieldErrors ?? {};
	const bannerError = clientBanner || (!hasClientErrors ? serverError : "");

	const handleSubmit = async (event) => {
		event.preventDefault();
		const cleanedPhones = phoneNumbers.map((n) => n.trim()).filter(Boolean);
		const validation = validateSchema(buildTeacherSchema(action), {
			firstname: firstName,
			lastname: lastName,
			birthdate,
			birthplace,
			address,
			gender,
			phone_numbers: cleanedPhones,
			email,
			percentage,
		});

		if (!validation.success) {
			setClientErrors(validation.fieldErrors);
			setClientBanner(validation.message);
			return;
		}

		setClientErrors({});
		setClientBanner("");

		await dispatch({
			email: validation.data.email,
			firstname: validation.data.firstname,
			lastname: validation.data.lastname,
			address: validation.data.address,
			birthdate: validation.data.birthdate,
			birthplace: validation.data.birthplace,
			phone_number: cleanedPhones,
			phone_numbers: cleanedPhones,
			gender: validation.data.gender,
			modules: module_list,
			levels: level_list,
			percentage: validation.data.percentage,
		});
	};

	return (
		<form onSubmit={handleSubmit} noValidate className="w-full space-y-4">
			<FormErrorBanner message={bannerError} />

			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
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
							clearFieldError("lastname");
						}}
						value={lastName}
					/>
					<FieldError error={fieldErrors.lastname} />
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
							clearFieldError("firstname");
						}}
						value={firstName}
					/>
					<FieldError error={fieldErrors.firstname} />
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
							clearFieldError("birthdate");
						}}
						value={birthdate}
					/>
					<FieldError error={fieldErrors.birthdate} />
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
							clearFieldError("birthplace");
						}}
						value={birthplace}
					/>
					<FieldError error={fieldErrors.birthplace} />
				</div>

				<div>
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
							clearFieldError("address");
						}}
						value={address}
					/>
					<FieldError error={fieldErrors.address} />
				</div>

				<div>
					<label className={labelCls} htmlFor="teacher-gender">
						Gender
					</label>
					<select
						id="teacher-gender"
						className={inputCls}
						value={gender}
						onChange={(event) => {
							setGender(event.target.value);
							clearFieldError("gender");
						}}
					>
						<option value="male">Male</option>
						<option value="female">Female</option>
					</select>
					<FieldError error={fieldErrors.gender} />
				</div>

				<div>
					<label className={labelCls} htmlFor="teacher-email">
						Email address
					</label>
					<div className="flex items-center gap-2">
						<input
							id="teacher-email"
							type="email"
							className={inputCls}
							placeholder="Email address"
							onChange={(event) => {
								setEmail(event.target.value);
								clearFieldError("email");
							}}
							value={email}
						/>
						<IconButton
							tone="neutral"
							size="lg"
							onClick={generateEmail}
							aria-label="Generate @niro.edu email"
							title="Generate @niro.edu email"
						>
							<i className="fa-solid fa-gear" aria-hidden="true" />
						</IconButton>
					</div>
					<FieldError error={fieldErrors.email} />
				</div>

				<div>
					<label className={labelCls} htmlFor="teacher-percentage">
						Percentage
					</label>
					<input
						id="teacher-percentage"
						type="number"
						min="0"
						max="100"
						onWheel={(event) => event.target.blur()}
						className={inputCls}
						placeholder="Percentage"
						onChange={(event) => {
							setPercentage(event.target.value);
							clearFieldError("percentage");
						}}
						value={percentage}
					/>
					<FieldError error={fieldErrors.percentage} />
				</div>

				<div className="sm:col-span-2">
					<label className={labelCls} htmlFor="teacher-phone-0">
						Phone numbers
					</label>
					<div className="space-y-2">
						{phoneNumbers.map((phoneNumber, index) => (
							<div className="flex items-center gap-2" key={index}>
								<input
									id={index === 0 ? "teacher-phone-0" : undefined}
									type="tel"
									className={inputCls}
									placeholder="Phone number"
									aria-label={`Phone number ${index + 1}`}
									value={phoneNumber}
									onChange={(event) => updatePhoneNumber(index, event.target.value)}
								/>
								<IconButton
									tone="danger"
									size="lg"
									aria-label="Remove phone number"
									title="Remove"
									onClick={() => removePhoneNumber(index)}
									disabled={phoneNumbers.length === 1}
								>
									<i className="fa-solid fa-minus" aria-hidden="true" />
								</IconButton>
							</div>
						))}
						<ActionButton
							type="button"
							variant="secondary"
							size="sm"
							onClick={addPhoneNumber}
						>
							<i className="fa-solid fa-plus" aria-hidden="true" />
							<span>Add phone</span>
						</ActionButton>
					</div>
					<FieldError error={fieldErrors.phone_numbers || fieldErrors["phone_numbers.0"]} />
				</div>

				<div>
					<label className={labelCls} htmlFor="teacher-levels">
						Levels
					</label>
					<select
						id="teacher-levels"
						className={inputCls}
						value=""
						onChange={(event) => {
							const level = event.target.value;
							if (level.trim() !== "") {
								setLevelList((prev) => (prev.includes(level) ? prev : [...prev, level]));
							}
						}}
					>
						<option value="">Select education</option>
						{EDUCATION_LEVELS.map((level) => (
							<option key={level} value={level} className="capitalize">
								{level}
							</option>
						))}
					</select>
					{level_list.length > 0 && (
						<ul className="mt-2 flex flex-wrap gap-2">
							{level_list.map((item) => (
								<li
									key={item}
									className="inline-flex items-center gap-2 rounded-full border border-md-outline-variant bg-md-surface-container px-3 py-1 text-xs font-medium capitalize text-foreground"
								>
									<span>{item}</span>
									<IconButton
										tone="danger"
										size="sm"
										aria-label={`Remove ${item}`}
										title={`Remove ${item}`}
										onClick={() => setLevelList((prev) => prev.filter((level) => level !== item))}
									>
										<i className="fa-solid fa-xmark" aria-hidden="true" />
									</IconButton>
								</li>
							))}
						</ul>
					)}
				</div>

				<div>
					<label className={labelCls}>
						Modules
					</label>
					<SelectOption
						placeholder="Select module..."
						onChange={(option) => {
							setModuleList((prev) => (!prev.includes(option.id) && option.id ? [...prev, option.id] : prev));
						}}
						data={subjects}
					/>
					{module_list.length > 0 && (
						<ul className="mt-2 flex flex-wrap gap-2">
							{module_list.map((item) => (
								<li
									key={item}
									className="inline-flex items-center gap-2 rounded-full border border-md-outline-variant bg-md-surface-container px-3 py-1 text-xs font-medium text-foreground"
								>
									<span>{subjectLabel(item)}</span>
									<IconButton
										tone="danger"
										size="sm"
										aria-label={`Remove ${subjectLabel(item)}`}
										title={`Remove ${subjectLabel(item)}`}
										onClick={() => setModuleList((prev) => prev.filter((mod) => mod !== item))}
									>
										<i className="fa-solid fa-xmark" aria-hidden="true" />
									</IconButton>
								</li>
							))}
						</ul>
					)}
				</div>
			</div>

			<div className="flex justify-end pt-2">
				<ActionButton
					type="submit"
					loading={isPending}
					loadingText="Saving..."
					className="w-full"
				>
					Save
				</ActionButton>
			</div>
		</form>
	);
}
