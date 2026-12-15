import { useEffect, useRef, useState } from "react";
import { useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";
import { activeSchoolIdAtom } from "@/config/tenantAtoms.js";
import { SelectOption } from "@/Components/Dropdowns/SelectOption";
import { WalletReceipt } from "@/Components/Receipts/WalletReceipt";
import {
	ActionButton,
	DetailSkeleton,
	FormErrorBanner,
	SafeBoundary,
} from "@/Components/Resilience";
import { Dialog } from "@/Components/UI/Dialog";
import { EmptyState, IconButton } from "@/Components/UI/Primitives";
import { useDeleteUser, useUserDetail, useUsersQuery } from "@/hooks/useUsers.js";
import { InfoStudent } from "@/Management/Users/Students/InfoStudent";
import { StudentForm } from "@/Management/Users/Students/StudentForm";
import { Checkouts } from "@/Management/Users/Users/Checkouts";
import { Fees } from "@/Management/Users/Users/Fees";
import { getFileUrl } from "@/services/files.js";
import { formatCurrency } from "@/utils/i18nDynamic.js";
import { UserPrint } from "../Users/UserPrint";

function formatPhones(raw) {
	if (Array.isArray(raw)) {
		return raw
			.map((p) => (typeof p === "string" ? p : p?.value))
			.filter(Boolean)
			.join(", ");
	}
	return raw || "";
}

export function CardStudents() {
	const { t } = useTranslation();
	const userRef = useRef(null);
	const activeSchoolId = useAtomValue(activeSchoolIdAtom);
	const [selectedUserId, setSelectedUserId] = useState(null);
	const [currentPage, setCurrentPage] = useState(1);
	const [perPage] = useState("5");
	const [userSearch, setUserSearch] = useState("");
	const [option, setOption] = useState("");
	const [info, setInfo] = useState("none");
	const [step, setStep] = useState(false);
	const [form, setForm] = useState(false);
	const [avatarError, setAvatarError] = useState(false);

	useEffect(() => {
		setSelectedUserId(null);
		setStep(false);
		setInfo("none");
		setOption("");
	}, [activeSchoolId]);

	const {
		users,
		totalPages,
		isLoading: usersLoading,
		error: usersError,
		reload: reloadUsers,
	} = useUsersQuery({
		page: currentPage,
		sortBy: "created_at",
		sortDirection: "desc",
		perPage,
		search: userSearch,
		role: "student",
	});

	const {
		user,
		isLoading: userLoading,
		error: userError,
		reload: reloadUser,
	} = useUserDetail(selectedUserId);

	const { deleteUser, deletingId } = useDeleteUser();

	const showInfo = () => setStep("register");
	const showForm = () => setForm(true);
	const hide = (userId = null) => {
		if (userId) setSelectedUserId(userId);
		setForm(false);
	};
	const hideInfo = () => {
		setStep(false);
		if (selectedUserId) reloadUser();
	};

	const handleDeleteSelected = async () => {
		if (!user?.id || deletingId === user.id) return;
		await deleteUser(user.id);
		setSelectedUserId(null);
		reloadUsers();
	};

	const avatarUrl = getFileUrl(user?.profile_picture?.url);
	const phoneDisplay = formatPhones(user?.phone_numbers);

	return (
		<SafeBoundary>
			<Dialog
				open={info === "fees"}
				size="md"
				title={t("inscriptionFee")}
				closeLabel={t("close")}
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
				open={form}
				size="md"
				title={t("studentForm")}
				subtitle={t("studentFormAddSub")}
				closeLabel={t("close")}
				onClose={() => hide()}
			>
				<StudentForm action="add" data={user?.student} hide={hide} />
			</Dialog>

			<Dialog
				open={option !== ""}
				size="md"
				title={option === "deposit" ? t("walletDeposit") : t("walletWithdraw")}
				closeLabel={t("close")}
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
				title={t("studentInfoTitle")}
				closeLabel={t("close")}
				onClose={hideInfo}
			>
				<InfoStudent
					student={user?.student}
					hide={hideInfo}
					step={step}
					setStep={setStep}
				/>
			</Dialog>

			<div className="mb-4 flex flex-wrap items-center justify-between gap-3">
				<h2 className="font-display text-lg font-semibold text-foreground">{t("navStudents")}</h2>
				<ActionButton type="button" size="sm" dataLabel="student-register" onClick={showForm}>
					<i className="fa-solid fa-plus" aria-hidden="true" />
					<span>{t("registerAction")}</span>
				</ActionButton>
			</div>

			{usersError || userError ? (
				<div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-[20px] border border-danger/30 bg-danger/10 p-3.5">
					<FormErrorBanner
						message={usersError || userError}
						className="flex-1 border-0 bg-transparent p-0"
					/>
					<ActionButton
						type="button"
						variant="secondary"
						size="sm"
						onClick={() => {
							if (usersError) reloadUsers();
							if (userError && selectedUserId) reloadUser();
						}}
					>
						{t("commonRetry")}
					</ActionButton>
				</div>
			) : null}

			<div className="grid w-full grid-cols-1 gap-4 md:grid-cols-3 md:items-start">
				<div className="md:col-span-2">
					{selectedUserId ? (
						userLoading && !user?.id ? (
							<div className="rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5">
								<DetailSkeleton variant="modal" />
							</div>
						) : (
							<SafeBoundary>
								<Checkouts
									title={t("groupsTitle")}
									headerActions={
										<ActionButton type="button" size="sm" dataLabel="student-register-group" onClick={showInfo}>
											<i className="fa-solid fa-plus" aria-hidden="true" />
											<span>{t("registerNewGroup")}</span>
										</ActionButton>
									}
									getUser={reloadUser}
									student={user?.student}
								/>
							</SafeBoundary>
						)
					) : (
						<EmptyState
							title={t("noStudentSelected")}
							description={t("noStudentSelectedDesc")}
						/>
					)}
				</div>

				<div className="rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5">
					<div className="mb-3 flex flex-col">
						<SelectOption
							dataLabel="student-selector"
							placeholder={usersLoading ? t("loadingStudents") : t("selectStudentPlaceholder")}
							onChange={(opt) => {
								setAvatarError(false);
								setSelectedUserId(opt?.id || null);
							}}
							data={users}
							page={currentPage}
							setPage={setCurrentPage}
							withPagination
							setSearch={setUserSearch}
							lastPage={totalPages}
						/>
					</div>

					<div className="sticky top-0 rounded-[20px]">
						{selectedUserId && userLoading && !user?.id ? (
							<DetailSkeleton variant="sidebar" />
						) : selectedUserId && user?.id ? (
							<>
								<div className="flex w-full flex-col gap-4">
									<div className="flex w-full flex-col items-center gap-4">
										<div className="relative aspect-square w-28 overflow-hidden rounded-[24px] border border-md-outline-variant bg-md-surface-low">
											{avatarUrl && !avatarError ? (
												<img
													className="h-full w-full object-cover"
													src={avatarUrl}
													alt={user.firstname || t("studentAvatarAlt")}
													onError={() => setAvatarError(true)}
												/>
											) : (
												<div className="flex h-full w-full items-center justify-center text-muted">
													<i className="fa-solid fa-user text-3xl" aria-hidden="true" />
												</div>
											)}
										</div>

										<div className="flex w-full flex-col gap-1.5 text-sm text-foreground">
											<div className="flex flex-row items-center gap-2">
												<h3 className="font-display min-w-0 flex-1 truncate text-base font-semibold capitalize text-foreground">
													{user.firstname} {user.lastname}
												</h3>
												{!user.student?.fee_inscription ||
												!user.student?.fee_inscription?.paid ? (
													<IconButton
														tone="danger"
														size="md"
														title={t("payInscriptionFee")}
														aria-label={t("payInscriptionFee")}
														dataLabel="student-pay-inscription-fee"
														onClick={() => setInfo("fees")}
													>
														<i className="fa-solid fa-dollar" aria-hidden="true" />
													</IconButton>
												) : (
													<span
														title={t("inscriptionFeePaid")}
														aria-label={t("inscriptionFeePaid")}
														className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-success/30 bg-success/10 leading-none text-success"
													>
														<i className="fa-solid fa-check" aria-hidden="true" />
													</span>
												)}
												<IconButton
													tone="danger"
													size="md"
													loading={deletingId === user.id}
													disabled={deletingId === user.id}
													onClick={handleDeleteSelected}
													title={t("deleteStudent")}
													aria-label={t("deleteStudent")}
												>
													<i className="fa-solid fa-trash" aria-hidden="true" />
												</IconButton>
											</div>
											<p className="flex items-center gap-2 truncate text-xs text-muted">
												<i className="fa-solid fa-envelope w-3.5 shrink-0 text-center" aria-hidden="true" />
												<span className="truncate">{user.email}</span>
											</p>
											{phoneDisplay ? (
												<p className="flex items-center gap-2 text-xs text-muted">
													<i className="fa-solid fa-phone w-3.5 shrink-0 text-center" aria-hidden="true" />
													<span className="font-mono-num">{phoneDisplay}</span>
												</p>
											) : null}
											{user.role === "student" ? (
												<p className="flex items-center gap-2 text-xs text-muted">
													<i className="fa-solid fa-layer-group w-3.5 shrink-0 text-center" aria-hidden="true" />
													<span>
														{[
															user.student?.level?.year,
															user.student?.level?.education,
															user.student?.level?.specialty,
														]
															.filter(Boolean)
															.join(" ")}
													</span>
												</p>
											) : null}
										</div>
									</div>

									<div className="flex w-full flex-row items-center justify-between gap-3 border-t border-md-outline-variant pt-4">
										<div>
											<p className="text-xs font-medium text-muted">{t("toBePaidPrice")}</p>
											<p
												className={`font-mono-num mt-0.5 text-base font-bold ${
													(user.wallet?.balance ?? 0) > 0
														? "text-success"
														: (user.wallet?.balance ?? 0) === 0
															? "text-warning"
															: "text-danger"
												}`}
											>
												{formatCurrency(user.wallet?.balance ?? 0, "DZD")}
											</p>
										</div>
										{(user.wallet?.balance ?? 0) >= 0 ? (
											<div className="flex shrink-0 flex-col gap-1.5">
												<IconButton
													tone="primary"
													size="md"
													title={t("deposit")}
													aria-label={t("deposit")}
													onClick={() => setOption("deposit")}
												>
													<i className="fa-solid fa-plus" aria-hidden="true" />
												</IconButton>
												<IconButton
													tone="warning"
													size="md"
													title={t("withdraw")}
													aria-label={t("withdraw")}
													onClick={() => setOption("withdraw")}
												>
													<i className="fa-solid fa-minus" aria-hidden="true" />
												</IconButton>
											</div>
										) : null}
									</div>
								</div>

								<div className="hidden">
									<div className="flex w-full flex-col gap-4" ref={userRef}>
										<UserPrint user={user} />
									</div>
								</div>
							</>
						) : (
							<p className="py-6 text-center text-sm text-muted">{t("noUserSelected")}</p>
						)}
					</div>
				</div>
			</div>
		</SafeBoundary>
	);
}
