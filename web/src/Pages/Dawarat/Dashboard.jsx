import moment from "moment";
import { useEffect, useRef, useState } from "react";
import ReactToPrint from "@/Components/ReactToPrint";
import { toast } from "react-toastify";
import axios from "@/config/axios.js";
import { urlAtom } from "@/atoms.js";
import { useAtom } from "jotai";
import Checkouts from "@/Management/Users/Users/Checkouts.jsx";
import CardGroups from "@/Management/Groups/CardGroups.jsx";
import Calendar from "react-calendar";
import styled from "styled-components";
import FormModal from "@/Components/Dropdowns/FormModal.jsx";
import Fees from "@/Management/Users/Users/Fees.jsx";
import NumidiaReceipt from "@/Components/Receipts/NumidiaReceipt.jsx";
import { Link } from "react-router-dom";
import InfoStudent from "@/Management/Users/Students/InfoStudent.jsx";
import StudentForm from "@/Management/Users/Students/StudentForm.jsx";
import Dawarats from "./Dawarat/Dawarats.jsx";
import { MinimalTickets } from "./Tickets/MinimalTickets.jsx";
import SelectOption from "@/Components/Dropdowns/SelectOption.jsx";
import UserPrint from "@/Management/Users/Users/UserPrint.jsx";
import DawaratForm from "./Dawarat/DawaratForm.jsx";
import TicketForm from "./Tickets/TicketForm.jsx";

