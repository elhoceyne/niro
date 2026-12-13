import { useEffect, useState } from "react";
import { useAtomValue } from "jotai";
import QRCode from "react-qr-code";
import { z } from "zod";
import { userAtom } from "@/Components/Atoms/AuthAtoms";
import {
	ActionButton,
	DetailSkeleton,
	FieldError,
	FormErrorBanner,
	InlineSpinner,
	SafeBoundary,
} from "@/Components/Resilience";
import { useChangePassword, useProfile } from "@/hooks/useProfile.js";
import { useChangePhoto, useUpdateProfile } from "@/hooks/useUsers.js";
import { getFileUrl } from "@/services/files.js";
import { dateSchema, passwordSchema, requiredString, validateSchema } from "@/utils/validation.js";

function formatPhones(raw) {
	if (Array.isArray(raw)) {
		return raw
			.map((p) => (typeof p === "string" ? p : p?.value))
			.filter(Boolean)
			.join(", ");
	}
	return raw || "";
}

function extractFirstPhone(raw) {
	if (Array.isArray(raw)) {
		const first = raw[0];
		return typeof first === "string" ? first : first?.value ?? "";
	}
	return raw ?? "";
}

const generalInfoSchema = z.object({
	firstname: requiredString("First name"),
	lastname: requiredString("Last name"),
	address: requiredString("Address"),
	birthdate: dateSchema("Birthdate"),
	birthplace: requiredString("Birthplace"),
	gender: z.enum(["male", "female"]),
	phone_numbers: z
		.string()
		.trim()
		.refine(
			(val) => val === "" || (val.length >= 8 && val.length <= 20),
			"Enter a valid phone number"
		),
});

const passwordFormSchema = z
	.object({
		old_password: requiredString("Current password"),
		password: passwordSchema,
		password_confirmation: requiredString("Password confirmation"),
	})
	.refine((vals) => vals.password === vals.password_confirmation, {
		path: ["password_confirmation"],
		message: "Passwords do not match",
	});

const inputCls =
	"my-1.5 w-full rounded-lg border border-border bg-canvas p-2.5 text-sm text-foreground placeholder:text-placeholder shadow-sm transition-all duration-150 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30";

