import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAtomValue, useSetAtom } from "jotai";
import { useTranslation } from "react-i18next";
import QRCode from "react-qr-code";
import {
	ArrowUpRight,
	Camera,
	Eye,
	EyeOff,
	KeyRound,
	Mail,
	Phone,
	RotateCw,
	User,
	UserCog,
} from "lucide-react";
import { z } from "zod";
import { userAtom } from "@/Components/Atoms/AuthAtoms";
import {
	ActionButton,
	FieldError,
	FormErrorBanner,
	InlineSpinner,
	SafeBoundary,
} from "@/Components/Resilience";
import { IconButton, SectionHeader, StatusBadge } from "@/Components/UI/Primitives";
import { useChangePassword, useProfile } from "@/hooks/useProfile.js";
import { useChangePhoto, useUpdateProfile } from "@/hooks/useUsers.js";
import { getFileUrl } from "@/services/files.js";
import { translateGender, translateRole } from "@/utils/i18nDynamic.js";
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

function buildPasswordFormSchema(t) {
	return z
		.object({
			old_password: z
				.string({ error: t("valFieldRequired", { field: t("currentPassword") }) })
				.trim()
				.min(1, t("valFieldRequired", { field: t("currentPassword") })),
			password: passwordSchema,
			password_confirmation: z
				.string({ error: t("authConfirmPasswordRequired") })
				.trim()
				.min(1, t("authConfirmPasswordRequired")),
		})
		.refine((vals) => vals.password === vals.password_confirmation, {
			path: ["password_confirmation"],
			message: "Passwords do not match",
		});
}

const INPUT_BASE =
	"w-full rounded-xl border bg-md-surface-lowest px-3 py-2 text-sm text-foreground placeholder:text-placeholder transition-colors focus:outline-none focus:ring-2";

const inputClass = (hasError) =>
	`${INPUT_BASE} ${
		hasError
			? "border-danger focus:border-danger focus:ring-danger/20"
			: "border-md-outline-variant focus:border-primary focus:ring-primary/20"
	}`;

const LABEL_CLS = "mb-1.5 block text-xs font-medium text-foreground";

function SettingsSkeleton({ label }) {
	return (
		<div
			className="flex w-full animate-pulse flex-col gap-6"
			aria-busy="true"
			aria-label={label}
		>
			<div className="flex flex-col justify-between gap-4 border-b border-md-outline-variant pb-5 sm:flex-row sm:items-end">
				<div className="space-y-2">
					<div className="h-7 w-36 rounded-full bg-skeleton" />
					<div className="h-4 w-72 max-w-full rounded-full bg-skeleton" />
				</div>
				<div className="h-9 w-28 rounded-full bg-skeleton" />
			</div>

			<div className="flex flex-col justify-between gap-4 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5 sm:flex-row sm:items-center">
				<div className="flex items-center gap-4">
					<div className="h-24 w-24 shrink-0 rounded-[24px] bg-skeleton sm:h-28 sm:w-28" />
					<div className="space-y-2.5">
						<div className="h-5 w-44 rounded-full bg-skeleton" />
						<div className="h-3.5 w-52 rounded-full bg-skeleton" />
						<div className="h-5 w-20 rounded-full bg-skeleton" />
					</div>
				</div>
				<div className="h-24 w-24 shrink-0 rounded-[20px] bg-skeleton sm:h-28 sm:w-28" />
			</div>

			<div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
				<div className="overflow-hidden rounded-[24px] border border-md-outline-variant bg-md-surface-lowest lg:col-span-7">
					<div className="border-b border-md-outline-variant bg-md-surface-low/60 px-5 py-4">
						<div className="h-5 w-40 rounded-full bg-skeleton" />
					</div>
					<div className="grid grid-cols-1 gap-4 p-5 md:grid-cols-2">
						{Array.from({ length: 6 }).map((_, idx) => (
							<div key={idx} className="space-y-2">
								<div className="h-3.5 w-24 rounded-full bg-skeleton" />
								<div className="h-9 w-full rounded-xl bg-skeleton" />
							</div>
						))}
					</div>
				</div>

				<div className="overflow-hidden rounded-[24px] border border-md-outline-variant bg-md-surface-lowest lg:col-span-5">
					<div className="border-b border-md-outline-variant bg-md-surface-low/60 px-5 py-4">
						<div className="h-5 w-36 rounded-full bg-skeleton" />
					</div>
					<div className="space-y-4 p-5">
						{Array.from({ length: 3 }).map((_, idx) => (
							<div key={idx} className="space-y-2">
								<div className="h-3.5 w-28 rounded-full bg-skeleton" />
								<div className="h-9 w-full rounded-xl bg-skeleton" />
							</div>
						))}
					</div>
				</div>
			</div>
		</div>
	);
}

