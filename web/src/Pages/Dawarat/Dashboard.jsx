import moment from "moment";
import { useRef, useState } from "react";
import ReactToPrint from "@/Components/ReactToPrint";
import { toast } from "react-toastify";
import { Checkouts } from "@/Management/Users/Users/Checkouts.jsx";
import { CardGroups } from "@/Management/Groups/CardGroups.jsx";
import FormModal from "@/Components/Dropdowns/FormModal.jsx";
import { Fees } from "@/Management/Users/Users/Fees.jsx";
import { NumidiaReceipt } from "@/Components/Receipts/NumidiaReceipt.jsx";
import { Link } from "react-router-dom";
import { InfoStudent } from "@/Management/Users/Students/InfoStudent.jsx";
import { StudentForm } from "@/Management/Users/Students/StudentForm.jsx";
import { MinimalTickets } from "./Tickets/MinimalTickets.jsx";
import SelectOption from "@/Components/Dropdowns/SelectOption.jsx";
import UserPrint from "@/Management/Users/Users/UserPrint.jsx";
import { TicketForm } from "./Tickets/TicketForm.jsx";
import { usersAtom, useUsers, useUser } from "@/hooks/useUsers.js";
import { useAtom } from "jotai";
import { useDawaratDashboard } from "@/hooks/useDawaratDashboard.js";
import styled from "styled-components";

const BASE = import.meta.env.VITE_API_URL;