export function Settings() {
	const authUser = useAtomValue(userAtom);
	const { user: remoteUser, isLoading, error, reload } = useProfile({ include: "full" });
	const user = remoteUser?.id ? remoteUser : authUser?.id ? authUser : remoteUser;
	const {
		dispatch: updateDispatch,
		isPending: updatingProfile,
		error: profileError,
		fieldErrors: profileHookErrors,
	} = useUpdateProfile(reload);
	const { dispatch: photoDispatch, isPending: changingPhoto } = useChangePhoto(reload);
	const {
		dispatch: passwordDispatch,
		isPending: changingPassword,
		error: passwordError,
		fieldErrors: passwordHookErrors,
	} = useChangePassword(() => {
		setOldPassword("");
		setPassword("");
		setPasswordConfirmation("");
		reload();
	});

	const [firstname, setFirstname] = useState("");
	const [lastname, setLastname] = useState("");
	const [address, setAddress] = useState("");
	const [birthdate, setBirthdate] = useState("");
	const [birthplace, setBirthplace] = useState("");
	const [phone_numbers, setPhoneNumbers] = useState("");
	const [gender, setGender] = useState("male");
	const [old_password, setOldPassword] = useState("");
	const [password, setPassword] = useState("");
	const [password_confirmation, setPasswordConfirmation] = useState("");
	const [avatarError, setAvatarError] = useState(false);

	const [localProfileErrors, setLocalProfileErrors] = useState({});
	const [localProfileBanner, setLocalProfileBanner] = useState("");
	const [clearedProfileHookFields, setClearedProfileHookFields] = useState({});
	const [localPasswordErrors, setLocalPasswordErrors] = useState({});
	const [localPasswordBanner, setLocalPasswordBanner] = useState("");
	const [clearedPasswordHookFields, setClearedPasswordHookFields] = useState({});

	const clearProfileFieldError = (field) => {
		if (localProfileErrors[field]) {
			setLocalProfileErrors((prev) => {
				const next = { ...prev };
				delete next[field];
				return next;
			});
		}
		if (profileHookErrors?.[field]) {
			setClearedProfileHookFields((prev) => ({ ...prev, [field]: true }));
		}
		if (localProfileBanner) setLocalProfileBanner("");
	};

	const clearPasswordFieldError = (field) => {
		if (localPasswordErrors[field]) {
			setLocalPasswordErrors((prev) => {
				const next = { ...prev };
				delete next[field];
				return next;
			});
		}
		if (passwordHookErrors?.[field]) {
			setClearedPasswordHookFields((prev) => ({ ...prev, [field]: true }));
		}
		if (localPasswordBanner) setLocalPasswordBanner("");
	};

	useEffect(() => {
		if (!user?.id) return;
		setFirstname(user.firstname ?? "");
		setLastname(user.lastname ?? "");
		setAddress(user.address ?? "");
		setBirthdate(user.birthdate ?? "");
		setBirthplace(user.birthplace ?? "");
		setPhoneNumbers(extractFirstPhone(user.phone_numbers));
		setGender(user.gender || "male");
		setAvatarError(false);
	}, [user]);

	if (isLoading && !user?.id) {
		return <DetailSkeleton />;
	}

	const avatarUrl =
		getFileUrl(user?.profile_picture?.url) ||
		window.localStorage.getItem("profile_picture_url") ||
		"";
	const phoneDisplay = formatPhones(user?.phone_numbers);

	const activeProfileHookErrors = Object.fromEntries(
		Object.entries(profileHookErrors ?? {}).filter(([k]) => !clearedProfileHookFields[k])
	);
	const mergedProfileErrors = { ...activeProfileHookErrors, ...localProfileErrors };
	const profileBanner =
		!Object.keys(mergedProfileErrors).length ? localProfileBanner || profileError : "";

	const activePasswordHookErrors = Object.fromEntries(
		Object.entries(passwordHookErrors ?? {}).filter(([k]) => !clearedPasswordHookFields[k])
	);
	const mergedPasswordErrors = { ...activePasswordHookErrors, ...localPasswordErrors };
	const passwordBanner =
		!Object.keys(mergedPasswordErrors).length ? localPasswordBanner || passwordError : "";

	const handleProfileSubmit = async (event) => {
		event.preventDefault();
		setLocalProfileErrors({});
		setLocalProfileBanner("");
		setClearedProfileHookFields({});

		const validation = validateSchema(generalInfoSchema, {
			firstname,
			lastname,
			address,
			birthdate,
			birthplace,
			gender,
			phone_numbers: String(phone_numbers ?? ""),
		});

		if (!validation.success) {
			setLocalProfileErrors(validation.fieldErrors);
			setLocalProfileBanner(validation.message);
			return;
		}

		await updateDispatch({
			firstname: firstname.trim(),
			lastname: lastname.trim(),
			address: address.trim(),
			birthdate,
			birthplace: birthplace.trim(),
			gender,
			phone_numbers: phone_numbers.trim() ? [phone_numbers.trim()] : [],
		});
	};

	const handlePasswordSubmit = async (event) => {
		event.preventDefault();
		setLocalPasswordErrors({});
		setLocalPasswordBanner("");
		setClearedPasswordHookFields({});

		const validation = validateSchema(passwordFormSchema, {
			old_password,
			password,
			password_confirmation,
		});

		if (!validation.success) {
			setLocalPasswordErrors(validation.fieldErrors);
			setLocalPasswordBanner(validation.message);
			return;
		}

		await passwordDispatch(validation.data);
	};

	return (
		<div className="flex w-full flex-col gap-4">
			{error ? (
				<div className="flex flex-col gap-3 rounded-xl border border-danger/30 bg-danger/5 p-3 sm:flex-row sm:items-center sm:justify-between">
					<FormErrorBanner message={error} className="flex-1 border-0 bg-transparent p-0" />
					<ActionButton type="button" variant="secondary" onClick={reload} className="shrink-0">
						Retry
					</ActionButton>
				</div>
			) : null}

			<div className="flex w-full flex-col-reverse items-center justify-between gap-4 rounded-xl border border-border bg-surface p-4 shadow-sm md:flex-row">
				<div className="flex min-w-0 w-full flex-col gap-4 sm:flex-row md:w-auto">
					<div className="relative aspect-square w-24 shrink-0 overflow-hidden rounded-lg border border-border bg-surface-elevated sm:w-32">
						{avatarUrl && !avatarError ? (
							<img
								className="h-full w-full cursor-pointer object-cover"
								src={avatarUrl}
								alt={user?.firstname || "Profile picture"}
								onError={() => setAvatarError(true)}
							/>
						) : (
							<div className="flex h-full w-full items-center justify-center text-muted">
								<i className="fa-solid fa-user text-3xl" />
							</div>
						)}
						<div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-black/45 opacity-0 transition-opacity hover:opacity-100">
							{changingPhoto ? (
								<InlineSpinner className="h-6 w-6 text-white" />
							) : (
								<i className="fa-solid fa-camera text-white" />
							)}
						</div>
						{changingPhoto ? (
							<div className="absolute inset-0 z-10 flex items-center justify-center bg-black/55">
								<InlineSpinner className="h-6 w-6 text-white" />
							</div>
						) : null}
						<input
							type="file"
							accept="image/*"
							aria-label="Upload profile picture"
							onChange={(event) => {
								const file = event.target.files?.[0];
								if (file) photoDispatch(file);
							}}
							disabled={changingPhoto}
							className="absolute inset-0 z-20 h-full w-full cursor-pointer opacity-0"
						/>
					</div>

					<div className="flex min-w-0 flex-1 flex-col justify-center gap-1 text-foreground">
						<h5 className="font-mono text-lg font-medium capitalize text-foreground">
							{user?.firstname} {user?.lastname}
						</h5>
						<p className="break-all text-sm text-muted">
							{[user?.email, phoneDisplay].filter(Boolean).join(" / ")}
						</p>
						<p className="text-sm capitalize text-foreground">{user?.role}</p>
					</div>
				</div>

				{user?.id ? (
					<SafeBoundary variant="inline" fallback={null}>
						<div className="aspect-square w-32 shrink-0 rounded-lg border border-border bg-white p-1.5">
							<QRCode value={String(user.id)} style={{ height: "100%", width: "100%" }} />
						</div>
					</SafeBoundary>
				) : null}
			</div>

			<div className="flex flex-col rounded-xl border border-border bg-surface p-4 shadow-sm">
				<h4 className="mb-3 font-semibold text-foreground">General information</h4>
				<form onSubmit={handleProfileSubmit} noValidate>
					<FormErrorBanner message={profileBanner} className="mb-4" />
					<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
						<div>
							<label htmlFor="settings-firstname" className="block text-sm font-medium text-foreground">
								First Name
							</label>
							<input
								type="text"
								id="settings-firstname"
								className={inputCls}
								placeholder="First Name"
								value={firstname}
								onChange={(event) => {
									setFirstname(event.target.value);
									clearProfileFieldError("firstname");
								}}
							/>
							<FieldError error={mergedProfileErrors.firstname} />
						</div>

						<div>
							<label htmlFor="settings-lastname" className="block text-sm font-medium text-foreground">
								Last Name
							</label>
							<input
								type="text"
								id="settings-lastname"
								className={inputCls}
								placeholder="Last Name"
								value={lastname}
								onChange={(event) => {
									setLastname(event.target.value);
									clearProfileFieldError("lastname");
								}}
							/>
							<FieldError error={mergedProfileErrors.lastname} />
						</div>

						<div>
							<label htmlFor="settings-birthdate" className="block text-sm font-medium text-foreground">
								Birthdate
							</label>
							<input
								type="date"
								id="settings-birthdate"
								className={inputCls}
								value={birthdate}
								onChange={(event) => {
									setBirthdate(event.target.value);
									clearProfileFieldError("birthdate");
								}}
							/>
							<FieldError error={mergedProfileErrors.birthdate} />
						</div>

						<div>
							<label htmlFor="settings-birthplace" className="block text-sm font-medium text-foreground">
								Birthplace
							</label>
							<input
								type="text"
								id="settings-birthplace"
								className={inputCls}
								placeholder="Birthplace"
								value={birthplace}
								onChange={(event) => {
									setBirthplace(event.target.value);
									clearProfileFieldError("birthplace");
								}}
							/>
							<FieldError error={mergedProfileErrors.birthplace} />
						</div>

						<div className="md:col-span-2">
							<label htmlFor="settings-address" className="block text-sm font-medium text-foreground">
								Address
							</label>
							<input
								type="text"
								id="settings-address"
								className={inputCls}
								placeholder="Address"
								value={address}
								onChange={(event) => {
									setAddress(event.target.value);
									clearProfileFieldError("address");
								}}
							/>
							<FieldError error={mergedProfileErrors.address} />
						</div>

						<div>
							<label htmlFor="settings-gender" className="block text-sm font-medium text-foreground">
								Gender
							</label>
							<select
								id="settings-gender"
								className={inputCls}
								value={gender}
								onChange={(event) => setGender(event.target.value)}
							>
								<option value="male">Male</option>
								<option value="female">Female</option>
							</select>
							<FieldError error={mergedProfileErrors.gender} />
						</div>

						<div>
							<label htmlFor="settings-phone" className="block text-sm font-medium text-foreground">
								Phone Number
							</label>
							<input
								type="tel"
								id="settings-phone"
								className={inputCls}
								placeholder="Phone number"
								value={phone_numbers}
								onChange={(event) => {
									setPhoneNumbers(event.target.value);
									clearProfileFieldError("phone_numbers");
								}}
							/>
							<FieldError error={mergedProfileErrors.phone_numbers} />
						</div>
					</div>

					<div className="mt-4 flex w-full items-center justify-center">
						<ActionButton type="submit" loading={updatingProfile}>
							Submit
						</ActionButton>
					</div>
				</form>
			</div>

			<div className="flex flex-col rounded-xl border border-border bg-surface p-4 shadow-sm">
				<h4 className="mb-3 font-semibold text-foreground">Password information</h4>
				<form onSubmit={handlePasswordSubmit} noValidate>
					<FormErrorBanner message={passwordBanner} className="mb-4" />
					<div className="flex flex-col gap-4">
						<div>
							<label htmlFor="old_password" className="block text-sm font-medium text-foreground">
								Current password
							</label>
							<input
								type="password"
								name="old_password"
								id="old_password"
								className={inputCls}
								placeholder="••••••••"
								value={old_password}
								onChange={(event) => {
									setOldPassword(event.target.value);
									clearPasswordFieldError("old_password");
								}}
							/>
							<FieldError error={mergedPasswordErrors.old_password} />
						</div>

						<div>
							<label htmlFor="password" className="block text-sm font-medium text-foreground">
								New password
							</label>
							<input
								type="password"
								id="password"
								className={inputCls}
								placeholder="••••••••"
								value={password}
								onChange={(event) => {
									setPassword(event.target.value);
									clearPasswordFieldError("password");
								}}
							/>
							<FieldError error={mergedPasswordErrors.password} />
						</div>

						<div>
							<label htmlFor="password_confirmation" className="block text-sm font-medium text-foreground">
								Confirm password
							</label>
							<input
								type="password"
								name="password_confirmation"
								id="password_confirmation"
								className={inputCls}
								placeholder="••••••••"
								value={password_confirmation}
								onChange={(event) => {
									setPasswordConfirmation(event.target.value);
									clearPasswordFieldError("password_confirmation");
								}}
							/>
							<FieldError error={mergedPasswordErrors.password_confirmation} />
						</div>

						<div className="flex w-full items-center justify-center">
							<ActionButton type="submit" loading={changingPassword}>
								Submit
							</ActionButton>
						</div>
					</div>
				</form>
			</div>
		</div>
	);
}