function PasswordInput({
	id,
	name,
	label,
	value,
	onChange,
	error,
	autoComplete,
	showLabel,
	hideLabel,
	dataLabel,
}) {
	const [visible, setVisible] = useState(false);

	return (
		<div>
			<label htmlFor={id} className={LABEL_CLS}>
				{label}
			</label>
			<div className="relative">
				<input
					type={visible ? "text" : "password"}
					name={name}
					id={id}
					data-label={dataLabel}
					autoComplete={autoComplete}
					aria-invalid={Boolean(error) || undefined}
					className={`${inputClass(error)} pe-11`}
					placeholder="••••••••"
					value={value}
					onChange={onChange}
				/>
				<IconButton
					tone="neutral"
					size="sm"
					data-label={dataLabel ? `${dataLabel}-toggle` : undefined}
					onClick={() => setVisible((prev) => !prev)}
					aria-label={visible ? hideLabel : showLabel}
					aria-pressed={visible}
					className="absolute end-2 top-1/2 -translate-y-1/2"
				>
					{visible ? (
						<EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
					) : (
						<Eye className="h-3.5 w-3.5" aria-hidden="true" />
					)}
				</IconButton>
			</div>
			<FieldError error={error} />
		</div>
	);
}

export function Settings() {
	const { t } = useTranslation();
	const passwordFormSchema = useMemo(() => buildPasswordFormSchema(t), [t]);
	const authUser = useAtomValue(userAtom);
	const setAuthUser = useSetAtom(userAtom);
	const { user: remoteUser, isLoading, error, reload } = useProfile({ include: "full" });
	const user = remoteUser?.id ? remoteUser : authUser?.id ? authUser : remoteUser;
	const syncUpdatedUser = useCallback(async () => {
		const fresh = await reload();
		if (fresh?.id) {
			setAuthUser((prev) => ({ ...(prev || {}), ...fresh }));
		}
	}, [reload, setAuthUser]);
	const {
		dispatch: updateDispatch,
		isPending: updatingProfile,
		error: profileError,
		fieldErrors: profileHookErrors,
	} = useUpdateProfile(syncUpdatedUser);
	const {
		dispatch: photoDispatch,
		isPending: changingPhoto,
		error: photoError,
	} = useChangePhoto(syncUpdatedUser);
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

	const phoneKey = extractFirstPhone(user?.phone_numbers);
	useEffect(() => {
		if (!user?.id) return;
		setFirstname(user.firstname ?? "");
		setLastname(user.lastname ?? "");
		setAddress(user.address ?? "");
		setBirthdate(user.birthdate ?? "");
		setBirthplace(user.birthplace ?? "");
		setPhoneNumbers(phoneKey);
		setGender(user.gender || "male");
		setAvatarError(false);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [
		user?.id,
		user?.firstname,
		user?.lastname,
		user?.address,
		user?.birthdate,
		user?.birthplace,
		user?.gender,
		phoneKey,
	]);

	if (isLoading && !user?.id) {
		return <SettingsSkeleton label={t("loadingSettings")} />;
	}

	const avatarUrl =
		getFileUrl(user?.profile_picture?.url) ||
		window.localStorage.getItem("profile_picture_url") ||
		"";
	const phoneDisplay = formatPhones(user?.phone_numbers);
	const fullName = [user?.firstname, user?.lastname].filter(Boolean).join(" ") || t("account");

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
		<div className="flex w-full flex-col gap-6">
			<SectionHeader
				title={t("settings")}
				subtitle={t("settingsSubtitle")}
				action={
					<Link
						to="/profile"
						data-label="settings-profile-link"
						className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-md-outline-variant bg-md-surface-lowest px-4 text-xs font-medium leading-none whitespace-nowrap text-foreground transition-[border-radius,background-color] hover:bg-md-surface-high active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
					>
						<span>{t("profile")}</span>
						<ArrowUpRight className="h-3.5 w-3.5 shrink-0 rtl:-scale-x-100" aria-hidden="true" />
					</Link>
				}
			/>

			{error ? (
				<div className="flex flex-col gap-3 rounded-[20px] border border-danger/30 bg-danger/10 p-3.5 sm:flex-row sm:items-center sm:justify-between">
					<FormErrorBanner message={error} className="flex-1 border-0 bg-transparent p-0" />
					<ActionButton
						type="button"
						variant="secondary"
						size="sm"
						data-label="settings-retry-btn"
						onClick={reload}
						className="shrink-0"
					>
						<RotateCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
						<span>{t("commonRetry")}</span>
					</ActionButton>
				</div>
			) : null}

			{photoError ? <FormErrorBanner message={photoError} /> : null}

			<section className="flex w-full flex-col justify-between gap-5 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5 sm:flex-row sm:items-center">
				<div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center">
					<div className="group relative h-24 w-24 shrink-0 overflow-hidden rounded-[24px] border border-md-outline-variant bg-md-surface-low focus-within:border-primary focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary sm:h-28 sm:w-28">
						{avatarUrl && !avatarError ? (
							<img
								className="h-full w-full object-cover"
								src={avatarUrl}
								alt={user?.firstname || t("profilePictureAlt")}
								onError={() => setAvatarError(true)}
							/>
						) : (
							<div className="flex h-full w-full items-center justify-center text-muted">
								<User className="h-9 w-9" aria-hidden="true" />
							</div>
						)}

						<div
							className={`pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-slate-950/55 text-white transition-opacity ${
								changingPhoto
									? "opacity-100"
									: "opacity-0 group-hover:opacity-100 group-focus-within:opacity-100"
							}`}
						>
							{changingPhoto ? (
								<InlineSpinner className="h-5 w-5 text-white" label={t("uploadingPhoto")} />
							) : (
								<span className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-slate-950/75 px-2.5 py-1 text-xs font-medium">
									<Camera className="h-3 w-3 shrink-0" aria-hidden="true" />
									<span>{t("changePhoto")}</span>
								</span>
							)}
						</div>

						{!changingPhoto ? (
							<span
								aria-hidden="true"
								className="pointer-events-none absolute end-1.5 bottom-1.5 z-10 inline-flex h-6 w-6 items-center justify-center rounded-full border border-md-outline-variant bg-md-surface-lowest text-foreground transition-opacity group-hover:opacity-0"
							>
								<Camera className="h-3 w-3" />
							</span>
						) : null}

						<input
							type="file"
							accept="image/*"
							data-label="settings-avatar-input"
							aria-label={t("uploadProfilePicture")}
							onChange={(event) => {
								const file = event.target.files?.[0];
								if (file) photoDispatch(file);
								event.target.value = "";
							}}
							disabled={changingPhoto}
							className="absolute inset-0 z-20 h-full w-full cursor-pointer opacity-0 disabled:cursor-not-allowed"
						/>
					</div>

					<div className="min-w-0 flex-1 space-y-1.5 text-start">
						<div className="flex flex-wrap items-center gap-2">
							<h2 className="font-display truncate text-lg font-semibold capitalize text-foreground">
								{fullName}
							</h2>
							{user?.role ? (
								<StatusBadge tone="primary" className="capitalize">
									{translateRole(user.role)}
								</StatusBadge>
							) : null}
						</div>

						<div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted">
							{user?.email ? (
								<span className="inline-flex min-w-0 items-center gap-1.5">
									<Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
									<span className="break-all">{user.email}</span>
								</span>
							) : null}
							{phoneDisplay ? (
								<span className="font-mono-num inline-flex items-center gap-1.5">
									<Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
									<span>{phoneDisplay}</span>
								</span>
							) : null}
						</div>

						<p className="text-xs text-muted">
							{t("uploadPhotoHint")}
						</p>
					</div>
				</div>

				{user?.id ? (
					<SafeBoundary variant="inline" fallback={null}>
						<div className="flex shrink-0 flex-col items-center gap-1.5 self-start sm:self-center">
							<div
								aria-label={t("accountQrAriaLabel", { id: user.id })}
								className="h-24 w-24 rounded-[20px] border border-md-outline-variant bg-white p-2 sm:h-28 sm:w-28"
							>
								<QRCode value={String(user.id)} style={{ height: "100%", width: "100%" }} />
							</div>
							<span className="font-mono-num text-xs text-muted">{t("idNumber", { id: user.id })}</span>
						</div>
					</SafeBoundary>
				) : null}
			</section>

			<div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
				<section className="overflow-hidden rounded-[24px] border border-md-outline-variant bg-md-surface-lowest lg:col-span-7">
					<div className="flex items-center gap-3 border-b border-md-outline-variant bg-md-surface-low/60 px-5 py-4">
						<span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-md-primary-container text-md-on-primary-container">
							<UserCog className="h-4 w-4" aria-hidden="true" />
						</span>
						<div className="min-w-0">
							<h2 className="font-display text-base font-semibold text-foreground">
								{t("generalInformation")}
							</h2>
							<p className="text-xs text-muted">
								{t("generalInformationSub")}
							</p>
						</div>
					</div>

					<form onSubmit={handleProfileSubmit} noValidate className="space-y-5 p-5">
						<FormErrorBanner message={profileBanner} />

						<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
							<div>
								<label htmlFor="settings-firstname" className={LABEL_CLS}>
									{t("firstName")}
								</label>
								<input
									type="text"
									id="settings-firstname"
									data-label="settings-firstname-input"
									autoComplete="given-name"
									aria-invalid={Boolean(mergedProfileErrors.firstname) || undefined}
									className={inputClass(mergedProfileErrors.firstname)}
									placeholder={t("firstName")}
									value={firstname}
									onChange={(event) => {
										setFirstname(event.target.value);
										clearProfileFieldError("firstname");
									}}
								/>
								<FieldError error={mergedProfileErrors.firstname} />
							</div>

							<div>
								<label htmlFor="settings-lastname" className={LABEL_CLS}>
									{t("lastName")}
								</label>
								<input
									type="text"
									id="settings-lastname"
									data-label="settings-lastname-input"
									autoComplete="family-name"
									aria-invalid={Boolean(mergedProfileErrors.lastname) || undefined}
									className={inputClass(mergedProfileErrors.lastname)}
									placeholder={t("lastName")}
									value={lastname}
									onChange={(event) => {
										setLastname(event.target.value);
										clearProfileFieldError("lastname");
									}}
								/>
								<FieldError error={mergedProfileErrors.lastname} />
							</div>

							<div>
								<label htmlFor="settings-birthdate" className={LABEL_CLS}>
									{t("birthdate")}
								</label>
								<input
									type="date"
									id="settings-birthdate"
									data-label="settings-birthdate-input"
									autoComplete="bday"
									aria-invalid={Boolean(mergedProfileErrors.birthdate) || undefined}
									className={inputClass(mergedProfileErrors.birthdate)}
									value={birthdate}
									onChange={(event) => {
										setBirthdate(event.target.value);
										clearProfileFieldError("birthdate");
									}}
								/>
								<FieldError error={mergedProfileErrors.birthdate} />
							</div>

							<div>
								<label htmlFor="settings-birthplace" className={LABEL_CLS}>
									{t("birthplace")}
								</label>
								<input
									type="text"
									id="settings-birthplace"
									data-label="settings-birthplace-input"
									aria-invalid={Boolean(mergedProfileErrors.birthplace) || undefined}
									className={inputClass(mergedProfileErrors.birthplace)}
									placeholder={t("birthplace")}
									value={birthplace}
									onChange={(event) => {
										setBirthplace(event.target.value);
										clearProfileFieldError("birthplace");
									}}
								/>
								<FieldError error={mergedProfileErrors.birthplace} />
							</div>

							<div className="md:col-span-2">
								<label htmlFor="settings-address" className={LABEL_CLS}>
									{t("addressLabel")}
								</label>
								<input
									type="text"
									id="settings-address"
									data-label="settings-address-input"
									autoComplete="street-address"
									aria-invalid={Boolean(mergedProfileErrors.address) || undefined}
									className={inputClass(mergedProfileErrors.address)}
									placeholder={t("addressLabel")}
									value={address}
									onChange={(event) => {
										setAddress(event.target.value);
										clearProfileFieldError("address");
									}}
								/>
								<FieldError error={mergedProfileErrors.address} />
							</div>

							<div>
								<label htmlFor="settings-gender" className={LABEL_CLS}>
									{t("colGender")}
								</label>
								<select
									id="settings-gender"
									data-label="settings-gender-select"
									aria-invalid={Boolean(mergedProfileErrors.gender) || undefined}
									className={inputClass(mergedProfileErrors.gender)}
									value={gender}
									onChange={(event) => {
										setGender(event.target.value);
										clearProfileFieldError("gender");
									}}
								>
									<option value="male">{translateGender("male")}</option>
									<option value="female">{translateGender("female")}</option>
								</select>
								<FieldError error={mergedProfileErrors.gender} />
							</div>

							<div>
								<label htmlFor="settings-phone" className={LABEL_CLS}>
									{t("contactPhoneNumber")}
								</label>
								<input
									type="tel"
									id="settings-phone"
									data-label="settings-phone-input"
									autoComplete="tel"
									aria-invalid={Boolean(mergedProfileErrors.phone_numbers) || undefined}
									className={inputClass(mergedProfileErrors.phone_numbers)}
									placeholder={t("contactPhoneNumber")}
									value={phone_numbers}
									onChange={(event) => {
										setPhoneNumbers(event.target.value);
										clearProfileFieldError("phone_numbers");
									}}
								/>
								<FieldError error={mergedProfileErrors.phone_numbers} />
							</div>
						</div>

						<div className="flex items-center justify-end border-t border-md-outline-variant pt-4">
							<ActionButton
								type="submit"
								variant="primary"
								data-label="settings-save-profile-btn"
								loading={updatingProfile}
								loadingText={t("saving")}
							>
								{t("saveChanges")}
							</ActionButton>
						</div>
					</form>
				</section>

				<section className="overflow-hidden rounded-[24px] border border-md-outline-variant bg-md-surface-lowest lg:col-span-5">
					<div className="flex items-center gap-3 border-b border-md-outline-variant bg-md-surface-low/60 px-5 py-4">
						<span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-md-primary-container text-md-on-primary-container">
							<KeyRound className="h-4 w-4" aria-hidden="true" />
						</span>
						<div className="min-w-0">
							<h2 className="font-display text-base font-semibold text-foreground">
								{t("passwordInformation")}
							</h2>
							<p className="text-xs text-muted">
								{t("passwordInformationSub")}
							</p>
						</div>
					</div>

					<form onSubmit={handlePasswordSubmit} noValidate className="space-y-4 p-5">
						<FormErrorBanner message={passwordBanner} />

						<PasswordInput
							id="old_password"
							name="old_password"
							dataLabel="settings-old-password-input"
							label={t("currentPassword")}
							autoComplete="current-password"
							value={old_password}
							onChange={(event) => {
								setOldPassword(event.target.value);
								clearPasswordFieldError("old_password");
							}}
							error={mergedPasswordErrors.old_password}
							showLabel={t("authShowPassword")}
							hideLabel={t("authHidePassword")}
						/>

						<PasswordInput
							id="password"
							name="password"
							dataLabel="settings-new-password-input"
							label={t("newPassword")}
							autoComplete="new-password"
							value={password}
							onChange={(event) => {
								setPassword(event.target.value);
								clearPasswordFieldError("password");
							}}
							error={mergedPasswordErrors.password}
							showLabel={t("authShowPassword")}
							hideLabel={t("authHidePassword")}
						/>

						<PasswordInput
							id="password_confirmation"
							name="password_confirmation"
							dataLabel="settings-confirm-password-input"
							label={t("authConfirmPassword")}
							autoComplete="new-password"
							value={password_confirmation}
							onChange={(event) => {
								setPasswordConfirmation(event.target.value);
								clearPasswordFieldError("password_confirmation");
							}}
							error={mergedPasswordErrors.password_confirmation}
							showLabel={t("authShowPassword")}
							hideLabel={t("authHidePassword")}
						/>

						<div className="flex items-center justify-end border-t border-md-outline-variant pt-4">
							<ActionButton
								type="submit"
								variant="primary"
								data-label="settings-update-password-btn"
								loading={changingPassword}
								loadingText={t("updating")}
							>
								{t("updatePassword")}
							</ActionButton>
						</div>
					</form>
				</section>
			</div>
		</div>
	);
}
