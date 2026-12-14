import { useEffect, useRef, useState } from "react";
import { useAtomValue } from "jotai";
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
				title="Inscription Fee"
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
				title="Student Form"
				subtitle="Register a new student account"
				onClose={() => hide()}
			>
				<StudentForm action="add" data={user?.student} hide={hide} />
			</Dialog>

			<Dialog
				open={option !== ""}
				size="md"
				title={option === "deposit" ? "Wallet Deposit" : "Wallet Withdraw"}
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
				title="Student's Info"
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
				<h2 className="font-display text-lg font-semibold text-foreground">Students</h2>
				<ActionButton type="button" size="sm" dataLabel="student-register" onClick={showForm}>
					<i className="fa-solid fa-plus" aria-hidden="true" />
					<span>Register</span>
				</ActionButton>
			</div>

			{usersError || userError ? (
				<div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-danger/30 bg-danger/10 p-3">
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
						Retry
					</ActionButton>
				</div>
			) : null}

			<div className="grid w-full grid-cols-1 gap-4 md:grid-cols-3">
				<div className="rounded-xl border border-border bg-surface p-4 shadow-2xs md:col-span-2">
					{selectedUserId ? (
						userLoading && !user?.id ? (
							<DetailSkeleton variant="modal" />
						) : (
							<>
								<div className="mb-4 flex flex-wrap items-center justify-between gap-2">
									<h3 className="font-display text-sm font-semibold text-foreground">Groups</h3>
									<ActionButton type="button" size="sm" dataLabel="student-register-group" onClick={showInfo}>
										<i className="fa-solid fa-plus" aria-hidden="true" />
										<span>Register new group</span>
									</ActionButton>
								</div>
								<SafeBoundary>
									<Checkouts getUser={reloadUser} student={user?.student} />
								</SafeBoundary>
							</>
						)
					) : (
						<EmptyState
							title="No student selected"
							description="Select a student from the right panel to manage groups and checkouts."
						/>
					)}
				</div>

				<div className="rounded-xl border border-border bg-surface p-4 shadow-2xs">
					<div className="mb-3 flex flex-col">
						<SelectOption
							dataLabel="student-selector"
							placeholder={usersLoading ? "Loading students..." : "Select student..."}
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

					<div className="sticky top-0 rounded-lg">
						{selectedUserId && userLoading && !user?.id ? (
							<DetailSkeleton variant="sidebar" />
						) : selectedUserId && user?.id ? (
							<>
								<div className="flex w-full flex-col gap-4">
									<div className="flex w-full flex-col items-center gap-4">
										<div className="relative aspect-square w-28 overflow-hidden rounded-xl border border-border bg-surface-elevated shadow-2xs">
											{avatarUrl && !avatarError ? (
												<img
													className="h-full w-full object-cover"
													src={avatarUrl}
													alt={user.firstname || "Student avatar"}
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
														title="Pay the inscription fee"
														aria-label="Pay the inscription fee"
														dataLabel="student-pay-inscription-fee"
														onClick={() => setInfo("fees")}
													>
														<i className="fa-solid fa-dollar" aria-hidden="true" />
													</IconButton>
												) : (
													<span
														title="Inscription fee is paid"
														aria-label="Inscription fee is paid"
														className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-success/30 bg-success/10 leading-none text-success"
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
													title="Delete student"
													aria-label="Delete student"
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

									<div className="flex w-full flex-row items-center justify-between gap-3 rounded-lg border border-border bg-surface-elevated p-3">
										<div>
											<p className="text-xs font-medium text-muted">To be paid price</p>
											<p
												className={`font-mono-num mt-0.5 text-base font-bold ${
													(user.wallet?.balance ?? 0) > 0
														? "text-success"
														: (user.wallet?.balance ?? 0) === 0
															? "text-warning"
															: "text-danger"
												}`}
											>
												{user.wallet?.balance ?? 0}.00 DA
											</p>
										</div>
										{(user.wallet?.balance ?? 0) >= 0 ? (
											<div className="flex shrink-0 flex-col gap-1.5">
												<IconButton
													tone="primary"
													size="md"
													title="Deposit"
													aria-label="Deposit"
													onClick={() => setOption("deposit")}
												>
													<i className="fa-solid fa-plus" aria-hidden="true" />
												</IconButton>
												<IconButton
													tone="warning"
													size="md"
													title="Withdraw"
													aria-label="Withdraw"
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
							<p className="py-6 text-center text-sm text-muted">No user selected</p>
						)}
					</div>
				</div>
			</div>
		</SafeBoundary>
	);
}
