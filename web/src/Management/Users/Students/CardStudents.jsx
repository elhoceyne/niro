import { useEffect, useRef, useState } from "react";
import { useAtomValue } from "jotai";
import { activeSchoolIdAtom } from "@/config/tenantAtoms.js";
import { FormModal } from "@/Components/Dropdowns/FormModal";
import { SelectOption } from "@/Components/Dropdowns/SelectOption";
import { WalletReceipt } from "@/Components/Receipts/WalletReceipt";
import {
	ActionButton,
	DetailSkeleton,
	FormErrorBanner,
	SafeBoundary,
	TableSkeleton,
} from "@/Components/Resilience";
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
			{info === "fees" ? (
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
			) : null}

			{form ? (
				<FormModal hide={hide} title="Student Form">
					<StudentForm action="add" data={user?.student} hide={hide} />
				</FormModal>
			) : null}

			{option !== "" ? (
				<FormModal
					hide={() => {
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
				</FormModal>
			) : null}

			{step ? (
				<FormModal hide={hideInfo} title="Student's Info">
					<InfoStudent
						student={user?.student}
						hide={hideInfo}
						step={step}
						setStep={setStep}
					/>
				</FormModal>
			) : null}

			<div className="mb-4 flex flex-row items-center justify-between">
				<h5 className="font-semibold text-foreground">Students</h5>
				<ActionButton type="button" onClick={showForm} className="font-bold uppercase">
					Register
				</ActionButton>
			</div>

			{(usersError || userError) ? (
				<div className="mb-4 flex flex-wrap items-center justify-between gap-2">
					<FormErrorBanner message={usersError || userError} className="flex-1" />
					<ActionButton
						type="button"
						variant="secondary"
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
				<div className="rounded-xl border border-border bg-surface p-4 shadow-sm md:col-span-2">
					{selectedUserId ? (
						userLoading && !user?.id ? (
							<TableSkeleton rows={4} columns={4} />
						) : (
							<>
								<div className="mb-4 flex flex-row items-center justify-between gap-2">
									<h6 className="font-semibold text-foreground">Groups</h6>
									<ActionButton
										type="button"
										onClick={showInfo}
										className="font-bold uppercase"
									>
										Register New Group
									</ActionButton>
								</div>
								<SafeBoundary>
									<Checkouts getUser={reloadUser} student={user?.student} />
								</SafeBoundary>
							</>
						)
					) : usersLoading ? (
						<TableSkeleton rows={5} columns={4} />
					) : (
						<p className="py-10 text-center text-sm text-muted">
							Select a student from the right panel to manage groups and checkouts.
						</p>
					)}
				</div>

				<div className="rounded-xl border border-border bg-surface p-3 shadow-sm">
					<div className="my-2 flex flex-col">
						<SelectOption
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

					<div className="sticky top-0 rounded-lg p-2">
						{selectedUserId && userLoading && !user?.id ? (
							<DetailSkeleton />
						) : selectedUserId && user?.id ? (
							<>
								<div className="flex w-full flex-col gap-4">
									<div className="flex w-full flex-col items-center gap-4">
										<div className="relative aspect-square w-28 overflow-hidden rounded-lg border border-border bg-surface-elevated shadow-sm">
											{avatarUrl && !avatarError ? (
												<img
													className="h-full w-full object-cover"
													src={avatarUrl}
													alt={user.firstname || "Student avatar"}
													onError={() => setAvatarError(true)}
												/>
											) : (
												<div className="flex h-full w-full items-center justify-center text-muted">
													<i className="fa-solid fa-user text-3xl" />
												</div>
											)}
										</div>

										<div className="flex w-full flex-col gap-1.5 text-sm text-foreground">
											<div className="flex flex-row items-center gap-2 font-mono font-medium capitalize">
												<h6 className="flex-1 text-base font-semibold">
													{user.firstname} {user.lastname}
												</h6>
												{!user.student?.fee_inscription ||
												!user.student?.fee_inscription?.paid ? (
													<button
														type="button"
														title="Pay the inscription fee"
														onClick={() => setInfo("fees")}
														className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-canvas text-danger shadow-sm transition-shadow hover:shadow-md"
													>
														<i className="fa-solid fa-dollar" />
													</button>
												) : (
													<div
														title="Inscription fee is paid"
														className="flex h-8 w-8 items-center justify-center rounded-full border border-border bg-canvas text-success shadow-sm"
													>
														<i className="fa-solid fa-check" />
													</div>
												)}
												<ActionButton
													type="button"
													variant="ghost"
													loading={deletingId === user.id}
													disabled={deletingId === user.id}
													onClick={handleDeleteSelected}
													title="Delete student"
													aria-label="Delete student"
													className="h-8 w-8 rounded-full p-0 text-danger hover:bg-danger/10"
												>
													<i className="fa-solid fa-trash" />
												</ActionButton>
											</div>
											<p className="text-muted">
												<i className="fa-solid fa-envelope me-2" />
												{user.email}
											</p>
											{phoneDisplay ? (
												<p className="text-muted">
													<i className="fa-solid fa-phone me-2" />
													{phoneDisplay}
												</p>
											) : null}
											{user.role === "student" ? (
												<p className="text-muted">
													<i className="fa-solid fa-layer-group me-2" />
													{user.student?.level?.year} {user.student?.level?.education}{" "}
													{user.student?.level?.specialty}
												</p>
											) : null}
										</div>
									</div>

									<div className="flex w-full flex-row items-center justify-between rounded-lg border border-border bg-surface-elevated p-3">
										<div>
											<h6 className="text-xs text-muted">To Be Paid Price:</h6>
											<h6
												className={`font-display font-bold ${
													(user.wallet?.balance ?? 0) > 0
														? "text-success"
														: (user.wallet?.balance ?? 0) === 0
															? "text-warning"
															: "text-danger"
												}`}
											>
												{user.wallet?.balance ?? 0}.00 DA
											</h6>
										</div>
										{(user.wallet?.balance ?? 0) >= 0 ? (
											<div className="flex w-fit flex-col gap-2">
												<button
													type="button"
													aria-label="Deposit"
													onClick={() => setOption("deposit")}
													className="rounded-lg border border-border bg-surface p-2 text-foreground shadow-sm hover:bg-accent"
												>
													<i className="fa-solid fa-plus" />
												</button>
												<button
													type="button"
													aria-label="Withdraw"
													onClick={() => setOption("withdraw")}
													className="rounded-lg border border-border bg-surface p-2 text-foreground shadow-sm hover:bg-accent"
												>
													<i className="fa-solid fa-minus" />
												</button>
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
							<p className="py-4 text-center text-sm text-muted">No user selected</p>
						)}
					</div>
				</div>
			</div>
		</SafeBoundary>
	);
}
