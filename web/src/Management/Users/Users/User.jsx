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
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import { IconButton, SegmentedTabs, StatusBadge } from "@/Components/UI/Primitives";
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
	"my-1.5 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest p-2.5 text-sm text-foreground placeholder:text-placeholder transition-colors duration-150 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";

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

	const receiptColumns = [
		{
			key: "amount",
			header: "Amount",
			mono: true,
			render: (item) => (
				<span className="font-semibold text-foreground">{item.total}.00 DA</span>
			),
		},
		{
			key: "date",
			header: "Date",
			render: (item) => moment(item.date).format("DD MMMM, YYYY h:mm"),
		},
		{
			key: "type",
			header: "Type",
			cellClassName: "capitalize text-muted",
			render: (item) => item.type || "—",
		},
		{
			key: "actions",
			header: "Actions",
			type: "actions",
			hidden: Boolean(userId),
			render: (item) => (
				<ReactToPrint
					trigger={() => (
						<IconButton
							tone="neutral"
							size="sm"
							aria-label="Print receipt"
							title="Print receipt"
							onMouseEnter={() => setReceipt(item)}
							onFocus={() => setReceipt(item)}
						>
							<i className="fa-solid fa-print" aria-hidden="true" />
						</IconButton>
					)}
					onAfterPrint={() => {
						notifySuccess("Printing completed successfully.");
					}}
					content={() => componentRef}
				/>
			),
		},
	];

	if (isLoading && !user?.id) {
		return <DetailSkeleton variant="page" />;
	}

	return (
		<>
			<Dialog
				open={info === "fees"}
				onClose={() => {
					reload();
					setInfo("none");
				}}
				size="md"
				title="Inscription fee"
			>
				<Fees
					student={user?.student}
					hide={() => {
						reload();
						setInfo("none");
					}}
				/>
			</Dialog>

			<Dialog
				open={option !== ""}
				onClose={() => {
					reload();
					setOption("");
				}}
				size="md"
				title={option === "deposit" ? "Wallet deposit" : "Wallet withdraw"}
			>
				<WalletReceipt
					user={user}
					hide={() => {
						reload();
						setOption("");
					}}
					option={option}
				/>
			</Dialog>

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
					<div className="flex flex-col gap-3 rounded-[20px] border border-danger/30 bg-danger/10 p-3.5 sm:flex-row sm:items-center sm:justify-between">
						<FormErrorBanner message={error} className="flex-1 border-0 bg-transparent p-0" />
						<ActionButton type="button" variant="secondary" size="sm" onClick={reload} className="shrink-0">
							Retry
						</ActionButton>
					</div>
				) : null}

				<div className="flex flex-col gap-4 md:flex-row">
					<div className="flex min-w-0 w-full flex-col gap-4 md:w-1/2">
						<div className="flex w-full flex-col-reverse justify-between gap-4 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5 md:flex-row">
							<div className="flex min-w-0 flex-col gap-4 sm:flex-row">
								<div className="group relative aspect-square w-24 shrink-0 overflow-hidden rounded-[24px] border border-md-outline-variant bg-md-surface-low sm:w-32">
									{avatarUrl && !avatarError ? (
										<img
											className="h-full w-full cursor-pointer object-cover"
											src={avatarUrl}
											alt={user?.firstname || "User avatar"}
											onError={() => setAvatarError(true)}
										/>
									) : (
										<div className="flex h-full w-full items-center justify-center text-muted">
											<i className="fa-solid fa-user text-3xl" aria-hidden="true" />
										</div>
									)}
									<div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-black/45 opacity-0 transition-opacity group-hover:opacity-100">
										{photoPending ? (
											<InlineSpinner className="h-6 w-6 text-white" />
										) : (
											<i className="fa-solid fa-camera text-white" aria-hidden="true" />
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
									<h2 className="font-display flex flex-wrap items-center gap-2 text-base font-semibold capitalize text-foreground">
										<span>
											{user?.firstname} {user?.lastname}
										</span>
										{!userId && (
											<ReactToPrint
												trigger={() => (
													<IconButton
														tone="neutral"
														size="sm"
														aria-label="Print user profile"
														title="Print user profile"
													>
														<i className="fa-solid fa-print" aria-hidden="true" />
													</IconButton>
												)}
												onAfterPrint={() => {
													notifySuccess("Printing completed successfully.");
												}}
												content={() => userRef}
											/>
										)}
									</h2>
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
									<div className="aspect-square w-32 shrink-0 rounded-[20px] border border-md-outline-variant bg-white p-2">
										<QRCode value={String(user.id)} style={{ height: "100%", width: "100%" }} />
									</div>
								</SafeBoundary>
							) : null}
						</div>

						<div className="flex h-auto w-full flex-col gap-4 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5">
							<div className="flex flex-wrap items-center justify-between gap-3">
								<h3 className="font-display text-sm font-semibold text-foreground">
									User transactions
								</h3>
								<ActionButton
									type="button"
									variant="secondary"
									size="sm"
									onClick={() => setChart((prev) => (prev === "bar" ? "line" : "bar"))}
								>
									{chart === "bar" ? "Switch to line chart" : "Switch to bar chart"}
								</ActionButton>
							</div>

							<div className="flex flex-wrap items-center gap-3">
								<SegmentedTabs
									activeId={period}
									onChange={setPeriod}
									items={[
										{ id: "all", label: "All time" },
										{ id: "1h", label: "Past hour" },
										{ id: "day", label: "Past day" },
										{ id: "week", label: "Last week" },
										{ id: "10days", label: "Past 10 days" },
										{ id: "month", label: "Last month" },
									]}
								/>
								<SegmentedTabs
									activeId={grouping}
									onChange={setGrouping}
									items={[
										{ id: "all", label: "Individual" },
										{ id: "1h", label: "Hourly" },
										{ id: "day", label: "Daily" },
										{ id: "week", label: "Weekly" },
										{ id: "month", label: "Monthly" },
									]}
								/>
							</div>

							<SafeBoundary>
								<div className="aspect-square h-auto w-full md:aspect-4/3">
									{transactions.length === 0 ? (
										<div className="flex h-full min-h-[220px] items-center justify-center rounded-[20px] border border-dashed border-md-outline-variant bg-md-surface-low/60 p-6 text-center text-xs text-muted">
											No transactions recorded for this period yet.
										</div>
									) : chart === "bar" ? (
										<ResponsiveContainer>
											<BarChart data={transactions} margin={{ top: 20, bottom: 20, right: 0, left: 0 }}>
												<CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
												<XAxis
													dataKey="date"
													padding={{ top: 0, bottom: 0, right: 20, left: 20 }}
													tick={{ fill: "var(--muted)", fontSize: 11 }}
													stroke="var(--border)"
												/>
												<YAxis
													domain={domain}
													tick={{ fill: "var(--muted)", fontSize: 11 }}
													stroke="var(--border)"
												/>
												<Tooltip
													contentStyle={{
														backgroundColor: "var(--surface)",
														borderColor: "var(--border)",
														color: "var(--foreground)",
														borderRadius: "1rem",
													}}
												/>
												<ReferenceLine y={0} stroke="var(--border)" />
												<Brush dataKey="date" height={30} stroke="var(--primary)" />
												<Bar dataKey="total" radius={[6, 6, 0, 0]}>
													{transactions.map((transaction, index) => (
														<Cell
															key={`cell-${index}`}
															fill={transaction.total > 0 ? "var(--primary)" : "var(--danger)"}
														/>
													))}
												</Bar>
											</BarChart>
										</ResponsiveContainer>
									) : (
										<ResponsiveContainer>
											<LineChart data={transactions} margin={{ top: 20, bottom: 20, right: 0, left: 0 }}>
												<CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
												<XAxis
													dataKey="date"
													padding={{ top: 0, bottom: 0, right: 20, left: 20 }}
													tick={{ fill: "var(--muted)", fontSize: 11 }}
													stroke="var(--border)"
												/>
												<YAxis
													domain={domain}
													tick={{ fill: "var(--muted)", fontSize: 11 }}
													stroke="var(--border)"
												/>
												<Tooltip
													contentStyle={{
														backgroundColor: "var(--surface)",
														borderColor: "var(--border)",
														color: "var(--foreground)",
														borderRadius: "1rem",
													}}
												/>
												<ReferenceLine y={0} stroke="var(--border)" />
												<Brush dataKey="date" height={30} stroke="var(--primary)" />
												<Line
													type="monotone"
													dataKey="total"
													stroke="var(--success)"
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
							<div className="flex w-full flex-auto flex-row items-center justify-between gap-4 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5">
								<div>
									<p className="text-xs font-medium text-muted">Wallet balance</p>
									<p className="font-mono-num mt-1 text-lg font-bold text-foreground">
										{user?.wallet?.balance ?? 0}.00 DA
									</p>
								</div>
								{!userId && (
									<div className="flex flex-col gap-2">
										<ActionButton
											type="button"
											variant="secondary"
											size="sm"
											onClick={() => setOption("deposit")}
										>
											Deposit
										</ActionButton>
										<ActionButton
											type="button"
											variant="secondary"
											size="sm"
											onClick={() => setOption("withdraw")}
										>
											Withdraw
										</ActionButton>
									</div>
								)}
							</div>
						</div>

						{user?.role === "student" && !userId ? (
							<div className="flex h-fit flex-row justify-between">
								<div className="flex w-full flex-col justify-between gap-3 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5">
									<div className="flex w-full items-center justify-between gap-2">
										<div className="flex items-center gap-2">
											<h3 className="font-display text-sm font-semibold text-foreground">
												Inscription fee
											</h3>
											<StatusBadge tone={user?.student?.fee_inscription?.paid ? "success" : "warning"}>
												{user?.student?.fee_inscription?.paid ? "Paid" : "Unpaid"}
											</StatusBadge>
										</div>
										{!user?.student?.fee_inscription?.paid ? (
											<IconButton
												tone="success"
												size="md"
												title="Pay the inscription fee"
												aria-label="Pay the inscription fee"
												onClick={() => setInfo("fees")}
											>
												<i className="fa-solid fa-check" aria-hidden="true" />
											</IconButton>
										) : null}
									</div>
									<p className="font-mono-num text-lg font-bold text-foreground">
										{user?.student?.fee_inscription
											? user.student.fee_inscription.total
											: "00"}
										.00 DA
									</p>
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

						<div className="flex flex-1 flex-col justify-center rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5">
							<h3 className="mb-3 font-display text-sm font-semibold text-foreground">
								General information
							</h3>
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
										<label htmlFor="user-edit-firstname" className="block text-xs font-medium text-foreground">
											First name
										</label>
										<input
											type="text"
											id="user-edit-firstname"
											className={inputCls}
											placeholder="First name"
											value={firstname}
											onChange={(event) => {
												setFirstname(event.target.value);
												clearProfileFieldError("firstname");
											}}
										/>
										<FieldError error={profileFieldErrors.firstname} />
									</div>

									<div>
										<label htmlFor="user-edit-lastname" className="block text-xs font-medium text-foreground">
											Last name
										</label>
										<input
											type="text"
											id="user-edit-lastname"
											className={inputCls}
											placeholder="Last name"
											value={lastname}
											onChange={(event) => {
												setLastname(event.target.value);
												clearProfileFieldError("lastname");
											}}
										/>
										<FieldError error={profileFieldErrors.lastname} />
									</div>

									<div>
										<label htmlFor="user-edit-birthdate" className="block text-xs font-medium text-foreground">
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
										<label htmlFor="user-edit-birthplace" className="block text-xs font-medium text-foreground">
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
										<label htmlFor="user-edit-address" className="block text-xs font-medium text-foreground">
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
										<label htmlFor="user-edit-gender" className="block text-xs font-medium text-foreground">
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
										<label htmlFor="user-edit-phone" className="block text-xs font-medium text-foreground">
											Phone number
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

								<div className="mt-4 flex w-full items-center justify-end">
									<ActionButton type="submit" loading={profilePending} className="w-full sm:w-auto">
										Save changes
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
					<DataTable
						title="Receipts"
						columns={receiptColumns}
						data={user?.receipts ?? []}
						rowKey={(item, idx) => item.id ?? idx}
						emptyMessage="No receipts found."
					/>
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
