import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ReactToPrint } from "@/Components/ReactToPrint";
import { FormModal } from "@/Components/Dropdowns/FormModal";
import { Fees } from "@/Management/Users/Users/Fees";
import { WalletReceipt } from "@/Components/Receipts/WalletReceipt";
import { InfoStudent } from "@/Management/Users/Students/InfoStudent";
import { StudentForm } from "@/Management/Users/Students/StudentForm";
import { MinimalTickets } from "./Tickets/MinimalTickets";
import { SelectOption } from "@/Components/Dropdowns/SelectOption";
import { UserPrint } from "@/Management/Users/Users/UserPrint";
import { TicketForm } from "./Tickets/TicketForm";
import { useUsersQuery, useUser } from "@/hooks/useUsers.js";
import { getFileUrl } from "@/services/files.js";
import { notifySuccess } from "@/utils/feedback.js";
import { ActionButton, DetailSkeleton, FormErrorBanner, SafeBoundary, TableSkeleton } from "@/Components/Resilience";

export function Dashboard() {
	const { t } = useTranslation();
	const UserRef = useRef();

	const [selectedUserId, setSelectedUserId] = useState(null);
	const [currentPage, setCurrentPage] = useState(1);
	const [userSearch, setUserSearch] = useState("");
	const [option, setOption] = useState("");
	const [info, setInfo] = useState("none");
	const [step, setStep] = useState(false);
	const [showTicketForm, setShowTicketForm] = useState(false);
	const [showStudentForm, setShowStudentForm] = useState(false);
	const [avatarFailed, setAvatarFailed] = useState(false);

	const {
		users,
		totalPages,
		error: usersError,
		reload: reloadUsers,
	} = useUsersQuery({
		page: currentPage,
		sortBy: "created_at",
		sortDirection: "desc",
		perPage: "5",
		search: userSearch,
		role: "student",
	});
	const {
		user,
		isLoading: isLoadingUser,
		error: userError,
		reload: reloadUser,
	} = useUser(selectedUserId, { include: "full" });

	const usersWithLabel = (users ?? []).map((u) => ({
		...u,
		label: u.name || [u.firstname, u.lastname].filter(Boolean).join(" ").trim(),
	}));

	const hide = () => {
		setShowStudentForm(false);
		if (selectedUserId) reloadUser();
	};
	const hideInfo = () => {
		setStep(false);
		if (selectedUserId) reloadUser();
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

			{showTicketForm && (
				<FormModal hide={() => setShowTicketForm(false)} title="Create Ticket">
					<TicketForm
						action="add"
						hide={() => {
							setShowTicketForm(false);
							if (selectedUserId) reloadUser();
						}}
					/>
				</FormModal>
			)}

			{showStudentForm && (
				<FormModal hide={() => setShowStudentForm(false)} title="Student Form">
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
					<InfoStudent student={user?.student} hide={hideInfo} step={step} setStep={setStep} />
				</FormModal>
			)}

			<div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
				<div className="rounded-lg border border-border bg-surface p-5 lg:col-span-8">
					<div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
						<div>
							<h4 className="font-display text-base font-semibold text-foreground">Dawarat Tickets</h4>
							<p className="text-xs text-muted">Issue seats and manage student workshop passes</p>
						</div>
						<button
							type="button"
							className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3.5 py-2 text-xs font-medium text-on-primary transition-colors hover:bg-primary-hover"
							onClick={() => setShowTicketForm(true)}
						>
							<i className="fa-solid fa-plus text-xs" />
							<span>New Ticket</span>
						</button>
					</div>
					<SafeBoundary variant="section" title="Tickets error">
						{selectedUserId && isLoadingUser && !user?.id ? (
							<div className="my-4">
								<TableSkeleton rows={5} columns={5} />
							</div>
						) : user?.id ? (
							<MinimalTickets user={user} onRefresh={reloadUser} />
						) : (
							<p className="rounded-md border border-dashed border-border bg-canvas/40 py-10 text-center text-xs text-muted">
								Select a student on the right to view their Dawarat tickets.
							</p>
						)}
					</SafeBoundary>
				</div>

				<div className="rounded-lg border border-border bg-surface p-5 lg:col-span-4">
					<div className="mb-4 flex flex-row items-center justify-between gap-2">
						<div className="min-w-0 flex-1">
							<SelectOption
								onChange={(opt) => {
									setAvatarFailed(false);
									setSelectedUserId(opt?.id || null);
								}}
								data={usersWithLabel}
								page={currentPage}
								setPage={setCurrentPage}
								withPagination={true}
								setSearch={setUserSearch}
								lastPage={totalPages}
							/>
						</div>
						<button
							type="button"
							aria-label="Add student"
							className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-primary text-on-primary transition-colors hover:bg-primary-hover"
							onClick={() => setShowStudentForm(true)}
						>
							<i className="fa-solid fa-plus text-xs" />
						</button>
					</div>

					{usersError ? (
						<div className="mb-3 flex flex-wrap items-center justify-between gap-2">
							<FormErrorBanner message={usersError} className="flex-1" />
							<ActionButton type="button" variant="secondary" onClick={reloadUsers}>
								Retry
							</ActionButton>
						</div>
					) : null}

					<div className="rounded-lg p-2 sticky top-0 md:col-span-2">
						{selectedUserId && isLoadingUser && !user?.id ? (
							<DetailSkeleton />
						) : selectedUserId && userError ? (
							<div className="flex flex-wrap items-center justify-between gap-2">
								<FormErrorBanner message={userError} className="flex-1" />
								<ActionButton type="button" variant="secondary" onClick={reloadUser}>
									Retry
								</ActionButton>
							</div>
						) : user?.id ? (
							<>
								<div className="flex flex-col w-full gap-4">
									<div className="flex flex-row w-full gap-4 justify-between">
										<div className="flex flex-col w-full gap-4 justify-center items-center">
											<div className="relative w-28 aspect-square">
												{avatarUrl && !avatarFailed ? (
													<img
														className="w-full aspect-square rounded-lg shadow object-cover cursor-pointer"
														src={avatarUrl}
														alt={user.firstname || "User avatar"}
														onError={() => setAvatarFailed(true)}
													/>
												) : (
													<div className="w-full aspect-square rounded-lg shadow bg-surface-elevated flex items-center justify-center text-muted">
														<i className="fa-solid fa-user text-3xl" />
													</div>
												)}
											</div>

											<div className="flex w-full flex-col font-light text-foreground">
												<div className="flex flex-wrap items-center gap-2 text-foreground font-medium font-mono capitalize">
													<h6 className="flex-1">{user.firstname}</h6>
													<ReactToPrint
														trigger={() => (
															<button
																type="button"
																aria-label="Print student summary"
																className="ms-4 px-2 text-foreground bg-canvas border border-border rounded-lg shadow h-8 w-fit ease-linear transition-all duration-150"
															>
																<i className="fa-solid fa-print" />
															</button>
														)}
														onAfterPrint={() => {
															notifySuccess("Printing completed successfully");
														}}
														content={() => UserRef}
													/>
													{!user.student?.fee_inscription?.paid ? (
														<button
															type="button"
															aria-label="Pay the inscription fee"
															data-title="Pay the inscription fee"
															onClick={(event) => {
																event.stopPropagation();
																setInfo("fees");
															}}
															className="justify-center text-danger transition duration-150 ease-in-out bg-canvas rounded-full shadow-md hover:shadow-lg w-8 h-8 flex items-center"
														>
															<i className="fa-solid fa-dollar" />
														</button>
													) : (
														<div
															data-title="Inscription fee is paid"
															className="justify-center text-success transition duration-150 ease-in-out bg-canvas rounded-full shadow-md hover:shadow-lg w-8 h-8 flex items-center"
														>
															<i className="fa-solid fa-check" />
														</div>
													)}
												</div>
												<p className="break-all">
													<i className="fa-solid fa-envelope me-2" />
													{user.email}
												</p>
												<p>
													<i className="fa-solid fa-phone me-2" />
													{Array.isArray(user.phone_numbers)
														? user.phone_numbers
																.map((p) => (typeof p === "string" ? p : p?.value))
																.filter(Boolean)
																.join(", ")
														: user.phone_numbers}
												</p>
												{user.role === "student" && (
													<p>
														<i className="fa-solid fa-layer-group me-2" />
														{user.student?.level?.year} {user.student?.level?.education}{" "}
														{user.student?.level?.specialty}
													</p>
												)}
											</div>
										</div>
									</div>

									<div className="flex flex-row flex-auto w-full items-center justify-between rounded-md border border-border bg-canvas/60 p-3">
										<div>
											<h6 className="text-[11px] font-medium text-muted">{t("kpiFinancialBalance")}</h6>
											<h6
												className={`font-mono-num text-base font-bold ${
													user.wallet?.balance > 0
														? "text-emerald-600 dark:text-emerald-400"
														: user.wallet?.balance === 0
															? "text-amber-600 dark:text-amber-400"
															: "text-red-600 dark:text-red-400"
												}`}
											>
												{user.wallet?.balance ?? 0}.00 DA
											</h6>
										</div>
										{(user.wallet?.balance ?? 0) >= 0 && (
											<div className="flex gap-1.5">
												<button
													type="button"
													onClick={(event) => {
														event.preventDefault();
														setOption("deposit");
													}}
													className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-surface text-foreground transition-colors hover:bg-surface-elevated"
													aria-label="Deposit"
												>
													<i className="fa-solid fa-plus text-xs" />
												</button>
												<button
													type="button"
													onClick={(event) => {
														event.preventDefault();
														setOption("withdraw");
													}}
													className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-surface text-foreground transition-colors hover:bg-surface-elevated"
													aria-label="Withdraw"
												>
													<i className="fa-solid fa-minus text-xs" />
												</button>
											</div>
										)}
									</div>
								</div>
								<div className="hidden">
									<div className="flex flex-col w-full gap-4" ref={UserRef}>
										<UserPrint user={user} />
									</div>
								</div>
							</>
						) : (
							<p>No user selected</p>
						)}
					</div>
				</div>
			</div>
		</>
	);
}
