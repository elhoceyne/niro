import { useEffect, useMemo, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import { useAtomValue } from "jotai";
import QRCode from "react-qr-code";
import moment from "moment";
import { z } from "zod";
import {
	Bar,
	BarChart,
	Brush,
	CartesianGrid,
	Cell,
	Line,
	LineChart,
	ReferenceLine,
	ResponsiveContainer,
	Tooltip,
	XAxis,
	YAxis,
} from "recharts";
import { userAtom } from "@/Components/Atoms/AuthAtoms";
import { FormModal } from "@/Components/Dropdowns/FormModal";
import { ReactToPrint } from "@/Components/ReactToPrint";
import { NiroReceiptShell } from "@/Components/Receipts/NiroReceiptShell";
import { WalletReceipt } from "@/Components/Receipts/WalletReceipt";
import {
	ActionButton,
	DetailSkeleton,
	FieldError,
	FormErrorBanner,
	InlineSpinner,
	SafeBoundary,
} from "@/Components/Resilience";
import { useAsyncAction } from "@/hooks/useAsyncAction.js";
import { useUserDetail } from "@/hooks/useUsers.js";
import { getFileUrl } from "@/services/files.js";
import { changePhoto, updateProfile, updateUser } from "@/services/users.js";
import { notifySuccess } from "@/utils/feedback.js";
import { dateSchema, requiredString } from "@/utils/validation.js";
import { Fees } from "./Fees";
import { Parent } from "./Parent";
import { Student } from "./Student";
import { Teacher } from "./Teacher";
import { UserPrint } from "./UserPrint";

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

function aggregateTransactions(rawTransactions, period, grouping) {
	const now = moment();
	const filtered = (rawTransactions ?? []).filter((tx) => {
		if (!tx?.created_at || period === "all") return true;
		const created = moment(tx.created_at);
		if (period === "1h") return created.isSameOrAfter(now.clone().subtract(1, "hour"));
		if (period === "day") return created.isSame(now, "day");
		if (period === "week") return created.isSame(now, "week");
		if (period === "10days") return created.isSameOrAfter(now.clone().subtract(10, "days").startOf("day"));
		if (period === "month") return created.isSame(now, "month");
		return true;
	});

	const grouped = new Map();
	for (const tx of filtered) {
		const created = moment(tx.created_at);
		let key = tx.created_at;
		if (grouping === "1h") key = created.format("YYYY-MM-DD HH:00:00");
		else if (grouping === "day") key = created.format("YYYY-MM-DD");
		else if (grouping === "week") key = `${created.format("YYYY-MM")}-week:${created.isoWeek()}`;
		else if (grouping === "month") key = created.format("YYYY-MM");

		const prev = grouped.get(key) ?? 0;
		grouped.set(key, prev + Number(tx.amount ?? 0));
	}

	const list = Array.from(grouped, ([date, total]) => ({ date, total }));
	const totals = list.map((t) => Number(t.total)).filter(Number.isFinite);
	const domain =
		totals.length > 0 ? [Math.min(...totals) - 100, Math.max(...totals) + 100] : [];

	return { transactions: list, domain };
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

const inputCls =
	"my-1.5 w-full rounded-lg border border-border bg-canvas p-2.5 text-sm text-foreground placeholder:text-placeholder shadow-sm transition-all duration-150 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/30";

export function User({ userId }) {
	const [option, setOption] = useState("");
	const [info, setInfo] = useState("none");
	const [chart, setChart] = useState("bar");
	const [period, setPeriod] = useState("all");
	const [grouping, setGrouping] = useState("all");
	const [firstname, setFirstname] = useState("");
	const [lastname, setLastname] = useState("");
	const [address, setAddress] = useState("");
	const [birthdate, setBirthdate] = useState("");
	const [birthplace, setBirthplace] = useState("");
	const [phone_numbers, setPhoneNumbers] = useState("");
	const [gender, setGender] = useState("male");
	const [receipt, setReceipt] = useState(null);
	const [avatarError, setAvatarError] = useState(false);

	const { id } = useParams();
	const user_id = id || userId;
	const authUser = useAtomValue(userAtom);

	const { user: remoteUser, isLoading, error, reload } = useUserDetail(user_id);
	const user = remoteUser?.id
		? remoteUser
		: !id && authUser?.id && (!user_id || String(authUser.id) === String(user_id))
			? authUser
			: remoteUser;

	const { transactions, domain } = useMemo(
		() => aggregateTransactions(user?.transactions, period, grouping),
		[user?.transactions, period, grouping]
	);

	useEffect(() => {
		if (!user?.id) return;
		setFirstname(user.firstname ?? "");
		setLastname(user.lastname ?? "");
		setAddress(user.address ?? "");
		setBirthdate(user.birthdate ?? "");
		setBirthplace(user.birthplace ?? "");
		setGender(user.gender || "male");
		setPhoneNumbers(extractFirstPhone(user.phone_numbers));
		setAvatarError(false);
	}, [user]);

	const {
		execute: submitGeneralInfo,
		isPending: profilePending,
		error: profileError,
		fieldErrors: profileFieldErrors,
		setFieldErrors: setProfileFieldErrors,
	} = useAsyncAction(
		(payload) => {
			const cleanPayload = {
				firstname: payload.firstname.trim(),
				lastname: payload.lastname.trim(),
				address: payload.address.trim(),
				birthdate: payload.birthdate,
				birthplace: payload.birthplace.trim(),
				gender: payload.gender,
				phone_numbers: payload.phone_numbers.trim() ? [payload.phone_numbers.trim()] : [],
			};
			return user_id ? updateUser(user_id, cleanPayload) : updateProfile(cleanPayload);
		},
		{
			schema: generalInfoSchema,
			successMessage: "User information updated.",
			onSuccess: () => reload(),
			toastOnError: true,
		}
	);

	const { execute: uploadPhoto, isPending: photoPending } = useAsyncAction(
		(file) => changePhoto(file, user_id),
		{
			successMessage: "Profile picture updated.",
			onSuccess: () => reload(),
			toastOnError: true,
		}
	);

	const componentRef = useRef(null);
	const userRef = useRef(null);

	const clearProfileFieldError = (field) => {
		if (profileFieldErrors?.[field]) {
			setProfileFieldErrors((prev) => {
				const next = { ...prev };
				delete next[field];
				return next;
			});
		}
	};

	const avatarUrl = getFileUrl(user?.profile_picture?.url);
	const phoneDisplay = formatPhones(user?.phone_numbers);
	const studentLevel = [
		user?.student?.level?.year,
		user?.student?.level?.education,
		user?.student?.level?.specialty,
	]
		.filter(Boolean)
		.join(" ");

	if (isLoading && !user?.id) {
		return <DetailSkeleton />;
	}

	return (
		<>
			{info === "fees" ? (
				<FormModal
					hide={() => {
						reload();
						setInfo("none");
					}}
				>
					<Fees
						student={user?.student}
						hide={() => {
							reload();
							setInfo("none");
						}}
					/>
				</FormModal>
			) : null}

			{option !== "" ? (
				<FormModal
					hide={() => {
						reload();
						setOption("");
					}}
				>
					<WalletReceipt
						user={user}
						hide={() => {
							reload();
							setOption("");
						}}
						option={option}
					/>
				</FormModal>
			) : null}

			<div className="hidden">
				{receipt ? (
					<div ref={componentRef} className="w-full p-2">
						<NiroReceiptShell
							title={`${receipt.type || "Payment"} Receipt`}
							timestamp={
								receipt.date
									? moment(receipt.date).format("MMMM Do YYYY, h:mm")
									: undefined
							}
							metadata={[
								{ label: "Student", value: user?.firstname || "—" },
								...(user?.role === "student"
									? [{ label: "Level", value: studentLevel || "—" }]
									: []),
							]}
							total={Number(receipt.total ?? 0)}
							barcodeValue={import.meta.env.VITE_URL || "NIRO"}
							barcodeText={import.meta.env.VITE_URL || undefined}
						>
							{receipt.services?.length ? (
								<div className="divide-y divide-slate-100">
									{receipt.services.map((checkout, i) => (
										<div
											key={checkout?.id ?? i}
											className="flex items-center justify-between gap-4 py-1.5"
										>
											<span className="text-slate-800">{checkout.text}</span>
											<span className="whitespace-nowrap font-semibold text-slate-900">
												{checkout.price}.00 DA
											</span>
										</div>
									))}
								</div>
							) : null}
						</NiroReceiptShell>
					</div>
				) : null}
			</div>

			<div className="flex w-full flex-col gap-4">
				{error ? (
					<div className="flex flex-col gap-3 rounded-xl border border-danger/30 bg-danger/5 p-3 sm:flex-row sm:items-center sm:justify-between">
						<FormErrorBanner message={error} className="flex-1 border-0 bg-transparent p-0" />
						<ActionButton type="button" variant="secondary" onClick={reload} className="shrink-0">
							Retry
						</ActionButton>
					</div>
				) : null}

				<div className="flex flex-col gap-4 md:flex-row">
					<div className="flex min-w-0 w-full flex-col gap-4 md:w-1/2">
						<div className="flex w-full flex-col-reverse justify-between gap-4 rounded-xl border border-border bg-surface p-4 shadow-sm md:flex-row">
							<div className="flex min-w-0 flex-col gap-4 sm:flex-row">
								<div className="relative aspect-square w-24 shrink-0 overflow-hidden rounded-lg border border-border bg-surface-elevated sm:w-32">
									{avatarUrl && !avatarError ? (
										<img
											className="h-full w-full cursor-pointer object-cover"
											src={avatarUrl}
											alt={user?.firstname || "User avatar"}
											onError={() => setAvatarError(true)}
										/>
									) : (
										<div className="flex h-full w-full items-center justify-center text-muted">
											<i className="fa-solid fa-user text-3xl" />
										</div>
									)}
									<div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-black/45 opacity-0 transition-opacity hover:opacity-100">
										{photoPending ? (
											<InlineSpinner className="h-6 w-6 text-white" />
										) : (
											<i className="fa-solid fa-camera text-white" />
										)}
									</div>
									{photoPending ? (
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
											if (file) uploadPhoto(file);
										}}
										disabled={photoPending}
										className="absolute inset-0 z-20 h-full w-full cursor-pointer opacity-0"
									/>
								</div>

								<div className="flex min-w-0 flex-1 flex-col gap-1 text-sm text-foreground">
									<h6 className="flex flex-wrap items-center gap-2 font-mono text-base font-semibold capitalize text-foreground">
										<span>
											{user?.firstname} {user?.lastname}
										</span>
										{!userId && (
											<ReactToPrint
												trigger={() => (
													<button
														type="button"
														aria-label="Print user profile"
														className="rounded-lg border border-border bg-canvas px-2 py-1 text-xs text-foreground shadow-sm transition-colors hover:bg-accent"
													>
														<i className="fa-solid fa-print" />
													</button>
												)}
												onAfterPrint={() => {
													notifySuccess("Printing completed successfully.");
												}}
												content={() => userRef}
											/>
										)}
									</h6>
									<p className="break-words text-muted">
										{[user?.email, phoneDisplay].filter(Boolean).join(" / ")}
									</p>
									<p className="capitalize text-foreground">{user?.role}</p>
									{user?.role === "student" && studentLevel ? (
										<p className="font-medium text-muted">{studentLevel}</p>
									) : null}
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

						<div className="flex h-auto w-full flex-col gap-4 rounded-xl border border-border bg-surface p-4 shadow-sm">
							<div className="flex flex-wrap items-center justify-between gap-3">
								<h6 className="font-semibold text-foreground">User transactions</h6>
								<ActionButton
									type="button"
									variant="secondary"
									onClick={() => setChart((prev) => (prev === "bar" ? "line" : "bar"))}
								>
									{chart === "bar" ? "Change To Line Chart" : "Change To Bar Chart"}
								</ActionButton>
							</div>

							<div className="w-full overflow-x-auto">
								<div className="flex w-fit flex-nowrap rounded-lg border border-border bg-canvas">
									{[
										{ value: "all", label: "all the time" },
										{ value: "1h", label: "past 1 hour" },
										{ value: "day", label: "past day" },
										{ value: "week", label: "the last week" },
										{ value: "10days", label: "past 10 days" },
										{ value: "month", label: "the last month" },
									].map(({ value, label }) => (
										<button
											key={value}
											type="button"
											onClick={() => setPeriod(value)}
											className={`w-fit px-3 py-1.5 text-xs font-medium capitalize first:rounded-s-lg last:rounded-e-lg transition-colors ${
												period === value
													? "bg-primary text-on-primary"
													: "text-foreground hover:bg-surface-elevated"
											}`}
										>
											{label}
										</button>
									))}
								</div>
							</div>

							<div className="w-full overflow-x-auto">
								<div className="flex w-fit flex-nowrap whitespace-nowrap rounded-lg border border-border bg-canvas">
									{[
										{ value: "all", label: "individually" },
										{ value: "1h", label: "by 1 hour" },
										{ value: "day", label: "by day" },
										{ value: "week", label: "by week" },
										{ value: "month", label: "by month" },
									].map(({ value, label }) => (
										<button
											key={value}
											type="button"
											onClick={() => setGrouping(value)}
											className={`w-fit px-3 py-1.5 text-xs font-medium capitalize first:rounded-s-lg last:rounded-e-lg transition-colors ${
												grouping === value
													? "bg-primary text-on-primary"
													: "text-foreground hover:bg-surface-elevated"
											}`}
										>
											{label}
										</button>
									))}
								</div>
							</div>

							<SafeBoundary>
								<div className="aspect-square h-auto w-full md:aspect-4/3">
									{transactions.length === 0 ? (
										<div className="flex h-full min-h-[220px] items-center justify-center rounded-lg border border-dashed border-border bg-canvas/60 p-6 text-center text-xs text-muted">
											No transactions recorded for this period yet.
										</div>
									) : chart === "bar" ? (
										<ResponsiveContainer>
											<BarChart data={transactions} margin={{ top: 20, bottom: 20, right: 0, left: 0 }}>
												<CartesianGrid strokeDasharray="3 3" />
												<XAxis dataKey="date" padding={{ top: 0, bottom: 0, right: 20, left: 20 }} />
												<YAxis domain={domain} />
												<Tooltip />
												<ReferenceLine y={0} stroke="var(--border)" />
												<Brush dataKey="date" height={30} stroke="#3483eb" />
												<Bar dataKey="total">
													{transactions.map((transaction, index) => (
														<Cell
															key={`cell-${index}`}
															fill={transaction.total > 0 ? "#3483eb" : "#f71111"}
														/>
													))}
												</Bar>
											</BarChart>
										</ResponsiveContainer>
									) : (
										<ResponsiveContainer>
											<LineChart data={transactions} margin={{ top: 20, bottom: 20, right: 0, left: 0 }}>
												<CartesianGrid strokeDasharray="3 3" />
												<XAxis dataKey="date" padding={{ top: 0, bottom: 0, right: 20, left: 20 }} />
												<YAxis domain={domain} />
												<Tooltip />
												<ReferenceLine y={0} stroke="var(--border)" />
												<Brush dataKey="date" height={30} stroke="#3483eb" />
												<Line
													type="monotone"
													dataKey="total"
													stroke="#06c416"
													strokeWidth={3}
													activeDot={{ r: 8 }}
												/>
											</LineChart>
										</ResponsiveContainer>
									)}
								</div>
							</SafeBoundary>
						</div>
					</div>

					<div className="flex flex-1 flex-col gap-4">
						<div className="flex w-full flex-row justify-between">
							<div className="flex w-full flex-auto flex-row items-center justify-between gap-4 rounded-xl border border-border bg-surface-elevated p-4 shadow-sm">
								<div>
									<h6 className="text-sm text-muted">Your Balance:</h6>
									<h6 className="font-display text-lg font-bold text-foreground">
										{user?.wallet?.balance ?? 0}.00 DA
									</h6>
								</div>
								{!userId && (
									<div className="flex w-fit flex-col gap-2">
										<ActionButton
											type="button"
											variant="secondary"
											onClick={() => setOption("deposit")}
											className="capitalize"
										>
											deposit
										</ActionButton>
										<ActionButton
											type="button"
											variant="secondary"
											onClick={() => setOption("withdraw")}
											className="capitalize"
										>
											withdraw
										</ActionButton>
									</div>
								)}
							</div>
						</div>

						{user?.role === "student" && !userId ? (
							<div className="flex h-fit flex-row justify-between">
								<div
									className={`flex w-full flex-col justify-between gap-3 rounded-xl border border-border p-4 shadow-sm ${
										user?.student?.fee_inscription?.paid
											? "bg-surface"
											: "bg-surface-elevated"
									}`}
								>
									<div className="flex w-full items-center justify-between">
										<h6 className="font-semibold text-foreground">Fee Inscription</h6>
										{!user?.student?.fee_inscription?.paid ? (
											<button
												type="button"
												title="Pay the inscription fee"
												onClick={() => setInfo("fees")}
												className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-canvas text-foreground shadow-sm transition-colors hover:text-success"
											>
												<i className="fa-solid fa-check" />
											</button>
										) : null}
									</div>
									<h6 className="font-display text-lg font-bold text-foreground">
										{user?.student?.fee_inscription
											? user.student.fee_inscription.total
											: "00"}
										.00 DA
									</h6>
									{user?.student?.fee_inscription?.paid ? (
										<p className="font-display text-sm font-semibold text-success">
											{user?.student?.fee_inscription?.pay_date}
										</p>
									) : (
										<p className="font-display text-sm font-semibold text-muted">
											{user?.student?.fee_inscription?.date || "Not paid"}
										</p>
									)}
								</div>
							</div>
						) : null}

						<div className="flex flex-1 flex-col justify-center rounded-xl border border-border bg-surface p-4 shadow-sm">
							<h4 className="mb-3 font-semibold text-foreground">General information</h4>
							<form
								onSubmit={(event) => {
									event.preventDefault();
									submitGeneralInfo({
										firstname,
										lastname,
										address,
										birthdate,
										birthplace,
										gender,
										phone_numbers,
									});
								}}
								noValidate
							>
								<FormErrorBanner
									message={!Object.keys(profileFieldErrors).length ? profileError : ""}
									className="mb-3"
								/>
								<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
									<div>
										<label htmlFor="user-edit-firstname" className="block text-sm font-medium text-foreground">
											First Name
										</label>
										<input
											type="text"
											id="user-edit-firstname"
											className={inputCls}
											placeholder="First Name"
											value={firstname}
											onChange={(event) => {
												setFirstname(event.target.value);
												clearProfileFieldError("firstname");
											}}
										/>
										<FieldError error={profileFieldErrors.firstname} />
									</div>

									<div>
										<label htmlFor="user-edit-lastname" className="block text-sm font-medium text-foreground">
											Last Name
										</label>
										<input
											type="text"
											id="user-edit-lastname"
											className={inputCls}
											placeholder="Last Name"
											value={lastname}
											onChange={(event) => {
												setLastname(event.target.value);
												clearProfileFieldError("lastname");
											}}
										/>
										<FieldError error={profileFieldErrors.lastname} />
									</div>

									<div>
										<label htmlFor="user-edit-birthdate" className="block text-sm font-medium text-foreground">
											Birthdate
										</label>
										<input
											type="date"
											id="user-edit-birthdate"
											className={inputCls}
											value={birthdate}
											onChange={(event) => {
												setBirthdate(event.target.value);
												clearProfileFieldError("birthdate");
											}}
										/>
										<FieldError error={profileFieldErrors.birthdate} />
									</div>

									<div>
										<label htmlFor="user-edit-birthplace" className="block text-sm font-medium text-foreground">
											Birthplace
										</label>
										<input
											type="text"
											id="user-edit-birthplace"
											className={inputCls}
											placeholder="Birthplace"
											value={birthplace}
											onChange={(event) => {
												setBirthplace(event.target.value);
												clearProfileFieldError("birthplace");
											}}
										/>
										<FieldError error={profileFieldErrors.birthplace} />
									</div>

									<div className="sm:col-span-2">
										<label htmlFor="user-edit-address" className="block text-sm font-medium text-foreground">
											Address
										</label>
										<input
											type="text"
											id="user-edit-address"
											className={inputCls}
											placeholder="Address"
											value={address}
											onChange={(event) => {
												setAddress(event.target.value);
												clearProfileFieldError("address");
											}}
										/>
										<FieldError error={profileFieldErrors.address} />
									</div>

									<div>
										<label htmlFor="user-edit-gender" className="block text-sm font-medium text-foreground">
											Gender
										</label>
										<select
											id="user-edit-gender"
											className={inputCls}
											value={gender}
											onChange={(event) => setGender(event.target.value)}
										>
											<option value="male">Male</option>
											<option value="female">Female</option>
										</select>
										<FieldError error={profileFieldErrors.gender} />
									</div>

									<div>
										<label htmlFor="user-edit-phone" className="block text-sm font-medium text-foreground">
											Phone Number
										</label>
										<input
											type="tel"
											id="user-edit-phone"
											className={inputCls}
											placeholder="Phone number"
											value={phone_numbers}
											onChange={(event) => {
												setPhoneNumbers(event.target.value);
												clearProfileFieldError("phone_numbers");
											}}
										/>
										<FieldError error={profileFieldErrors.phone_numbers} />
									</div>
								</div>

								<div className="mt-4 flex w-full items-center justify-center">
									<ActionButton type="submit" loading={profilePending} className="w-full sm:w-auto">
										Submit
									</ActionButton>
								</div>
							</form>
						</div>
					</div>
				</div>

				<SafeBoundary>
					{user?.role === "student" ? (
						<Student student={user.student} getUser={reload} />
					) : user?.role === "teacher" ? (
						<Teacher user={user} />
					) : user?.role === "supervisor" || user?.role === "parent" ? (
						<Parent user={user} getUser={reload} />
					) : null}
				</SafeBoundary>

				<SafeBoundary>
					<div className="flex flex-col rounded-xl border border-border bg-surface p-4 shadow-sm">
						<h4 className="mb-3 font-semibold text-foreground">Receipts</h4>
						<div className="w-full overflow-auto rounded-lg border border-border">
							<table className="w-full border-collapse">
								<thead className="sticky top-0 whitespace-nowrap bg-surface-elevated">
									<tr>
										<th className="px-3 py-2.5 text-start text-xs font-semibold uppercase text-foreground">
											Amount
										</th>
										<th className="px-3 py-2.5 text-start text-xs font-semibold uppercase text-foreground">
											Date
										</th>
										<th className="px-3 py-2.5 text-start text-xs font-semibold uppercase text-foreground">
											Type
										</th>
									</tr>
								</thead>
								<tbody className="divide-y divide-border">
									{(user?.receipts ?? []).length === 0 ? (
										<tr>
											<td colSpan={3} className="px-4 py-6 text-center text-sm text-muted">
												No receipts found.
											</td>
										</tr>
									) : (
										user.receipts.map((item, idx) => (
											<tr key={item.id ?? idx} className="bg-surface hover:bg-surface-elevated">
												<td
													className="flex items-center gap-3 whitespace-nowrap px-3 py-2.5 text-start align-middle"
													onMouseEnter={() => setReceipt(item)}
												>
													{!userId && (
														<ReactToPrint
															trigger={() => (
																<button
																	type="button"
																	aria-label="Print receipt"
																	onMouseEnter={() => setReceipt(item)}
																	className="rounded-lg border border-border bg-canvas px-2 py-1 text-xs text-foreground shadow-sm hover:bg-accent"
																>
																	<i className="fa-solid fa-print" />
																</button>
															)}
															onAfterPrint={() => {
																notifySuccess("Printing completed successfully.");
															}}
															content={() => componentRef}
														/>
													)}
													<span className="font-bold text-foreground">{item.total}.00 DA</span>
												</td>
												<td className="whitespace-nowrap px-3 py-2.5 text-start align-middle text-sm text-foreground">
													{moment(item.date).format("DD MMMM, YYYY h:mm")}
												</td>
												<td className="whitespace-nowrap px-3 py-2.5 text-start align-middle text-sm capitalize text-muted">
													{item.type}
												</td>
											</tr>
										))
									)}
								</tbody>
							</table>
						</div>
					</div>
				</SafeBoundary>
			</div>

			<div className="hidden">
				<div className="flex w-full flex-col gap-4" ref={userRef}>
					<UserPrint user={user} />
				</div>
			</div>
		</>
	);
}
