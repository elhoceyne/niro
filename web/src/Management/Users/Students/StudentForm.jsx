import { useEffect, useMemo, useState } from "react";
import { z } from "zod";
import { SelectOption } from "@/Components/Dropdowns/SelectOption";
import { ActionButton, FieldError, FormErrorBanner } from "@/Components/Resilience";
import { IconButton } from "@/Components/UI/Primitives";
import { useSchoolOptions } from "@/hooks/useSchoolOptions.js";
import { useStudentMutation } from "@/hooks/useStudents.js";
import { notifySuccess } from "@/utils/feedback.js";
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
			notifySuccess(`Student ${action === "add" ? "added" : "updated"} successfully.`);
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

	useEffect(() => {
		if (action === "edit" && data) {
			setFirstName(data.user?.firstname ?? "");
			setLastName(data.user?.lastname ?? "");
			setBirthplace(data.user?.birthplace ?? "");
			setAddress(data.user?.address ?? "");
			setBirthdate(data.user?.birthdate ?? "");
			setGender(data.user?.gender || "male");
			setPhoneNumbers(normalizePhonesList(data.user));
			setEmail(data.user?.email ?? "");
			setLevelId(data.level_id ?? "");
		} else {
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
			birthplace: requiredString("Birthplace"),
			address: requiredString("Address"),
			birthdate: dateSchema("Birthdate"),
			gender: z.enum(["male", "female"]),
			level_id: requiredString("Level"),
			phone_numbers:
				action === "add"
					? z.array(phoneSchema).min(1, "At least one valid phone number is required")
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
						Last name
					</label>
					<input
						id="student-lastname"
						type="text"
						className={inputCls}
						placeholder="Last name"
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
						First name
					</label>
					<input
						id="student-firstname"
						type="text"
						className={inputCls}
						placeholder="First name"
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
						Birthplace
					</label>
					<input
						id="student-birthplace"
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

				<div>
					<label className={labelCls} htmlFor="student-address">
						Address
					</label>
					<input
						id="student-address"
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
					<label className={labelCls} htmlFor="student-birthdate">
						Birthdate
					</label>
					<input
						id="student-birthdate"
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
						Gender
					</label>
					<select
						id="student-gender"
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
					<label className={labelCls} htmlFor="student-email">
						Email address
					</label>
					<div className="mt-1.5 flex items-center gap-2">
						<input
							id="student-email"
							type="email"
							className="w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 py-2.5 text-sm text-foreground placeholder:text-placeholder transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-60"
							placeholder="Email address"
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
						Level
					</label>
					<div className="mt-1.5">
						<SelectOption
							dataLabel="student-level"
							disabled={levelsLoading}
							placeholder={levelsLoading ? "Loading levels..." : "Select level..."}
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
						Phone numbers
					</label>
					<div className="mt-1.5 space-y-2">
						{phoneNumbers.map((phoneNumber, index) => (
							<div className="flex items-center gap-2" key={index}>
								<input
									type="tel"
									aria-label={`Phone number ${index + 1}`}
									data-label={`student-phone-${index + 1}`}
									className="w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 py-2.5 text-sm text-foreground placeholder:text-placeholder transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
									placeholder="Phone number"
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
						onClick={addPhoneNumber}
						className="mt-2"
					>
						<i className="fa-solid fa-plus" aria-hidden="true" />
						<span>Add phone</span>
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
					Save
				</ActionButton>
			</div>
		</form>
	);
}
