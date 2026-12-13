import { useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import { useAtomValue } from "jotai";
import QRCode from "react-qr-code";
import moment from "moment";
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
import { UAParser } from "ua-parser-js";
import { userAtom } from "@/Components/Atoms/AuthAtoms";
import {
	ActionButton,
	DetailSkeleton,
	FormErrorBanner,
	SafeBoundary,
} from "@/Components/Resilience";
import { useActivities, useProfile } from "@/hooks/useProfile.js";
import { getFileUrl } from "@/services/files.js";
import { Inbox } from "./Inbox";

function formatPhones(raw) {
	if (Array.isArray(raw)) {
		return raw
			.map((p) => (typeof p === "string" ? p : p?.value))
			.filter(Boolean)
			.join(", ");
	}
	return raw || "";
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

export function Profile() {
	const token = window.localStorage.getItem("token");
	if (!token || token === "null" || token === "undefined") {
		return <Navigate to="/login" replace />;
	}
	return <ProfileContent />;
}

function ProfileContent() {
	const token_id = window.localStorage.getItem("access_token_id");
	const [chart, setChart] = useState("bar");
	const [period, setPeriod] = useState("all");
	const [grouping, setGrouping] = useState("all");
	const [avatarError, setAvatarError] = useState(false);
	const [showNotifications, setShowNotifications] = useState(false);

	const authUser = useAtomValue(userAtom);
	const { user: remoteUser, isLoading, error, reload } = useProfile({ include: "full" });
	const user = remoteUser?.id ? remoteUser : authUser?.id ? authUser : remoteUser;
	const { clearActivities, revokeSession, isClearing, revokingId } = useActivities(reload);

	const { transactions, domain } = useMemo(
		() => aggregateTransactions(user?.transactions, period, grouping),
		[user?.transactions, period, grouping]
	);

	if (isLoading && !user?.id) {
		return <DetailSkeleton />;
	}

	const avatarUrl =
		getFileUrl(user?.profile_picture?.url) ||
		window.localStorage.getItem("profile_picture_url") ||
		"";
	const phoneDisplay = formatPhones(user?.phone_numbers);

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

			<div className="flex w-full flex-col-reverse justify-between gap-4 rounded-xl border border-border bg-surface p-4 shadow-sm md:flex-row">
				<div className="flex min-w-0 flex-col gap-4 sm:flex-row">
					<div className="aspect-square w-24 shrink-0 overflow-hidden rounded-lg border border-border bg-surface-elevated sm:w-32">
						{avatarUrl && !avatarError ? (
							<img
								className="h-full w-full object-cover"
								src={avatarUrl}
								alt={user?.firstname || "Profile picture"}
								onError={() => setAvatarError(true)}
							/>
						) : (
							<div className="flex h-full w-full items-center justify-center text-muted">
								<i className="fa-solid fa-user text-3xl" />
							</div>
						)}
					</div>

					<div className="flex min-w-0 flex-1 flex-col gap-1 text-foreground">
						<h5 className="font-mono text-lg font-medium capitalize text-foreground">
							{user?.firstname} {user?.lastname}{" "}
							{user?.role ? (
								<span className="text-base font-light text-muted">/ {user.role}</span>
							) : null}
						</h5>
						<p className="break-all text-sm text-muted">
							{[user?.email, phoneDisplay].filter(Boolean).join(" / ")}
						</p>
						<h5 className="font-mono text-sm capitalize text-foreground">
							Balance:{" "}
							<span className="font-display text-lg font-bold">
								{user?.wallet?.balance ?? 0}.00 DA
							</span>
						</h5>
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

			<div className="flex h-auto w-full flex-col justify-between gap-4 rounded-xl border border-border bg-surface p-4 shadow-sm">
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
					<div className="aspect-square h-auto w-full md:aspect-3/1 xl:aspect-5/2">
						{chart === "bar" ? (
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

			<SafeBoundary>
				<div className="flex flex-col rounded-xl border border-border bg-surface p-4 shadow-sm">
					<div className="flow-root">
						<div className="mb-3 flex w-full flex-row items-center justify-between gap-3">
							<h4 className="font-bold text-foreground">Activities</h4>
							<ActionButton
								type="button"
								variant="secondary"
								loading={isClearing}
								disabled={isClearing || !(user?.activities?.length)}
								onClick={() => clearActivities()}
							>
								Clear All Sessions
							</ActionButton>
						</div>

						{(user?.activities ?? []).length === 0 ? (
							<p className="py-4 text-center text-sm text-muted">No session activities recorded.</p>
						) : (
							<ul className="divide-y divide-border">
								{user.activities.map((activity, idx) => {
									const parser = new UAParser();
									const userAgent = parser.setUA(activity.user_agent || "");
									const deviceType = userAgent.getDevice()?.type;
									const isRevoking = revokingId === activity.access_token_id;

									return (
										<li className="py-3" key={activity.id ?? idx}>
											<div className="flex items-center gap-4">
												<div className="shrink-0 text-muted">
													{deviceType === "mobile" ? (
														<i className="fa-solid fa-mobile text-xl" />
													) : deviceType === "tablet" ? (
														<i className="fa-solid fa-tablet text-xl" />
													) : (
														<i className="fa-solid fa-computer text-xl" />
													)}
												</div>
												<div className="min-w-0 flex-1">
													<div className="flex flex-row items-center gap-2">
														{activity.status === "active" ? (
															<span className="h-2 w-2 rounded-full bg-success" />
														) : null}
														<p className="truncate font-semibold text-foreground">
															{userAgent.getOS()?.name || "Unknown OS"} /{" "}
															{userAgent.getBrowser()?.name || "Unknown Browser"}
														</p>
													</div>
													<p className="truncate text-sm text-muted">
														{moment(activity.date).format("MMMM Do YYYY, h:mm")}
													</p>
													<p className="truncate text-xs text-muted">
														{[activity.location, activity.ip_address].filter(Boolean).join(" / ")}
													</p>
												</div>
												<div className="inline-flex items-center">
													{activity.access_token_id !== token_id &&
													activity.status === "active" ? (
														<ActionButton
															type="button"
															variant="danger"
															loading={isRevoking}
															disabled={isRevoking || isClearing}
															onClick={() => revokeSession(activity.access_token_id)}
														>
															Revoke
														</ActionButton>
													) : null}
												</div>
											</div>
										</li>
									);
								})}
							</ul>
						)}
					</div>
				</div>
			</SafeBoundary>

			<SafeBoundary>
				<div className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 shadow-sm">
					<div className="flex items-center justify-between gap-3">
						<h4 className="font-bold text-foreground">Notifications</h4>
						<ActionButton
							type="button"
							variant="secondary"
							onClick={() => setShowNotifications((prev) => !prev)}
						>
							{showNotifications ? "Hide Notifications" : "Show Notifications"}
						</ActionButton>
					</div>
					{showNotifications ? <Inbox /> : null}
				</div>
			</SafeBoundary>
		</div>
	);
}
