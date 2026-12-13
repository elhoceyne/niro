import { useEffect, useState } from "react";
import { z } from "zod";
import { SelectOption } from "@/Components/Dropdowns/SelectOption";
import { useTeacherMutation } from "@/hooks/useTeachers.js";
import { ActionButton, FieldError, FormErrorBanner } from "@/Components/Resilience";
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
			setGender(data.user.gender ?? "male");
			const normalizedPhones = data.user.phone_numbers?.length
				? data.user.phone_numbers
						.map((p) => (typeof p === "string" ? p : p?.value ?? ""))
						.filter(Boolean)
				: data.user.phone_number
					? [data.user.phone_number]
					: [];
			setPhoneNumbers(normalizedPhones.length > 0 ? normalizedPhones : [""]);
			setEmail(data.user.email ?? "");
			setPercentage(data.percentage ?? 0);
			setModuleList(data.modules ? data.modules.split("|").filter(Boolean) : []);
			setLevelList(data.levels ? data.levels.split("|").filter(Boolean) : []);
		}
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
		<div className="p-4">
			<form onSubmit={handleSubmit} noValidate>
				<FormErrorBanner message={bannerError} className="mb-3" />

				<div className="flex flex-wrap gap-4">
					<div className="flex-1 min-w-[200px]">
						<label className="block uppercase text-foreground font-bold" htmlFor="teacher-lastname">
							Last Name
						</label>
						<input
							id="teacher-lastname"
							type="text"
							className="my-2 p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
							placeholder="Last Name"
							onChange={(event) => {
								setLastName(event.target.value);
								clearFieldError("lastname");
							}}
							value={lastName}
						/>
						<FieldError error={fieldErrors.lastname} />
					</div>

					<div className="flex-1 min-w-[200px]">
						<label className="block uppercase text-foreground font-bold" htmlFor="teacher-firstname">
							First Name
						</label>
						<input
							id="teacher-firstname"
							type="text"
							className="my-2 p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
							placeholder="First Name"
							onChange={(event) => {
								setFirstName(event.target.value);
								clearFieldError("firstname");
							}}
							value={firstName}
						/>
						<FieldError error={fieldErrors.firstname} />
					</div>

					<div className="flex-1 min-w-[200px]">
						<label className="block uppercase text-foreground font-bold" htmlFor="teacher-birthdate">
							Birthdate
						</label>
						<input
							id="teacher-birthdate"
							type="date"
							className="my-2 p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
							onChange={(event) => {
								setBirthdate(event.target.value);
								clearFieldError("birthdate");
							}}
							value={birthdate}
						/>
						<FieldError error={fieldErrors.birthdate} />
					</div>

					<div className="flex-1 min-w-[200px]">
						<label className="block uppercase text-foreground font-bold" htmlFor="teacher-birthplace">
							Birthplace
						</label>
						<input
							id="teacher-birthplace"
							type="text"
							className="my-2 p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
							placeholder="Birthplace"
							onChange={(event) => {
								setBirthplace(event.target.value);
								clearFieldError("birthplace");
							}}
							value={birthplace}
						/>
						<FieldError error={fieldErrors.birthplace} />
					</div>

					<div className="flex-1 min-w-[200px]">
						<label className="block uppercase text-foreground font-bold" htmlFor="teacher-address">
							Address
						</label>
						<input
							id="teacher-address"
							type="text"
							className="my-2 p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
							placeholder="Address"
							onChange={(event) => {
								setAddress(event.target.value);
								clearFieldError("address");
							}}
							value={address}
						/>
						<FieldError error={fieldErrors.address} />
					</div>

					<div className="w-full">
						<label className="block uppercase text-foreground font-bold" htmlFor="teacher-gender">
							Gender
						</label>
						<select
							id="teacher-gender"
							className="my-2 p-2 placeholder-primaryGray-300 text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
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

					<div className="w-full">
						<label className="block uppercase text-foreground font-bold">Phone Numbers</label>
						{phoneNumbers.map((phoneNumber, index) => (
							<div className="flex my-2 gap-2" key={index}>
								<input
									type="tel"
									className="p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
									placeholder="Phone Number"
									value={phoneNumber}
									onChange={(event) => updatePhoneNumber(index, event.target.value)}
								/>
								<button
									type="button"
									className="bg-canvas rounded-lg shadow px-3"
									onClick={() => removePhoneNumber(index)}
									disabled={phoneNumbers.length === 1}
								>
									<i className="fa-solid fa-minus" />
								</button>
							</div>
						))}
						<button type="button" className="bg-canvas rounded-lg shadow px-3 py-2" onClick={addPhoneNumber}>
							<i className="fa-solid fa-plus mr-2" />
							Add Phone
						</button>
						<FieldError error={fieldErrors.phone_numbers || fieldErrors["phone_numbers.0"]} />
					</div>

					<div className="w-full">
						<label className="block uppercase text-foreground font-bold" htmlFor="teacher-email">
							Email address
						</label>
						<div className="flex my-2 gap-4">
							<input
								id="teacher-email"
								type="email"
								className="p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
								placeholder="Email"
								onChange={(event) => {
									setEmail(event.target.value);
									clearFieldError("email");
								}}
								value={email}
							/>
							<button
								type="button"
								className="bg-canvas rounded-lg shadow p-2 flex items-center justify-center"
								onClick={generateEmail}
								title="Generate @niro.edu email"
							>
								<i className="fa-solid fa-gear" />
							</button>
						</div>
						<FieldError error={fieldErrors.email} />
					</div>

					<div className="w-full">
						<label className="block uppercase text-foreground font-bold" htmlFor="teacher-percentage">
							Percentage
						</label>
						<input
							id="teacher-percentage"
							type="number"
							min="0"
							max="100"
							onWheel={(event) => event.target.blur()}
							className="my-2 p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
							placeholder="Percentage"
							onChange={(event) => {
								setPercentage(event.target.value);
								clearFieldError("percentage");
							}}
							value={percentage}
						/>
						<FieldError error={fieldErrors.percentage} />
					</div>

					<div className="w-full">
						<label className="block uppercase text-foreground font-bold">Levels</label>
						<div className="w-full flex flex-row gap-4 my-2">
							<select
								className="p-2 text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
								onChange={(event) => {
									event.preventDefault();
									const l = event.target.value;
									if (l.trim() !== "") {
										setLevelList((prev) => (prev.includes(l) ? prev : [...prev, l]));
									}
									event.target.value = "";
								}}
							>
								<option value="">Select Education</option>
								<option value="preschool">Preschool</option>
								<option value="primary school">Primary School</option>
								<option value="middle school">Middle School</option>
								<option value="high school">High School</option>
								<option value="higher education">Higher Education</option>
							</select>
						</div>
						<ul className="flex flex-row gap-2 w-full flex-wrap">
							{level_list.map((item, index) => (
								<li key={index} className="p-2 flex flex-row items-center gap-2 bg-canvas shadow rounded-lg">
									{item}
									<button
										type="button"
										onClick={() => setLevelList((prev) => prev.filter((_, i) => i !== index))}
										className="text-center text-foreground bg-surface rounded-full aspect-square w-8"
									>
										<i className="fa-solid fa-close" />
									</button>
								</li>
							))}
						</ul>
					</div>

					<div className="w-full">
						<label className="block uppercase text-foreground font-bold">Module</label>
						<div className="w-full flex flex-row gap-4 my-2">
							<SelectOption
								onChange={(option) => {
									setModuleList((prev) => (!prev.includes(option.id) && option.id ? [...prev, option.id] : prev));
								}}
								data={subjects}
							/>
						</div>
						<ul className="flex flex-row gap-2 w-full flex-wrap">
							{module_list.map((item, index) => (
								<li key={index} className="p-2 flex flex-row items-center gap-2 bg-canvas shadow rounded-lg">
									{item}
									<button
										type="button"
										onClick={() => setModuleList((prev) => prev.filter((_, i) => i !== index))}
										className="text-center text-foreground bg-surface rounded-full aspect-square w-8"
									>
										<i className="fa-solid fa-close" />
									</button>
								</li>
							))}
						</ul>
					</div>
				</div>

				<div className="flex justify-center my-4 w-full">
					<ActionButton
						type="submit"
						loading={isPending}
						loadingText="Saving..."
						className="w-full py-2.5 font-bold uppercase"
					>
						Save
					</ActionButton>
				</div>
			</form>
		</div>
	);
}
