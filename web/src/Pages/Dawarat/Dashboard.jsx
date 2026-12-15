import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ReactToPrint } from "@/Components/ReactToPrint";
import { Dialog } from "@/Components/UI/Dialog";
import { Fees } from "@/Management/Users/Users/Fees";
import { WalletReceipt } from "@/Components/Receipts/WalletReceipt";
import { InfoStudent } from "@/Management/Users/Students/InfoStudent";
import { StudentForm } from "@/Management/Users/Students/StudentForm";
import { MinimalTickets } from "./Tickets/MinimalTickets";
import { DawaratPayoutsPanel } from "./Dawarat/InfoDawarat";
import { SelectOption } from "@/Components/Dropdowns/SelectOption";
import { UserPrint } from "@/Management/Users/Users/UserPrint";
import { TicketForm } from "./Tickets/TicketForm";
import { fetchAllDawarats } from "@/services/dawarat.js";
import { useUsersQuery, useUser } from "@/hooks/useUsers.js";
import { getFileUrl } from "@/services/files.js";
import { notifySuccess } from "@/utils/feedback.js";
import { formatCurrency } from "@/utils/i18nDynamic.js";
import { ActionButton, DetailSkeleton, FormErrorBanner, SafeBoundary } from "@/Components/Resilience";
import { IconButton, StatusBadge } from "@/Components/UI/Primitives";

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
	const [workshops, setWorkshops] = useState([]);

	const loadWorkshops = useCallback(async () => {
		try {
			const res = await fetchAllDawarats({ perPage: 6 });
			setWorkshops(Array.isArray(res?.data) ? res.data : []);
		} catch {
			// Non-blocking overview strip
		}
	}, []);

	useEffect(() => {
		loadWorkshops();
	}, [loadWorkshops]);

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

	const receiptTitle =
		option === "deposit"
			? t("depositReceipt")
			: option === "withdraw"
				? t("withdrawReceipt")
				: t("receipt");

	return (
		<>
			<Dialog
				open={info === "fees"}
				size="md"
				closeLabel={t("close")}
				title={t("inscriptionFees")}
				onClose={() => {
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
			</Dialog>

			<Dialog
				open={showTicketForm}
				size="lg"
				closeLabel={t("close")}
				title={t("createTicket")}
				onClose={() => setShowTicketForm(false)}
			>
				<TicketForm
					action="add"
					hide={() => {
						setShowTicketForm(false);
						loadWorkshops();
						if (selectedUserId) reloadUser();
					}}
				/>
			</Dialog>

			<Dialog
				open={showStudentForm}
				size="lg"
				closeLabel={t("close")}
				title={t("studentForm")}
				onClose={() => setShowStudentForm(false)}
			>
				<StudentForm action="add" data={user?.student} hide={hide} />
			</Dialog>

			<Dialog
				open={option !== ""}
				size="md"
				closeLabel={t("close")}
				title={receiptTitle}
				onClose={() => {
					reloadUser();
					setOption("");
				}}
			>
				<WalletReceipt
					user={user}
					hide={() => {
						reloadUser();
						setOption("");
					}}
					option={option}
				/>
			</Dialog>

			<Dialog
				open={Boolean(step)}
				size="xl"
				fixedHeight
				closeLabel={t("close")}
				title={t("studentInfo")}
				onClose={hideInfo}
			>
				<InfoStudent student={user?.student} hide={hideInfo} step={step} setStep={setStep} />
			</Dialog>

			<div className="flex flex-col gap-6">
				{workshops.length > 0 ? (
					<div className="rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5">
						<div className="mb-3 flex flex-wrap items-center justify-between gap-2">
							<div className="flex flex-wrap items-center gap-2">
								<h4 className="font-display text-base font-semibold text-foreground">
									{t("liveWorkshopAvailability")}
								</h4>
								<StatusBadge tone="primary">{t("oneTimeWorkshopEvent")}</StatusBadge>
							</div>
							<p className="text-xs text-muted">{t("liveWorkshopAvailabilitySub")}</p>
						</div>
						<div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
							{workshops.map((w) => {
								const cap = Number(w.capacity ?? 0);
								const active =
									w.tickets_count != null
										? Number(w.tickets_count)
										: (w.tickets?.filter((tk) => tk.status !== "canceled").length ?? 0);
								const remaining =
									w.remaining_places != null
										? Number(w.remaining_places)
										: Math.max(0, cap - active);
								const tone = remaining > 5 ? "success" : remaining > 0 ? "warning" : "danger";
								return (
									<div
										key={w.id}
										className="flex flex-col justify-between gap-2 rounded-[20px] border border-md-outline-variant bg-md-surface-low p-3.5"
									>
										<div className="min-w-0">
											<p className="truncate text-sm font-semibold text-foreground">
												{[w.module, w.name].filter(Boolean).join(" — ") || t("dawarat")}
											</p>
											<p className="truncate text-xs text-muted">
												{w.teacher?.user?.firstname} {w.teacher?.user?.lastname}
											</p>
										</div>
										<div className="flex flex-wrap items-center justify-between gap-2">
											<StatusBadge tone="neutral">
												<span className="font-mono-num">
													{t("sessionsUnit", { count: Number(w.nb_session ?? 0) })}
												</span>
											</StatusBadge>
											<StatusBadge tone={tone}>
												<span className="font-mono-num">
													{t("availablePlaces")}: {remaining} / {cap}
												</span>
											</StatusBadge>
										</div>
									</div>
								);
							})}
						</div>
					</div>
				) : null}

				<div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
					<div className="rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5 lg:col-span-8">
						<div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-md-outline-variant pb-3">
							<div>
								<div className="flex flex-wrap items-center gap-2">
									<h4 className="font-display text-base font-semibold text-foreground">{t("dawaratTickets")}</h4>
									<StatusBadge tone="primary">{t("oneTimeWorkshopBadge")}</StatusBadge>
								</div>
								<p className="text-xs text-muted">{t("dawaratTicketsSub")}</p>
							</div>
							<ActionButton
								type="button"
								variant="primary"
								size="sm"
								onClick={() => setShowTicketForm(true)}
							>
								<i className="fa-solid fa-plus inline-flex items-center justify-center text-xs leading-none" aria-hidden="true" />
								<span>{t("newTicket")}</span>
							</ActionButton>
						</div>
						<SafeBoundary variant="section" title={t("ticketsError")}>
							{selectedUserId && (isLoadingUser || user?.id) ? (
								<MinimalTickets
									user={user}
									loading={Boolean(isLoadingUser && !user?.id)}
									onRefresh={() => {
										reloadUser();
										loadWorkshops();
									}}
								/>
							) : (
								<p className="py-12 text-center text-sm text-muted">
									{t("selectStudentForTicketsHint")}
								</p>
							)}
						</SafeBoundary>
					</div>

					<div className="rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5 lg:col-span-4">
						<div className="mb-4 flex flex-row items-center justify-between gap-2">
							<div className="min-w-0 flex-1">
								<SelectOption
									placeholder={t("selectStudent")}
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
							<IconButton
								tone="primary"
								size="lg"
								aria-label={t("addStudent")}
								title={t("addStudent")}
								onClick={() => setShowStudentForm(true)}
							>
								<i className="fa-solid fa-plus" aria-hidden="true" />
							</IconButton>
						</div>

						{usersError ? (
							<div className="mb-3 flex flex-wrap items-center justify-between gap-2">
								<FormErrorBanner message={usersError} className="flex-1" />
								<ActionButton type="button" variant="secondary" onClick={reloadUsers}>
									{t("commonRetry")}
								</ActionButton>
							</div>
						) : null}

						<div className="sticky top-0 pt-1">
							{selectedUserId && isLoadingUser && !user?.id ? (
								<DetailSkeleton variant="sidebar" />
							) : selectedUserId && userError ? (
								<div className="flex flex-wrap items-center justify-between gap-2">
									<FormErrorBanner message={userError} className="flex-1" />
									<ActionButton type="button" variant="secondary" onClick={reloadUser}>
										{t("commonRetry")}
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
															className="w-full aspect-square rounded-[20px] border border-md-outline-variant object-cover cursor-pointer"
															src={avatarUrl}
															alt={user.firstname || t("userAvatarAlt")}
															onError={() => setAvatarFailed(true)}
														/>
													) : (
														<div className="w-full aspect-square rounded-[20px] border border-md-outline-variant bg-md-surface-container flex items-center justify-center text-muted">
															<i className="fa-solid fa-user text-3xl" />
														</div>
													)}
												</div>

												<div className="flex w-full flex-col gap-1.5 text-sm text-foreground">
													<div className="flex flex-wrap items-center gap-2 font-medium text-foreground capitalize">
														<h6 className="min-w-0 flex-1 truncate text-sm font-semibold">{user.firstname}</h6>
														<ReactToPrint
															trigger={() => (
																<IconButton
																	tone="neutral"
																	size="md"
																	aria-label={t("printStudentSummary")}
																	title={t("printStudentSummary")}
																>
																	<i className="fa-solid fa-print" aria-hidden="true" />
																</IconButton>
															)}
															onAfterPrint={() => {
																notifySuccess(t("printingCompleted"));
															}}
															content={() => UserRef}
														/>
														{!user.student?.fee_inscription?.paid ? (
															<IconButton
																tone="danger"
																size="md"
																className="rounded-full"
																aria-label={t("payInscriptionFee")}
																title={t("payInscriptionFee")}
																data-title={t("payInscriptionFee")}
																onClick={(event) => {
																	event.stopPropagation();
																	setInfo("fees");
																}}
															>
																<i className="fa-solid fa-dollar" aria-hidden="true" />
															</IconButton>
														) : (
															<span
																data-title={t("inscriptionFeePaid")}
																title={t("inscriptionFeePaid")}
																className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-success/30 bg-success/10 text-xs text-success leading-none"
															>
																<i className="fa-solid fa-check" aria-hidden="true" />
															</span>
														)}
													</div>
													<p className="flex items-start gap-2 break-all text-xs text-muted">
														<i className="fa-solid fa-envelope mt-0.5 inline-flex w-4 shrink-0 items-center justify-center leading-none" aria-hidden="true" />
														<span>{user.email}</span>
													</p>
													<p className="flex items-start gap-2 text-xs text-muted">
														<i className="fa-solid fa-phone mt-0.5 inline-flex w-4 shrink-0 items-center justify-center leading-none" aria-hidden="true" />
														<span>
															{Array.isArray(user.phone_numbers)
																? user.phone_numbers
																		.map((p) => (typeof p === "string" ? p : p?.value))
																		.filter(Boolean)
																		.join(", ")
																: user.phone_numbers}
														</span>
													</p>
													{user.role === "student" && (
														<p className="flex items-start gap-2 text-xs text-muted">
															<i className="fa-solid fa-layer-group mt-0.5 inline-flex w-4 shrink-0 items-center justify-center leading-none" aria-hidden="true" />
															<span>
																{user.student?.level?.year} {user.student?.level?.education}{" "}
																{user.student?.level?.specialty}
															</span>
														</p>
													)}
												</div>
											</div>
										</div>

										<div className="flex w-full flex-auto flex-row items-center justify-between border-t border-md-outline-variant pt-4">
											<div>
												<h6 className="text-xs font-medium text-muted">{t("kpiFinancialBalance")}</h6>
												<h6
													className={`font-mono-num text-base font-bold ${
														user.wallet?.balance > 0
															? "text-emerald-600 dark:text-emerald-400"
															: user.wallet?.balance === 0
																? "text-amber-600 dark:text-amber-400"
																: "text-red-600 dark:text-red-400"
													}`}
												>
													{formatCurrency(user.wallet?.balance ?? 0, "DZD")}
												</h6>
											</div>
											{(user.wallet?.balance ?? 0) >= 0 && (
												<div className="flex items-center gap-1.5">
													<IconButton
														tone="neutral"
														size="md"
														aria-label={t("deposit")}
														title={t("deposit")}
														onClick={(event) => {
															event.preventDefault();
															setOption("deposit");
														}}
													>
														<i className="fa-solid fa-plus" aria-hidden="true" />
													</IconButton>
													<IconButton
														tone="neutral"
														size="md"
														aria-label={t("withdraw")}
														title={t("withdraw")}
														onClick={(event) => {
															event.preventDefault();
															setOption("withdraw");
														}}
													>
														<i className="fa-solid fa-minus" aria-hidden="true" />
													</IconButton>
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
								<p className="py-6 text-center text-xs text-muted">{t("noUserSelected")}</p>
							)}
						</div>
					</div>
				</div>

				<SafeBoundary variant="section" title={t("dawaratTeacherPayouts")}>
					<div className="rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5">
						<DawaratPayoutsPanel onSettled={loadWorkshops} />
					</div>
				</SafeBoundary>
			</div>
		</>
	);
}