export function Dashboard() {
	const UserRef = useRef();

	const [selectedUserId, setSelectedUserId] = useState(null);
	const [currentPage, setCurrentPage] = useState(1);
	const [totalPages, setTotalPages] = useState(1);
	const [userSearch, setUserSearch] = useState("");
	const [option, setOption] = useState("");
	const [info, setInfo] = useState("none");
	const [step, setStep] = useState(false);
	const [showTicketForm, setShowTicketForm] = useState(false);
	const [showStudentForm, setShowStudentForm] = useState(false);

	useDawaratDashboard();

	const [users] = useAtom(usersAtom);
	useUsers({ page: currentPage, sortBy: "created_at", sortDirection: "desc", perPage: "5", search: userSearch, role: "student" });
	const { user, reload: reloadUser } = useUser(selectedUserId);

	const usersWithLabel = (users ?? []).map((u) => ({ ...u, label: u.name }));

	const hide = () => { if (selectedUserId) reloadUser(); };
	const hideInfo = () => { setStep(false); reloadUser(); };

	return (
		<>
			{info === "fees" && (
				<FormModal hide={() => { reloadUser(); setInfo("none"); }}>
					<Fees
						student={user.student}
						hide={() => { reloadUser(); setInfo("none"); }}
					/>
				</FormModal>
			)}

			{showTicketForm && (
				<FormModal hide={() => setShowTicketForm(false)} title="Create Ticket">
					<TicketForm action="add" hide={() => setShowTicketForm(false)} />
				</FormModal>
			)}

			{showStudentForm && (
				<FormModal hide={() => setShowStudentForm(false)} title="Student Form">
					<StudentForm action={"add"} data={user?.student} hide={hide}></StudentForm>
				</FormModal>
			)}

			{option !== "" && (
				<FormModal hide={() => { reloadUser(); setOption(""); }}>
					<NumidiaReceipt
						user={user}
						hide={() => { reloadUser(); setOption(""); }}
						option={option}
					></NumidiaReceipt>
				</FormModal>
			)}

			{step && (
				<FormModal hide={hideInfo} title={"Student's Info"}>
					<InfoStudent student={user?.student} hide={hideInfo} step={step} setStep={setStep}></InfoStudent>
				</FormModal>
			)}

			<div className="grid  grid-flow-row md:grid-flow-col grid-cols-1 md:grid-cols-3 gap-4 w-full">
				<div className="rounded-lg bg-white shadow-lg p-2 md:col-span-2">
					<div className="flex flex-row justify-between items-center">
						<h4 className=" font-bold">Tickets</h4>
						<Link
							className="ease-linear bg-sky-500 rounded-lg hover:bg-sky-600 text-white px-4 py-2"
							role={"button"}
							onClick={(event) => { event.preventDefault(); setShowTicketForm(true); }}
						>
							<i className="fa-solid fa-plus  "></i>
						</Link>
					</div>
					{user?.id && (
						<MinimalTickets user={user}></MinimalTickets>
					)}
				</div>
				<div className="rounded-lg bg-white shadow-lg p-2">
					<div className="flex flex-row gap-2 justify-between items-center">
						<SelectOption
							onChange={(opt) => setSelectedUserId(opt.id)}
							data={usersWithLabel}
							page={currentPage}
							setPage={setCurrentPage}
							withPagination={true}
							setSearch={setUserSearch}
							lastPage={totalPages}
						/>
						<Link
							className=" ease-linear bg-sky-500 rounded-lg hover:bg-sky-600 text-white px-4 py-2"
							role={"button"}
							onClick={(event) => { event.preventDefault(); setShowStudentForm(true); }}
						>
							<i className="fa-solid fa-plus  "></i>
						</Link>
					</div>

					<div className="rounded-lg p-2   sticky top-0 md:col-span-2">
						{selectedUserId && !user?.id ? (
							<p>Loading user details...</p>
						) : user?.id ? (
							<>
								<div className="flex flex-col w-full gap-4">
									<div className="flex flex-row w-full gap-4 justify-between">
										<div className="flex flex-col w-full gap-4 justify-center items-center">
											<div className="relative w-28 aspect-square">
												<img
													className="w-full aspect-square rounded-lg shadow object-cover cursor-pointer"
													src={`${BASE}/files?url=${user?.profile_picture?.url}`}
												></img>
											</div>

											<div className="flex w-full flex-col font-light text-slate-500 ">
												<div className="flex flex-row items-center gap-4 text-slate-900 font-medium font-mono capitalize">
													<h6 className="flex-1">{user.firstname}</h6>
													<ReactToPrint
														trigger={() => (
															<button className="ml-4 border px-2 placeholder-slate-300 text-slate-600 bg-white rounded-lg shadow hover:bg-slate-100 h-8 w-fit ease-linear transition-all duration-150">
																<i className="fa-solid fa-print" />
															</button>
														)}
														onAfterPrint={() => {
															toast.success("Printing completed successful", {
																position: "top-center",
																autoClose: 3000,
																hideProgressBar: true,
																closeOnClick: true,
																pauseOnHover: true,
																draggable: true,
																progress: undefined,
																theme: "light",
															});
														}}
														content={() => UserRef}
													/>
													{!user.student?.fee_inscription?.paid ? (
														<Link
															data-title="Pay the inscription fee"
															role={"button"}
															onClick={(event) => { event.stopPropagation(); setInfo("fees"); }}
															className="justify-center text-red-500 transition duration-150 ease-in-out bg-white rounded-full shadow-md hover:shadow-lg w-8 h-8 flex items-center"
														>
															<i className="fa-solid fa-dollar"></i>
														</Link>
													) : (
														<div
															data-title="Inscription fee is paid"
															className="justify-center text-green-500 transition duration-150 ease-in-out bg-white rounded-full shadow-md hover:shadow-lg w-8 h-8 flex items-center"
														>
															<i className="fa-solid fa-check"></i>
														</div>
													)}
												</div>
												<p><i className="fa-solid fa-envelope mr-2"></i>{user.email}</p>
												<p><i className="fa-solid fa-phone mr-2"></i>{user.phone_number}</p>
												{user.role === "student" && (
													<p>
														<i className="fa-solid fa-layer-group mr-2"></i>
														{user.student?.level?.year} {user.student?.level?.education} {user.student?.level?.specialty}
													</p>
												)}
											</div>
										</div>
									</div>
									<div className="flex flex-row flex-auto w-full justify-between items-center">
										<div>
											<h6 className=" ">To Be Paid Price:</h6>
											<h6
												className={
													user.wallet?.balance > 0
														? "font-play font-bold text-green-600"
														: user.wallet?.balance === 0
														? "font-play font-bold text-yellow-500"
														: "font-play font-bold text-red-600"
												}
											>
												{user.wallet?.balance}.00 DA
											</h6>
										</div>
										{user.wallet?.balance >= 0 && (
											<div className="flex flex-col w-fit gap-2">
												<button
													onClick={(event) => { event.preventDefault(); setOption("deposit"); }}
													className="bg-white p-2 shadow-lg rounded-lg hover:bg-slate-100 capitalize"
												>
													<i className="fa-solid fa-plus"></i>
												</button>
												<button
													onClick={(event) => { event.preventDefault(); setOption("withdraw"); }}
													className="bg-white  p-2 shadow-lg rounded-lg hover:bg-slate-100 capitalize"
												>
													<i className="fa-solid fa-minus"></i>
												</button>
											</div>
										)}
									</div>
								</div>
								<div className="hidden">
									<div className="flex flex-col w-full gap-4 " ref={UserRef}>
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

const CalendarContainer = styled.div`
	max-width: 100%;
	margin: auto;
	background-color: white;
	border-radius: 3px;
	color: black;

	.react-calendar__navigation {
		display: flex;

		.react-calendar__navigation__label {
			font-weight: bold;
			color: white;
			background-color: #027de8;
		}

		.react-calendar__navigation__arrow {
			grow: 0.333;
		}
	}

	.react-calendar__month-view__weekdays {
		text-align: center;
		color: black;
	}

	button {
		margin: 6px;
		background-color: white;
		border: 1px solid #dedede;
		border-radius: 3px;
		color: black;
		padding: 8px;

		&:hover { background-color: #f0f0f0; }
		&:active { background-color: #039dfc; color: white; }
	}

	.react-calendar__month-view__days {
		display: grid !important;
		grid-template-columns: 14.2% 14.2% 14.2% 14.2% 14.2% 14.2% 14.2%;

		.react-calendar__tile { max-width: initial !important; color: black; }
		.react-calendar__tile--now { color: #039dfc !important; font-weight: 900; background-color: #dedede; }
		.react-calendar__tile--active { background-color: #039dfc !important; color: white !important; }
	}

	.react-calendar__month-view__days__day--neighboringMonth { color: slategray; opacity: 0.7; background-color: #dedede; }
	.react-calendar__month-view__days__day--weekend { color: slategray; }
	.react-calendar__tile--range { box-shadow: 0 0 6px 2px black; }

	.react-calendar__year-view__months,
	.react-calendar__decade-view__years,
	.react-calendar__century-view__decades {
		display: grid !important;
		grid-template-columns: 20% 20% 20% 20% 20%;

		&.react-calendar__year-view__months { grid-template-columns: 33.3% 33.3% 33.3%; }
		.react-calendar__tile { max-width: initial !important; color: black; }
	}
`;
