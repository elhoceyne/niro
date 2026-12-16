import { useEffect, useMemo, useRef, useState } from "react";
import { useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";
import { activeSchoolIdAtom } from "@/config/tenantAtoms.js";
import { WalletReceipt } from "@/Components/Receipts/WalletReceipt";
import {
	ActionButton,
	DetailSkeleton,
	FormErrorBanner,
	SafeBoundary,
} from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import { IconButton, StatusBadge } from "@/Components/UI/Primitives";
import { useDeleteUser, useUserDetail, useUsersQuery } from "@/hooks/useUsers.js";
import { extractApiErrors } from "@/config/axios.js";
import { InfoStudent } from "@/Management/Users/Students/InfoStudent";
import { StudentForm } from "@/Management/Users/Students/StudentForm";
import { Checkouts } from "@/Management/Users/Users/Checkouts";
import { Fees } from "@/Management/Users/Users/Fees";
import { getFileUrl } from "@/services/files.js";
import { activateStudentAccount } from "@/services/principalDesk.js";
import { notifyError, notifySuccess } from "@/utils/feedback.js";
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

function getStudentLevel(student) {
	return [
		student?.level?.year,
		student?.level?.education,
		student?.level?.specialty,
	]
		.filter(Boolean)
		.join(" ");
}

export function CardStudents() {
	const { t } = useTranslation();
	const userRef = useRef(null);
	const activeSchoolId = useAtomValue(activeSchoolIdAtom);
	const [selectedUserId, setSelectedUserId] = useState(null);
	const [currentPage, setCurrentPage] = useState(1);
	const [perPage] = useState("10");
	const [userSearch, setUserSearch] = useState("");
	const [sortBy, setSortBy] = useState("created_at");
	const [sortDirection, setSortDirection] = useState("desc");
	const [info, setInfo] = useState("none");
	const [option, setOption] = useState("");
	const [step, setStep] = useState(false);
	const [form, setForm] = useState(false);
	const [avatarError, setAvatarError] = useState(false);
	const [activatingId, setActivatingId] = useState(null);

	useEffect(() => {
		setSelectedUserId(null);
		setCurrentPage(1);
		setStep(false);
		setOption("");
	}, [activeSchoolId]);

	const {
		users,
		totalPages,
		isLoading: usersLoading,
		error: usersError,
		reload: reloadUsers,
	} = useUsersQuery(
		{
			page: currentPage,
			sortBy,
			sortDirection,
			perPage,
			search: userSearch,
			role: "student",
		},
		{ isolated: true }
	);

	// Automatically focus first loaded student so the page never shows an empty void
	useEffect(() => {
		if (usersLoading) return;
		const list = Array.isArray(users) ? users : [];
		if (list.length === 0) return;
		if (!selectedUserId) {
			setSelectedUserId(list[0].id);
		}
	}, [users, usersLoading, selectedUserId]);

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
		reloadUsers();
	};
	const hideInfo = () => {
		setStep(false);
		if (selectedUserId) reloadUser();
	};

	const handleActivate = async (studentId) => {
		if (!studentId || activatingId === studentId) return;
		setActivatingId(studentId);
		try {
			await activateStudentAccount(studentId);
			notifySuccess(
				t("studentActivatedSuccess", { defaultValue: "Student account activated." })
			);
			await Promise.all([reloadUsers(), selectedUserId ? reloadUser() : Promise.resolve()]);
		} catch (err) {
			notifyError(extractApiErrors(err).message);
		} finally {
			setActivatingId(null);
		}
	};

	const handleDelete = async (targetId) => {
		if (!targetId || deletingId === targetId) return;
		const res = await deleteUser(targetId);
		if (!res?.success) return;
		if (String(selectedUserId) === String(targetId)) {
			setSelectedUserId(null);
		}
		reloadUsers();
	};

	const handleSort = (colKey) => {
		if (sortBy === colKey) {
			setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
			return;
		}
		setSortBy(colKey);
		setSortDirection("asc");
	};

	const columns = useMemo(
		() => [
			{
				key: "firstname",
				header: t("colName"),
				sortable: true,
				cellClassName: "font-medium",
				render: (row) => (
					<div className="min-w-0">
						<div className="truncate font-semibold capitalize text-foreground">
							{row.firstname} {row.lastname}
						</div>
						<div className="truncate text-xs text-muted">{row.email}</div>
					</div>
				),
			},
			{
				key: "phone",
				header: t("phone"),
				mono: true,
				cellClassName: "text-xs text-muted",
				render: (row) => formatPhones(row.phone_numbers) || "—",
			},
			{
				key: "level",
				header: t("level"),
				cellClassName: "text-xs text-muted",
				render: (row) => getStudentLevel(row.student) || "—",
			},
			{
				key: "wallet",
				header: t("walletBalance"),
				mono: true,
				render: (row) => {
					const balance = Number(row.wallet?.balance ?? 0);
					return (
						<StatusBadge tone={balance > 0 ? "success" : balance < 0 ? "danger" : "neutral"}>
							{formatCurrency(balance, "DZD")}
						</StatusBadge>
					);
				},
			},
			{
				key: "inscription",
				header: t("inscriptionFee"),
				render: (row) => {
					const paid = Boolean(row.student?.fee_inscription?.paid);
					return (
						<StatusBadge tone={paid ? "success" : "warning"}>
							{paid ? t("paid") : t("unpaid")}
						</StatusBadge>
					);
				},
			},
			{
				key: "account_status",
				header: t("studentAccountStatus", { defaultValue: "Account" }),
				render: (row) => {
					const isActivated = Boolean(row.email_verified_at);
					return (
						<StatusBadge
							tone={isActivated ? "success" : "warning"}
							data-label={`student-status-badge-${row.id}`}
						>
							{isActivated
								? t("accountActive", { defaultValue: "Activated" })
								: t("accountPending", { defaultValue: "Pending Activation" })}
						</StatusBadge>
					);
				},
			},
			{
				key: "actions",
				header: t("commonActions"),
				type: "actions",
				align: "end",
				skeletonActions: 3,
				render: (row) => {
					const isDeleting = deletingId === row.id;
					const studentId = row.student?.id;
					const isActivated = Boolean(row.email_verified_at);
					return (
						<>
							{!isActivated && studentId ? (
								<IconButton
									tone="success"
									size="md"
									loading={activatingId === studentId}
									disabled={activatingId !== null || deletingId !== null}
									aria-label={t("activateAccount", { defaultValue: "Activate" })}
									dataLabel={`student-activate-${row.id}`}
									onClick={(e) => {
										e.stopPropagation();
										handleActivate(studentId);
									}}
								>
									<i className="fa-solid fa-user-check" aria-hidden="true" />
								</IconButton>
							) : null}
							<IconButton
								tone="primary"
								size="md"
								aria-label={t("viewDetails")}
								dataLabel={`student-select-${row.id}`}
								onClick={(e) => {
									e.stopPropagation();
									setAvatarError(false);
									setSelectedUserId(row.id);
								}}
							>
								<i className="fa-solid fa-eye" aria-hidden="true" />
							</IconButton>
							<IconButton
								tone="danger"
								size="md"
								loading={isDeleting}
								disabled={deletingId !== null}
								dataLabel={`student-delete-${row.id}`}
								onClick={(e) => {
									e.stopPropagation();
									handleDelete(row.id);
								}}
								aria-label={t("deleteStudent")}
							>
								<i className="fa-solid fa-trash" aria-hidden="true" />
							</IconButton>
						</>
					);
				},
			},
		],
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[activatingId, deletingId, t]
	);

	const avatarUrl = getFileUrl(user?.profile_picture?.url);
	const phoneDisplay = formatPhones(user?.phone_numbers);

	return (
		<SafeBoundary>
			<Dialog
				open={info === "fees"}
				size="md"
				dataLabel="student-fees-dialog"
				title={t("inscriptionFee")}
				closeLabel={t("close")}
				onClose={() => {
					reloadUser();
					reloadUsers();
					setInfo("none");
				}}
			>
				<Fees
					student={user?.student}
					hide={() => {
						reloadUser();
						reloadUsers();
						setInfo("none");
					}}
				/>
			</Dialog>

			<Dialog
				open={form}
				size="md"
				dataLabel="student-form-dialog"
				title={t("studentForm")}
				subtitle={t("studentFormAddSub")}
				closeLabel={t("close")}
				onClose={() => hide()}
			>
				<StudentForm action="add" hide={hide} />
			</Dialog>

			<Dialog
				open={option !== ""}
				size="md"
				dataLabel="student-wallet-dialog"
				title={option === "deposit" ? t("walletDeposit") : t("walletWithdraw")}
				closeLabel={t("close")}
				onClose={() => {
					reloadUser();
					reloadUsers();
					setOption("");
				}}
			>
				<WalletReceipt
					user={user}
					hide={() => {
						reloadUser();
						reloadUsers();
						setOption("");
					}}
					option={option}
				/>
			</Dialog>

			<Dialog
				open={Boolean(step)}
				size="xl"
				fixedHeight
				dataLabel="student-info-dialog"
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

			<div className="flex w-full flex-col gap-5">
				<DataTable
					dataLabel="students-table"
					title={t("navStudents")}
					subtitle={t("studentsDirectorySubtitle", { defaultValue: "Click any student row to manage groups, wallet balance, and checkouts." })}
					headerActions={
						<ActionButton type="button" size="sm" dataLabel="student-register" onClick={showForm}>
							<i className="fa-solid fa-plus" aria-hidden="true" />
							<span>{t("registerAction")}</span>
						</ActionButton>
					}
					search={userSearch}
					onSearchChange={(val) => {
						setCurrentPage(1);
						setUserSearch(val);
					}}
					searchPlaceholder={t("searchStudentsPlaceholder", { defaultValue: "Search students..." })}
					searchId="students-table-search"
					columns={columns}
					data={users ?? []}
					rowKey={(row, idx) => row.id ?? idx}
					getRowTone={(row) => (String(row.id) === String(selectedUserId) ? "selected" : "default")}
					onRowClick={(row) => {
						setAvatarError(false);
						setSelectedUserId(row.id);
					}}
					loading={usersLoading && (users?.length ?? 0) === 0}
					skeletonRows={5}
					error={usersError}
					onRetry={reloadUsers}
					retryLabel={t("commonRetry")}
					sortBy={sortBy}
					sortDirection={sortDirection}
					onSort={handleSort}
					pagination={{
						currentPage,
						totalPages: totalPages || 1,
						onPageChange: setCurrentPage,
					}}
					emptyTitle={t("noStudentsFound", { defaultValue: "No students registered yet" })}
					emptyDescription={t("noStudentsFoundDesc", { defaultValue: "Register a student to enroll them in groups and manage checkouts." })}
					emptyActionLabel={userSearch ? undefined : t("registerAction")}
					onEmptyAction={userSearch ? undefined : showForm}
				/>

				{selectedUserId ? (
					userError ? (
						<div className="flex flex-wrap items-center justify-between gap-2 rounded-[20px] border border-danger/30 bg-danger/10 p-3.5">
							<FormErrorBanner message={userError} className="flex-1 border-0 bg-transparent p-0" />
							<ActionButton type="button" variant="secondary" size="sm" onClick={reloadUser}>
								{t("commonRetry")}
							</ActionButton>
						</div>
					) : (
						<div className="grid w-full grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
							<div className="lg:col-span-8">
								{userLoading && !user?.id ? (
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
								)}
							</div>

							<div className="rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5 lg:col-span-4">
								{userLoading && !user?.id ? (
									<DetailSkeleton variant="sidebar" />
								) : user?.id ? (
									<>
										<div className="flex w-full flex-col gap-4">
											<div className="flex items-center gap-3.5">
												<div className="relative aspect-square w-16 shrink-0 overflow-hidden rounded-[18px] border border-md-outline-variant bg-md-surface-low">
													{avatarUrl && !avatarError ? (
														<img
															className="h-full w-full object-cover"
															src={avatarUrl}
															alt={user.firstname || t("studentAvatarAlt")}
															onError={() => setAvatarError(true)}
														/>
													) : (
														<div className="flex h-full w-full items-center justify-center text-muted">
															<i className="fa-solid fa-user text-xl" aria-hidden="true" />
														</div>
													)}
												</div>

												<div className="min-w-0 flex-1 space-y-1 text-sm text-foreground">
													<div className="flex items-center gap-2">
														<h3 className="font-display min-w-0 flex-1 truncate text-base font-semibold capitalize text-foreground">
															{user.firstname} {user.lastname}
														</h3>
														{!user.student?.fee_inscription || !user.student?.fee_inscription?.paid ? (
															<IconButton
																tone="danger"
																size="sm"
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
																className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-success/30 bg-success/10 leading-none text-success"
															>
																<i className="fa-solid fa-check text-xs" aria-hidden="true" />
															</span>
														)}
													</div>
													<p className="truncate text-xs text-muted">{user.email}</p>
													{phoneDisplay ? (
														<p className="font-mono-num text-xs text-muted">{phoneDisplay}</p>
													) : null}
													{getStudentLevel(user.student) ? (
														<p className="text-xs text-muted">{getStudentLevel(user.student)}</p>
													) : null}
													<div className="mt-1.5 flex flex-wrap items-center gap-2">
														<StatusBadge
															tone={user.email_verified_at ? "success" : "warning"}
															data-label="selected-student-status-badge"
														>
															{user.email_verified_at
																? t("accountActive", { defaultValue: "Activated" })
																: t("accountPending", { defaultValue: "Pending Activation" })}
														</StatusBadge>
														{!user.email_verified_at && user.student?.id ? (
															<ActionButton
																type="button"
																variant="primary"
																size="xs"
																dataLabel="student-activate-btn"
																loading={activatingId === user.student.id}
																onClick={() => handleActivate(user.student.id)}
															>
																<i className="fa-solid fa-user-check" aria-hidden="true" />
																<span>{t("activateAccount", { defaultValue: "Activate" })}</span>
															</ActionButton>
														) : null}
													</div>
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
												<div className="flex shrink-0 items-center gap-1.5">
													<IconButton
														tone="primary"
														size="md"
														aria-label={t("deposit")}
														dataLabel="student-wallet-deposit-btn"
														onClick={() => setOption("deposit")}
													>
														<i className="fa-solid fa-plus" aria-hidden="true" />
													</IconButton>
													<IconButton
														tone="warning"
														size="md"
														aria-label={t("withdraw")}
														dataLabel="student-wallet-withdraw-btn"
														onClick={() => setOption("withdraw")}
													>
														<i className="fa-solid fa-minus" aria-hidden="true" />
													</IconButton>
												</div>
											</div>
										</div>

										<div className="hidden">
											<div className="flex w-full flex-col gap-4" ref={userRef}>
												<UserPrint user={user} />
											</div>
										</div>
									</>
								) : null}
							</div>
						</div>
					)
				) : null}
			</div>
		</SafeBoundary>
	);
}
