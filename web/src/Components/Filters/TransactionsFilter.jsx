import React, { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "@/config/axios.js";
import { useAtom } from "jotai";
import { urlAtom } from "@/atoms.js";
import SelectOption from "@/Components/Dropdowns/SelectOption.jsx";

export default function TransactionsFilter({
	hide,
	setCheckouts,
	group_id,
	student_id,
	search,
	sortBy,
	sortDirection,
	setGroupId,
	setStudentId,
	setSearch,
	setSortBy,
	setSortDirection,
	type,
	end_date,
	start_date,
	setTotalPages,
	setType,
	setEndDate,
	setStartDate,
}) {
	const token = window.localStorage.getItem("token");
	const [url, setUrl] = useAtom(urlAtom);

	const [groups, setGroups] = useState([]);
	const [students, setStudents] = useState([]);
	const [studentPage, setStudentPage] = useState(1);
	const [groupPage, setGroupPage] = useState(1);
	const [lastStudentPage, setLastStudentPage] = useState(1);
	const [lastGroupPage, setLastGroupPage] = useState(1);
	const navigate = useNavigate();

	const [period, setPeriod] = useState("all");
	const [grouping, setGrouping] = useState("all");

	const getCheckouts = async () => {
		let options = {
			method: "get",
			url: url + "/checkouts",
			params: {
				sortBy,
				sortDirection,
				search,
				group_id,
				student_id,
				start_date,
				end_date,
				type,
			},
			headers: {
				Authorization: "Bearer " + token,
				Accept: "Application/json",
			},
		};
		axios(options)
			.then((response) => {
				setCheckouts(response?.data?.data);
				setTotalPages(response?.data?.last_page);
			})
			.catch(() => {});
	};
	const getStudents = () => {
		axios({
			// Endpoint to send files
			url: url + "/students",
			method: "get",
			params: {
				page: studentPage,
			},
			headers: {
				Accept: "Application/json",
				Authorization: "Bearer " + token,
			},
		})
			// Handle the response from backend here
			.then((response) => {
				let data = response?.data?.data.map((item) => {
					return { ...item, label: item.user.firstname ? item.user.firstname + " " : "" };
				});
				setStudents(data);
				setLastStudentPage(response?.data?.last_page);
			})
			.catch(() => {});
	};
	const getGroups = () => {
		axios({
			// Endpoint to send files
			url: url + "/groups/all",
			method: "get",
			params: {
				page: groupPage,
			},
			headers: {
				Accept: "Application/json",
				Authorization: "Bearer " + token,
			},
		})
			// Handle the response from backend here
			.then((response) => {
				let data = response?.data?.data.map((item) => {
					return { ...item, label: item.module ? item.module + " " : "" + item.teacher.user.firstname ? item.teacher.user.firstname + " " : "" };
				});
				setGroups(data);
				setLastGroupPage(response?.data?.last_page);
			})
			.catch(() => {});
	};

	useEffect(() => {
		getStudents();
		getGroups();
	}, [groupPage, studentPage]);

	return (
		<div className="flex w-full justify-between p-4 flex-col align-middle items-center  gap-4   ">
			<div className=" overflow-x-auto w-full  ">
				<div className="flex flex-nowrap  h-full  w-fit  rounded-lg  bg-white">
					<button
						onClick={(event) => {
							event.preventDefault();
							setPeriod("all");
						}}
						className="w-fit  rounded-l-lg hover:bg-slate-50 border  px-4 py-2 capitalize"
					>
						all the time
					</button>
					<button
						onClick={(event) => {
							event.preventDefault();
							setPeriod("1h");
						}}
						className="w-fit hover:bg-slate-50 border  px-4 py-2 capitalize"
					>
						past 1 hour
					</button>
					<button
						onClick={(event) => {
							event.preventDefault();
							setPeriod("day");
						}}
						className="w-fit hover:bg-slate-50 border  px-4 py-2 capitalize"
					>
						past day
					</button>
					<button
						onClick={(event) => {
							event.preventDefault();
							setPeriod("week");
						}}
						className="w-fit hover:bg-slate-50 border  px-4 py-2 capitalize"
					>
						the last week
					</button>
					<button
						onClick={(event) => {
							event.preventDefault();
							setPeriod("10days");
						}}
						className="w-fit hover:bg-slate-50 border  px-4 py-2 capitalize"
					>
						past 10 days
					</button>
					<button
						onClick={(event) => {
							event.preventDefault();
							setPeriod("month");
						}}
						className="w-fit rounded-r-lg hover:bg-slate-50 border  px-4 py-2 capitalize"
					>
						the last month
					</button>
				</div>
			</div>
			<div className="overflow-x-auto   w-full">
				<div className="flex flex-nowrap whitespace-nowrap h-full  w-fit  rounded-lg  bg-white">
					<button
						onClick={(event) => {
							event.preventDefault();
							setGrouping("all");
						}}
						className="w-fit  rounded-l-lg hover:bg-slate-50 border  px-4 py-2 capitalize"
					>
						individually
					</button>
					<button
						onClick={(event) => {
							event.preventDefault();
							setGrouping("1h");
						}}
						className="w-fit hover:bg-slate-50 border  px-4 py-2 capitalize"
					>
						by 1 hour
					</button>
					<button
						onClick={(event) => {
							event.preventDefault();
							setGrouping("day");
						}}
						className="w-fit hover:bg-slate-50 border  px-4 py-2 capitalize"
					>
						by day
					</button>
					<button
						onClick={(event) => {
							event.preventDefault();
							setGrouping("week");
						}}
						className="w-fit hover:bg-slate-50 border  px-4 py-2 capitalize"
					>
						by week
					</button>
					<button
						onClick={(event) => {
							event.preventDefault();
							setGrouping("month");
						}}
						className="w-fit rounded-r-lg hover:bg-slate-50 border  px-4 py-2 capitalize"
					>
						by month
					</button>
				</div>
			</div>
			<div className="flex flex-col w-full my-2">
				<label>Search</label>
				<div className="flex flex-row my-2 p-2 flex-nowrap  justify-between bg-white rounded-lg  shadow  w-full ease-linear transition-all duration-150  ">
					<input
						className="focus:outline-none"
						type="text"
						value={search}
						onChange={(event) => {
							setSearch(event.target.value);
						}}
					></input>
					<i className="fa-solid fa-search"></i>
				</div>
			</div>{" "}
			<div className="flex flex-col my-2 w-full">
				<label>Per {type}</label>
				<select
					className="bg-white my-2 p-2 rounded-lg  shadow ease-linear transition-all duration-150  "
					value={type}
					onChange={(event) => {
						setType(event.target.value);
					}}
				>
					<option value="all">all</option>
					<option value="year">last year</option>
					<option value="month">last month</option>
					<option value="day">last day</option>
				</select>
			</div>
			<div className="grid grid-cols-2 gap-2 w-full">
				<div className="flex flex-col my-2 w-full">
					<label>Group Filter:</label>
					<SelectOption
						onChange={(option) => {
							setGroupId(option.id);
						}}
						data={groups}
						page={groupPage}
						setPage={setGroupPage}
						withPagination={true}
						lastPage={lastGroupPage}
					></SelectOption>
				</div>
				<div className="flex flex-col my-2 w-full">
					<label>Student Filter:</label>
					<SelectOption
						onChange={(option) => {
							setStudentId(option.id);
						}}
						data={students}
						page={studentPage}
						setPage={setStudentPage}
						withPagination={true}
						lastPage={lastStudentPage}
					></SelectOption>
				</div>
				<div className="flex flex-col my-2 w-full">
					<label>Start Date</label>
					<div className="flex flex-row flex-nowrap my-2 p-2 justify-between bg-white rounded-lg  shadow  w-full ease-linear transition-all duration-150  ">
						<input
							className="focus:outline-none w-full"
							type="date"
							value={start_date}
							onChange={(event) => {
								setStartDate(event.target.value);
							}}
						></input>
					</div>
				</div>
				<div className="flex flex-col my-2 w-full">
					<label>End Date</label>
					<div className="flex flex-row flex-nowrap my-2 p-2 justify-between bg-white rounded-lg  shadow  w-full ease-linear transition-all duration-150  ">
						<input
							className="focus:outline-none w-full"
							type="date"
							value={end_date}
							onChange={(event) => {
								setEndDate(event.target.value);
							}}
						></input>
					</div>
				</div>
			</div>
			<div className="flex justify-center my-4 w-full">
				<button
					className=" text-white bg-sky-600 active:bg-sky-700 font-bold uppercase  w-full py-2 px-4  rounded-lg shadow hover:shadow-md outline-none focus:outline-none  ease-linear transition-all duration-150"
					type="button"
					onClick={(event) => {
						event.preventDefault();
						getCheckouts();
						hide();
					}}
				>
					Save
				</button>
			</div>
		</div>
	);
}