export function Dashboard() {
	var UserRef = useRef();
	const auth_api_url = import.meta.env.VITE_API_URL_AUTH;
	const [date, setDate] = useState(moment());
	const token = window.localStorage.getItem("token");
	const [url, setUrl] = useAtom(urlAtom);
	const [user, setUser] = useState(null);
	const [group, setGroup] = useState(null);
	const [users, setUsers] = useState(null);
	const [currentPage, setCurrentPage] = useState(1);
	const [totalPages, setTotalPages] = useState(1);
	const [perPage, setPerPage] = useState("5");
	const [search, setSearch] = useState("");
	const [userSearch, setUserSearch] = useState("");
	const [loadingUser, setLoadingUser] = useState(false);
	const [sortBy, setSortBy] = useState("created_at");
	const [sortDirection, setSortDirection] = useState("desc");
	const [option, setOption] = useState("");
	const [info, setInfo] = useState("none");
	const [step, setStep] = useState(false);
	const [form, setForm] = useState(false);
	const [levels, setLevels] = useState([]);
	const [program, setProgram] = useState([]);
	const [levelPage, setLevelPage] = useState(1);
	const [showTicketForm, setShowTicketForm] = useState(false);
	const [showDawaratForm, setShowDawaratForm] = useState(false);
	const [showStudentForm, setShowStudentForm] = useState(false);

	const showTicket = () => setShowTicketForm(true);
	const hideTicket = () => setShowTicketForm(false);

	const showDawarat = () => setShowDawaratForm(true);
	const hideDawarat = () => setShowDawaratForm(false);

	const showStudent = () => setShowStudentForm(true);
	const hideStudent = () => setShowStudentForm(false);
	const getProgram = () => {
		axios({
			// Endpoint to send files
			url: url + "/program",
			method: "get",
			headers: {
				Accept: "Application/json",
				Authorization: "Bearer " + token,
			},
		})
			// Handle the response from backend here
			.then((response) => {
				setProgram(response.data);
			})
			.catch(() => {});
	};

	const getLevels = () => {
		axios({
			// Endpoint to send files
			url: url + "/levels",
			method: "get",
			params: {
				levelPage,
			},
			headers: {
				Accept: "Application/json",
				Authorization: "Bearer " + token,
			},
		})
			// Handle the response from backend here
			.then((response) => {
				let data = response?.data?.data.map((item) => {
					return { ...item, label: (item.year ? item.year + " " : "") + (item.education ? item.education + " " : "") + (item.specialty ? item.specialty : "") };
				});
				setLevels(data);
			})
			.catch(() => {});
	};

	const showInfo = () => {
		setStep("register");
	};
	const showForm = () => {
		setForm(true);
	};
	const hide = () => {
		if (user) {
			getUser(user.id);
		}
		setForm(false);
	};
	const hideInfo = () => {
		setStep(false);
		getUser(user.id);
	};
	const getUsers = async () => {
		let options = {
			method: "get",
			url: url + "/users",
			params: {
				page: currentPage,
				sortBy,
				sortDirection,
				perPage,
				search: userSearch,
				role: "student",
			},
			headers: {
				Authorization: "Bearer " + token,
				Accept: "Application/json",
			},
		};
		axios(options)
			.then((response) => {
				const data = response?.data?.data.map((item) => ({
					...item,
					label: item.name,
				}));
				setUsers(data);
				setTotalPages(response?.data?.last_page);
			})

			.catch(() => {});
	};
	const getUser = async (id) => {
		setLoadingUser(true);
		let options = {
			method: "get",
			url: url + "/users/" + id,
			headers: {
				Authorization: "Bearer " + token,
				Accept: "Application/json",
			},
		};
		axios(options)
			.then((response) => {
				setUser(response.data);
				setLoadingUser(false);
			})
			.catch(() => {});
	};

	const handlePageChange = (page) => {
		setCurrentPage(page);
	};
	useEffect(() => {
		getUsers();
	}, [currentPage, sortBy, sortDirection, perPage, userSearch]);
	useEffect(() => {
		getLevels();
	}, []);
	return (
		<>
			{info === "fees" ? (
				<FormModal
					hide={() => {
						getUser(user.id);
						setInfo("none");
					}}
				>
					<Fees
						student={user.student}
						hide={() => {
							getUser(user.id);
							setInfo("none");
						}}
					/>
				</FormModal>
			) : (
				""
			)}

			{/* Conditional Modals for each form */}
			{showTicketForm && (
				<FormModal hide={hideTicket} title="Create Ticket">
					<TicketForm action="add" hide={hideTicket} />
				</FormModal>
			)}

			{showStudentForm && (
				<FormModal hide={hideStudent} title="Student Form">
					<StudentForm action={"add"} data={user?.student} hide={hide}></StudentForm>
				</FormModal>
			)}

			{option != "" ? (
				<FormModal
					hide={() => {
						getUser(user.id);
						setOption("");
					}}
				>
					<NumidiaReceipt
						user={user}
						hide={() => {
							getUser(user.id);
							setOption("");
						}}
						option={option}
					></NumidiaReceipt>
				</FormModal>
			) : (
				""
			)}
			{step ? (
				<FormModal hide={hideInfo} title={"Student's Info"}>
					<InfoStudent student={user?.student} hide={hideInfo} step={step} setStep={setStep}></InfoStudent>
				</FormModal>
			) : (
				""
			)}
			<div className="grid  grid-flow-row md:grid-flow-col grid-cols-1 md:grid-cols-3 gap-4 w-full">
				<div className="rounded-lg bg-white shadow-lg p-2 md:col-span-2">
					<div className="flex flex-row justify-between items-center">
						<h4 className=" font-bold">Tickets</h4>

						<Link
							className="ease-linear bg-sky-500 rounded-lg hover:bg-sky-600 text-white px-4 py-2"
							role={"button"}
							onClick={(event) => {
								event.preventDefault();
								showTicket();
							}}
						>
							<i className="fa-solid fa-plus  "></i>
						</Link>
					</div>
					{user && (
						<>
							<MinimalTickets user={user}></MinimalTickets>
						</>
					)}
				</div>
				<div className="rounded-lg bg-white shadow-lg p-2">
					<div className="flex flex-row gap-2 justify-between items-center">
						<SelectOption
							onChange={(option) => getUser(option.id)}
							data={users}
							page={currentPage}
							setPage={setCurrentPage}
							withPagination={true}
							setSearch={setUserSearch}
							lastPage={totalPages}
						/>
						<Link
							className=" ease-linear bg-sky-500 rounded-lg hover:bg-sky-600 text-white px-4 py-2"
							role={"button"}
							onClick={(event) => {
								event.preventDefault();
								showStudent();
							}}
						>
							<i className="fa-solid fa-plus  "></i>
						</Link>
					</div>

					<div className="rounded-lg p-2   sticky top-0 md:col-span-2">
						{loadingUser ? (
							<p>Loading user details...</p>
						) : user ? (
							<>
								<div className="flex flex-col w-full gap-4">
									<div className="flex flex-row w-full gap-4 justify-between">
										<div className="flex flex-col w-full gap-4 justify-center items-center">
											<div className="relative w-28 aspect-square">
												<img
													className="w-full aspect-square rounded-lg shadow object-cover cursor-pointer"
													src={`${auth_api_url}/files?url=${user?.profile_picture?.url}`}
												></img>
											</div>

											<div className="flex w-full flex-col font-light text-slate-500 ">
												<div className="flex flex-row items-center gap-4 text-slate-900 font-medium font-mono capitalize">
													<h6 className="flex-1">{user.firstname}</h6>
													<ReactToPrint
														trigger={() => {
															return (
																<button className="ml-4 border px-2 placeholder-slate-300 text-slate-600 bg-white rounded-lg shadow hover:bg-slate-100 h-8 w-fit ease-linear transition-all duration-150">
																	<i className="fa-solid fa-print" />
																</button>
															);
														}}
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
													{!user.student.fee_inscription || !user.student.fee_inscription?.paid ? (
														<Link
															data-title="Pay the inscription fee"
															role={"button"}
															onClick={(event) => {
																event.stopPropagation();
																setInfo("fees");
															}}
															className="justify-center text-red-500 transition duration-150 ease-in-out bg-white rounded-full shadow-md hover:shadow-lg w-8 h-8 flex items-center"
														>
															<i class="fa-solid fa-dollar"></i>
														</Link>
													) : (
														<div
															data-title="Inscription fee is paid"
															className="justify-center text-green-500 transition duration-150 ease-in-out bg-white rounded-full shadow-md hover:shadow-lg w-8 h-8 flex items-center"
														>
															<i class="fa-solid fa-check"></i>
														</div>
													)}
												</div>
												<p>
													<i className="fa-solid fa-envelope mr-2"></i>
													{user.email}
												</p>
												<p>
													<i className="fa-solid fa-phone mr-2"></i>
													{user.phone_number}
												</p>
												{user.role === "student" ? (
													<p>
														<i className="fa-solid fa-layer-group mr-2"></i>
														{user.student.level.year} {user.student.level.education} {user.student.level.specialty}
													</p>
												) : (
													""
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
													onClick={(event) => {
														event.preventDefault();
														setOption("deposit");
													}}
													className="bg-white p-2 shadow-lg rounded-lg hover:bg-slate-100 capitalize"
												>
													<i className="fa-solid fa-plus"></i>
												</button>
												<button
													onClick={(event) => {
														event.preventDefault();
														setOption("withdraw");
													}}
													className="bg-white  p-2 shadow-lg rounded-lg hover:bg-slate-100 capitalize"
												>
													<i className="fa-solid fa-minus"></i>
												</button>
											</div>
										)}
									</div>
								</div>
								<div className="hidden">
									<div className="flex flex-col w-full gap-4 " ref={(el) => (UserRef = el)}>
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
	/* ~~~ container styles ~~~ */
	max-width: 100%;
	margin: auto;
	background-color: white;
	border-radius: 3px;
	color: black; /* Set text color to black */

	.react-calendar__navigation {
		display: flex;

		.react-calendar__navigation__label {
			font-weight: bold;
			color: white; /* Ensure navigation label text is black */
			background-color: #027de8;
		}

		.react-calendar__navigation__arrow {
			grow: 0.333;
		}
	}

	.react-calendar__month-view__weekdays {
		text-align: center;
		color: black; /* Set weekday labels to black */
	}

	button {
		margin: 6px;
		background-color: white; /* Set button background to white */
		border: 1px solid #dedede; /* Set button border to slate */
		border-radius: 3px;
		color: black; /* Set button text to black */
		padding: 8px;

		&:hover {
			background-color: #f0f0f0; /* Slightly darker on hover */
		}

		&:active {
			background-color: #039dfc; /* Set active button background to sky blue */
			color: white; /* Set active button text color to white */
		}
	}

	.react-calendar__month-view__days {
		display: grid !important;
		grid-template-columns: 14.2% 14.2% 14.2% 14.2% 14.2% 14.2% 14.2%;

		.react-calendar__tile {
			max-width: initial !important;
			color: black; /* Ensure day text is black */
		}

		.react-calendar__tile--now {
			color: #039dfc !important; /* Set the current date text color to black */
			font-weight: 900;
			background-color: #dedede;
		}

		.react-calendar__tile--active {
			background-color: #039dfc !important; /* Set selected date background to sky blue */
			color: white !important; /* Set selected date text color to white */
		}
	}

	.react-calendar__month-view__days__day--neighboringMonth {
		color: slategray; /* Set dates outside the current month to slate color */
		opacity: 0.7;
		background-color: #dedede;
	}

	.react-calendar__month-view__days__day--weekend {
		color: slategray; /* Set weekend dates to slate color */
	}

	.react-calendar__tile--range {
		box-shadow: 0 0 6px 2px black;
	}

	.react-calendar__year-view__months,
	.react-calendar__decade-view__years,
	.react-calendar__century-view__decades {
		display: grid !important;
		grid-template-columns: 20% 20% 20% 20% 20%;

		&.react-calendar__year-view__months {
			grid-template-columns: 33.3% 33.3% 33.3%;
		}

		.react-calendar__tile {
			max-width: initial !important;
			color: black; /* Ensure tile text is black */
		}
	}
`;
