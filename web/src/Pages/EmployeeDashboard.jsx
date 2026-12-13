import moment from "moment";
import { useRef, useState } from "react";
import { ReactToPrint } from "@/Components/ReactToPrint";
import Calendar from "react-calendar";
import { Checkouts } from "@/Management/Users/Users/Checkouts";
import { CardGroups } from "@/Management/Groups/CardGroups";
import { FormModal } from "@/Components/Dropdowns/FormModal";
import { Fees } from "@/Management/Users/Users/Fees";
import { WalletReceipt } from "@/Components/Receipts/WalletReceipt";
import { InfoStudent } from "@/Management/Users/Students/InfoStudent";
import { StudentForm } from "@/Management/Users/Students/StudentForm";
import {
	ActionButton,
	CalendarSkeleton,
	DetailSkeleton,
	FormErrorBanner,
	SafeBoundary,
	TableSkeleton,
} from "@/Components/Resilience";
import { useUsersQuery, useUser } from "@/hooks/useUsers.js";
import { getFileUrl } from "@/services/files.js";
import { notifySuccess } from "@/utils/feedback.js";

export function EmployeeDashboard() {
	const UserRef = useRef(null);
	const [date, setDate] = useState(() => new Date());
	const [selectedUserId, setSelectedUserId] = useState(null);
	const [group, setGroup] = useState(null);
	const [currentPage, setCurrentPage] = useState(1);
	const [perPage, setPerPage] = useState("5");
	const [search, setSearch] = useState("");
	const [sortBy, setSortBy] = useState("created_at");
	const [sortDirection, setSortDirection] = useState("desc");
	const [option, setOption] = useState("");
	const [info, setInfo] = useState("none");
	const [step, setStep] = useState(false);
	const [form, setForm] = useState(false);
	const [avatarFailed, setAvatarFailed] = useState(false);

	const {
		users,
		totalPages,
		isLoading: usersLoading,
		error: usersError,
		reload: reloadUsers,
	} = useUsersQuery({
		page: currentPage,
		sortBy,
		sortDirection,
		perPage,
		search,
		role: "student",
	});

	const {
		user,
		isLoading: userLoading,
		error: userError,
		reload: reloadUser,
	} = useUser(selectedUserId);

	const hide = () => {
		if (selectedUserId) reloadUser();
		reloadUsers();
		setForm(false);
	};

	const hideInfo = () => {
		setStep(false);
		reloadUser();
	};

	const selectStudent = (studentUserId) => {
		setSelectedUserId(studentUserId);
		setGroup(null);
		setAvatarFailed(false);
	};

	const avatarUrl = getFileUrl(user?.profile_picture?.url);

	return (
		<>
			{info === "fees" && (
				<FormModal
					hide={() => {
						reloadUser();
						setInfo("none");
					}}
					title="Inscription Fee"
				>
					<Fees
						student={user?.student}
						hide={() => {
							reloadUser();
							setInfo("none");
						}}
					/>
				</FormModal>
			)}

			{form && (
				<FormModal hide={hide} title="Student Form">
					<StudentForm action="add" data={user?.student} hide={hide} />
				</FormModal>
			)}

			{option !== "" && (
				<FormModal
					hide={() => {
						reloadUser();
						setOption("");
					}}
					title={`${option} Receipt`}
				>
					<WalletReceipt
						user={user}
						hide={() => {
							reloadUser();
							setOption("");
						}}
						option={option}
					/>
				</FormModal>
			)}

			{step && (
				<FormModal hide={hideInfo} title="Student's Info">
					<InfoStudent
						student={user?.student}
						hide={hideInfo}
						step={step}
						setStep={setStep}
					/>
				</FormModal>
			)}

			<div className="grid w-full grid-cols-1 gap-4 md:grid-cols-4">
				<div className="space-y-4 md:col-span-2">
					<div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
						<div className="rounded-xl border border-border bg-surface p-3 shadow-sm">
							<SafeBoundary
								variant="section"
								title="Calendar unavailable"
								fallback={<CalendarSkeleton />}
							>
								<div className="niro-calendar">
									<Calendar onChange={(newValue) => setDate(newValue)} value={date} />
								</div>
							</SafeBoundary>
						</div>

						<div className="rounded-xl border border-border bg-surface p-4 shadow-sm">
							<SafeBoundary
								variant="section"
								title="Groups unavailable"
								fallback={<TableSkeleton rows={4} columns={3} />}
							>
								<CardGroups minimal={true} />
							</SafeBoundary>
						</div>
					</div>

					<div className="rounded-xl border border-border bg-surface p-4 shadow-sm">
						<div className="mb-3 flex flex-wrap items-center justify-between gap-2">
							<h6 className="text-base font-semibold text-foreground">Students</h6>
							<ActionButton
								type="button"
								onClick={() => setForm(true)}
								className="uppercase"
							>
								Register
							</ActionButton>
						</div>

						<div className="mb-3 flex flex-wrap items-end justify-between gap-3">
							<div className="flex flex-col gap-1">
								<label className="text-xs font-semibold uppercase text-muted" htmlFor="employee-students-per-page">
									Users Per Page
								</label>
								<select
									id="employee-students-per-page"
									className="rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-foreground shadow-sm focus:border-primary focus:outline-none"
									value={perPage}
									onChange={(event) => {
										setCurrentPage(1);
										setPerPage(event.target.value);
									}}
								>
									<option value={Math.max(1, Number(totalPages) || 1) * (Number(perPage) || 5)}>
										All
									</option>
									<option value="5">5</option>
									<option value="10">10</option>
									<option value="20">20</option>
									<option value="50">50</option>
								</select>
							</div>

							<div className="flex flex-1 flex-col gap-1 sm:max-w-xs">
								<label className="text-xs font-semibold uppercase text-muted" htmlFor="employee-students-search">
									Search
								</label>
								<div className="flex items-center gap-2 rounded-lg border border-border bg-canvas px-3 py-2 shadow-sm">
									<input
										id="employee-students-search"
										className="w-full bg-transparent text-sm text-foreground placeholder:text-placeholder focus:outline-none"
										type="text"
										placeholder="Search students..."
										value={search}
										onChange={(event) => {
											setCurrentPage(1);
											setSearch(event.target.value);
										}}
									/>
									<i className="fa-solid fa-search text-xs text-muted" />
								</div>
							</div>
						</div>

						{usersError ? (
							<div className="mb-3 flex flex-wrap items-center justify-between gap-2">
								<FormErrorBanner message={usersError} className="flex-1" />
								<ActionButton variant="secondary" onClick={reloadUsers}>
									Retry
								</ActionButton>
							</div>
						) : null}

						<SafeBoundary
							variant="section"
							title="Unable to render students table"
							fallback={<TableSkeleton rows={5} columns={2} />}
						>
							{usersLoading ? (
								<TableSkeleton rows={5} columns={2} />
							) : (
								<div className="w-full overflow-auto rounded-lg border border-border">
									<table className="w-full border-collapse text-sm">
										<thead className="sticky top-0 bg-surface-elevated whitespace-nowrap">
											<tr>
												<th className="px-3 py-2.5 text-left text-xs font-semibold uppercase text-muted">
													<button
														type="button"
														className="mr-1.5 inline-flex items-center text-muted hover:text-foreground"
														onClick={(event) => {
															event.preventDefault();
															setSortBy("name");
															setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
														}}
														aria-label="Sort by name"
													>
														<i className="fa-solid fa-filter" />
													</button>
													Name
												</th>
												<th className="px-3 py-2.5 text-left text-xs font-semibold uppercase text-muted">
													Phone Number
												</th>
											</tr>
										</thead>
										<tbody className="divide-y divide-border">
											{users?.length ? (
												users.map((u, idx) => {
													const isSelected = selectedUserId === u.id;
													return (
														<tr
															onClick={() => selectStudent(u.id)}
															key={u.id ?? idx}
															className={`cursor-pointer transition-colors ${
																isSelected
																	? "bg-primary/10 text-foreground"
																	: "bg-surface hover:bg-surface-elevated"
															}`}
														>
															<th className="whitespace-nowrap px-3 py-2.5 text-left font-semibold text-foreground">
																{u.firstname}
															</th>
															<td className="whitespace-nowrap px-3 py-2.5 text-left text-muted">
																{u.phone_numbers || "—"}
															</td>
														</tr>
													);
												})
											) : (
												<tr>
													<td colSpan={2} className="px-3 py-6 text-center text-muted">
														No students found.
													</td>
												</tr>
											)}
										</tbody>
									</table>
								</div>
							)}
						</SafeBoundary>

						<div className="mt-4 flex flex-row justify-center gap-3">
							<ActionButton
								variant="secondary"
								disabled={currentPage <= 1 || usersLoading}
								onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
							>
								<i className="fa-solid fa-backward" />
								<span>Previous</span>
							</ActionButton>
							<ActionButton
								variant="secondary"
								disabled={currentPage >= (totalPages || 1) || usersLoading}
								onClick={() => setCurrentPage((p) => p + 1)}
							>
								<span>Next</span>
								<i className="fa-solid fa-forward" />
							</ActionButton>
						</div>
					</div>
				</div>

				<div className="rounded-xl border border-border bg-surface p-4 shadow-sm md:col-span-2">
					<SafeBoundary
						variant="section"
						title="Student details unavailable"
						fallback={<DetailSkeleton />}
						resetKeys={[selectedUserId]}
					>
						{!selectedUserId ? (
							<div className="flex min-h-[280px] flex-col items-center justify-center gap-2 text-center text-muted">
								<i className="fa-solid fa-user-graduate text-3xl opacity-50" />
								<p className="text-sm font-medium">
									Select a student from the list to manage wallet, groups, checkouts, and presences.
								</p>
							</div>
						) : userLoading && !user?.id ? (
							<DetailSkeleton />
						) : userError ? (
							<div className="flex flex-wrap items-center justify-between gap-2">
								<FormErrorBanner message={userError} className="flex-1" />
								<ActionButton variant="secondary" onClick={reloadUser}>
									Retry
								</ActionButton>
							</div>
						) : user?.id ? (
							<div ref={UserRef} className="print-surface space-y-5">
								<div
									className={`flex flex-wrap items-center justify-between gap-4 rounded-xl border p-4 shadow-sm ${
										(user.wallet?.balance ?? 0) >= 0
											? "border-border bg-canvas"
											: "border-danger/30 bg-danger/10"
									}`}
								>
									<div>
										<h6 className="text-xs font-semibold uppercase tracking-wider text-muted">
											Student Balance
										</h6>
										<p className="mt-1 font-mono text-xl font-bold text-foreground">
											{user.wallet?.balance ?? 0}.00 DA
										</p>
									</div>
									<div className="no-print flex flex-col gap-2 sm:flex-row">
										<ActionButton
											type="button"
											variant="secondary"
											onClick={(event) => {
												event.preventDefault();
												setOption("deposit");
											}}
											className="capitalize"
										>
											deposit
										</ActionButton>
										<ActionButton
											type="button"
											variant="secondary"
											onClick={(event) => {
												event.preventDefault();
												setOption("withdraw");
											}}
											className="capitalize"
										>
											withdraw
										</ActionButton>
									</div>
								</div>

								<div className="flex flex-wrap items-start justify-between gap-4">
									<div className="flex flex-row items-center gap-4">
										<div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-border bg-surface-elevated shadow-sm">
											{avatarUrl && !avatarFailed ? (
												<img
													className="h-full w-full object-cover"
													src={avatarUrl}
													alt={user.firstname || "Student"}
													onError={() => setAvatarFailed(true)}
												/>
											) : (
												<div className="flex h-full w-full items-center justify-center text-muted">
													<i className="fa-solid fa-user text-2xl" />
												</div>
											)}
										</div>
										<div className="flex flex-col gap-1 text-sm text-muted">
											<div className="flex flex-wrap items-center gap-3 font-medium text-foreground">
												<h6 className="font-mono text-base font-semibold capitalize">
													{user.firstname}
												</h6>
												<div className="no-print flex items-center gap-2">
													<ReactToPrint
														trigger={() => (
															<button
																type="button"
																aria-label="Print student summary"
																className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-canvas text-foreground shadow-sm transition-colors hover:bg-surface-elevated"
															>
																<i className="fa-solid fa-print" />
															</button>
														)}
														onAfterPrint={() => notifySuccess("Printing completed successfully")}
														content={() => UserRef}
													/>
													{!user.student?.fee_inscription?.paid ? (
														<button
															type="button"
															title="Pay the inscription fee"
															onClick={(event) => {
																event.stopPropagation();
																setInfo("fees");
															}}
															className="flex h-8 w-8 items-center justify-center rounded-full border border-danger/30 bg-danger/10 text-danger shadow-sm transition hover:bg-danger/20"
														>
															<i className="fa-solid fa-dollar" />
														</button>
													) : (
														<div
															title="Inscription fee is paid"
															className="flex h-8 w-8 items-center justify-center rounded-full border border-success/30 bg-success/10 text-success shadow-sm"
														>
															<i className="fa-solid fa-check" />
														</div>
													)}
												</div>
											</div>
											{user.email ? <p>{user.email}</p> : null}
											{user.phone_numbers ? <p>{user.phone_numbers}</p> : null}
											{user.role === "student" && (
												<p className="font-medium text-foreground">
													{[
														user.student?.level?.year,
														user.student?.level?.education,
														user.student?.level?.specialty,
													]
														.filter(Boolean)
														.join(" ")}
												</p>
											)}
										</div>
									</div>
								</div>

								<div className="space-y-2">
									<div className="flex flex-row items-center justify-between gap-2">
										<h6 className="font-semibold text-foreground">Groups</h6>
										<ActionButton
											type="button"
											onClick={() => setStep("register")}
											className="no-print uppercase"
										>
											Register New Group
										</ActionButton>
									</div>

									<div className="w-full overflow-auto rounded-lg border border-border">
										<table className="w-full border-collapse text-sm">
											<thead className="sticky top-0 bg-surface-elevated whitespace-nowrap">
												<tr>
													<th className="px-3 py-2 text-left text-xs font-semibold uppercase text-muted">
														Module
													</th>
													<th className="px-3 py-2 text-left text-xs font-semibold uppercase text-muted">
														Teacher
													</th>
													<th className="px-3 py-2 text-left text-xs font-semibold uppercase text-muted">
														Current Month / Session
													</th>
													<th className="px-3 py-2 text-left text-xs font-semibold uppercase text-muted">
														Debt
													</th>
												</tr>
											</thead>
											<tbody className="divide-y divide-border">
												{user?.student?.groups?.map((g, idx) => (
													<tr
														onClick={() => setGroup(g)}
														key={g.id ?? idx}
														className={`cursor-pointer transition-colors ${
															g.pivot?.status === "active"
																? "bg-surface hover:bg-surface-elevated"
																: "bg-accent/50 hover:bg-accent"
														}`}
													>
														<th className="whitespace-nowrap px-3 py-2 text-left font-semibold text-foreground">
															{g.module}
														</th>
														<td className="whitespace-nowrap px-3 py-2 text-left text-foreground">
															{g.teacher?.user?.firstname || "—"}
														</td>
														<td className="whitespace-nowrap px-3 py-2 text-left text-muted">
															{g.current_month} / {g.current_nb_session}
														</td>
														<td className="whitespace-nowrap px-3 py-2 text-left font-medium text-foreground">
															{g.pivot?.debt ?? 0}
														</td>
													</tr>
												))}
											</tbody>
										</table>
									</div>
								</div>

								<div className="space-y-2">
									<h6 className="font-semibold text-foreground">Checkouts</h6>
									<SafeBoundary
										variant="section"
										title="Checkouts unavailable"
										fallback={<TableSkeleton rows={3} columns={4} />}
										resetKeys={[user?.student?.id, group?.id]}
									>
										<Checkouts student={user.student} groupId={group?.id} />
									</SafeBoundary>
								</div>

								<div className="space-y-2">
									<h6 className="font-semibold text-foreground">Presences</h6>
									<div className="w-full overflow-auto rounded-lg border border-border">
										<table className="w-full border-collapse text-sm">
											<thead className="sticky top-0 bg-surface-elevated whitespace-nowrap">
												<tr>
													<th className="px-3 py-2 text-left text-xs font-semibold uppercase text-muted">
														Group
													</th>
													<th className="w-full px-3 py-2 text-left text-xs font-semibold uppercase text-muted">
														Presence (Month / Session)
													</th>
												</tr>
											</thead>
											<tbody className="divide-y divide-border">
												{user?.student?.groups?.map((g, idx) => (
													<tr key={g.id ?? idx} className="bg-surface">
														<th className="whitespace-nowrap px-3 py-2 text-left font-semibold text-foreground">
															{g.module} {g.teacher?.user?.firstname}
														</th>
														<td className="flex whitespace-nowrap p-0 text-left align-middle">
															{g.presences?.map((item, presIdx) => (
																<div
																	key={item.id ?? presIdx}
																	className="flex h-full flex-col items-center border-x border-border p-2 text-xs"
																>
																	<span className="font-bold text-foreground">
																		{moment().month((item.month || 1) - 1).format("MMMM")} /{" "}
																		{item.session_number}
																	</span>
																	<span className="text-muted">{item.pivot?.status}</span>
																</div>
															))}
														</td>
													</tr>
												))}
											</tbody>
										</table>
									</div>
								</div>
							</div>
						) : null}
					</SafeBoundary>
				</div>
			</div>
		</>
	);
}
