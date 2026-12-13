import { useRef, useState } from "react";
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
import { usersAtom, useUsers, useUser } from "@/hooks/useUsers.js";
import { useAtom } from "jotai";
import { getFileUrl } from "@/services/files.js";
import { notifySuccess } from "@/utils/feedback.js";
import { DetailSkeleton, SafeBoundary, TableSkeleton } from "@/Components/Resilience";

export function Dashboard() {
	const UserRef = useRef();

	const [selectedUserId, setSelectedUserId] = useState(null);
	const [currentPage, setCurrentPage] = useState(1);
	const [userSearch, setUserSearch] = useState("");
	const [option, setOption] = useState("");
	const [info, setInfo] = useState("none");
	const [step, setStep] = useState(false);
	const [showTicketForm, setShowTicketForm] = useState(false);
	const [showStudentForm, setShowStudentForm] = useState(false);

	const [users] = useAtom(usersAtom);
	const totalPages = useUsers({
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
						student={user.student}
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

			<div className="grid grid-flow-row md:grid-flow-col grid-cols-1 md:grid-cols-3 gap-4 w-full">
				<div className="rounded-lg bg-canvas shadow-lg p-2 md:col-span-2">
					<div className="flex flex-row justify-between items-center">
						<h4 className="font-bold">Tickets</h4>
						<button
							type="button"
							className="ease-linear bg-primary rounded-lg hover:bg-primary-hover text-foreground px-4 py-2"
							onClick={() => setShowTicketForm(true)}
						>
							<i className="fa-solid fa-plus" />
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
							<p className="py-6 text-center text-sm text-muted">
								Select a student to view their tickets.
							</p>
						)}
					</SafeBoundary>
				</div>

				<div className="rounded-lg bg-canvas shadow-lg p-2">
					<div className="flex flex-row gap-2 justify-between items-center">
						<SelectOption
							onChange={(opt) => setSelectedUserId(opt?.id || null)}
							data={usersWithLabel}
							page={currentPage}
							setPage={setCurrentPage}
							withPagination={true}
							setSearch={setUserSearch}
							lastPage={totalPages}
						/>
						<button
							type="button"
							className="ease-linear bg-primary rounded-lg hover:bg-primary-hover text-foreground px-4 py-2"
							onClick={() => setShowStudentForm(true)}
						>
							<i className="fa-solid fa-plus" />
						</button>
					</div>

					<div className="rounded-lg p-2 sticky top-0 md:col-span-2">
						{selectedUserId && isLoadingUser && !user?.id ? (
							<DetailSkeleton />
						) : user?.id ? (
							<>
								<div className="flex flex-col w-full gap-4">
									<div className="flex flex-row w-full gap-4 justify-between">
										<div className="flex flex-col w-full gap-4 justify-center items-center">
											<div className="relative w-28 aspect-square">
												{avatarUrl ? (
													<img
														className="w-full aspect-square rounded-lg shadow object-cover cursor-pointer"
														src={avatarUrl}
														alt={user.firstname || "User avatar"}
													/>
												) : (
													<div className="w-full aspect-square rounded-lg shadow bg-surface flex items-center justify-center text-muted">
														<i className="fa-solid fa-user text-3xl" />
													</div>
												)}
											</div>

											<div className="flex w-full flex-col font-light text-foreground">
												<div className="flex flex-row items-center gap-4 text-foreground font-medium font-mono capitalize">
													<h6 className="flex-1">{user.firstname}</h6>
													<ReactToPrint
														trigger={() => (
															<button
																type="button"
																className="ml-4 px-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow bg-surface h-8 w-fit ease-linear transition-all duration-150"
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
												<p>
													<i className="fa-solid fa-envelope mr-2" />
													{user.email}
												</p>
												<p>
													<i className="fa-solid fa-phone mr-2" />
													{Array.isArray(user.phone_numbers)
														? user.phone_numbers
																.map((p) => (typeof p === "string" ? p : p?.value))
																.filter(Boolean)
																.join(", ")
														: user.phone_numbers}
												</p>
												{user.role === "student" && (
													<p>
														<i className="fa-solid fa-layer-group mr-2" />
														{user.student?.level?.year} {user.student?.level?.education}{" "}
														{user.student?.level?.specialty}
													</p>
												)}
											</div>
										</div>
									</div>

									<div className="flex flex-row flex-auto w-full justify-between items-center">
										<div>
											<h6>To Be Paid Price:</h6>
											<h6
												className={
													user.wallet?.balance > 0
														? "font-play font-bold text-success-hover"
														: user.wallet?.balance === 0
															? "font-play font-bold text-warning"
															: "font-play font-bold text-danger-hover"
												}
											>
												{user.wallet?.balance ?? 0}.00 DA
											</h6>
										</div>
										{(user.wallet?.balance ?? 0) >= 0 && (
											<div className="flex flex-col w-fit gap-2">
												<button
													type="button"
													onClick={(event) => {
														event.preventDefault();
														setOption("deposit");
													}}
													className="bg-canvas p-2 shadow-lg rounded-lg bg-surface capitalize"
												>
													<i className="fa-solid fa-plus" />
												</button>
												<button
													type="button"
													onClick={(event) => {
														event.preventDefault();
														setOption("withdraw");
													}}
													className="bg-canvas p-2 shadow-lg rounded-lg bg-surface capitalize"
												>
													<i className="fa-solid fa-minus" />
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
