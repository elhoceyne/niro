import { useState } from "react";
import SelectOption from "@/Components/Dropdowns/SelectOption.jsx";
import { useStudentOptions, useGroupOptions } from "@/hooks/useFilters.js";
import { fetchCheckouts } from "@/services/financials.js";

export function TransactionsFilter({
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
	const { students, page: studentPage, setPage: setStudentPage, lastPage: lastStudentPage } = useStudentOptions();
	const { groups, page: groupPage, setPage: setGroupPage, lastPage: lastGroupPage } = useGroupOptions();

	const [period, setPeriod] = useState("all");
	const [grouping, setGrouping] = useState("all");

	const applyFilter = async () => {
		fetchCheckouts({ sortBy, sortDirection, search, group_id, student_id, start_date, end_date, type })
			.then((result) => {
				setCheckouts(result?.data);
				setTotalPages(result?.last_page);
			})
			.catch(() => {});
	};

	const PERIODS = [
		{ value: "all", label: "all the time" },
		{ value: "1h", label: "past 1 hour" },
		{ value: "day", label: "past day" },
		{ value: "week", label: "the last week" },
		{ value: "10days", label: "past 10 days" },
		{ value: "month", label: "the last month" },
	];

	const GROUPINGS = [
		{ value: "all", label: "individually" },
		{ value: "1h", label: "by 1 hour" },
		{ value: "day", label: "by day" },
		{ value: "week", label: "by week" },
		{ value: "month", label: "by month" },
	];

	return (
		<div className="flex w-full justify-between p-4 flex-col align-middle items-center  gap-4   ">
			<div className=" overflow-x-auto w-full  ">
				<div className="flex flex-nowrap  h-full  w-fit  rounded-lg  bg-white">
					{PERIODS.map(({ value, label }, i) => (
						<button
							key={value}
							onClick={(e) => { e.preventDefault(); setPeriod(value); }}
							className={`w-fit hover:bg-slate-50 border px-4 py-2 capitalize${i === 0 ? " rounded-l-lg" : i === PERIODS.length - 1 ? " rounded-r-lg" : ""}`}
						>
							{label}
						</button>
					))}
				</div>
			</div>
			<div className="overflow-x-auto   w-full">
				<div className="flex flex-nowrap whitespace-nowrap h-full  w-fit  rounded-lg  bg-white">
					{GROUPINGS.map(({ value, label }, i) => (
						<button
							key={value}
							onClick={(e) => { e.preventDefault(); setGrouping(value); }}
							className={`w-fit hover:bg-slate-50 border px-4 py-2 capitalize${i === 0 ? " rounded-l-lg" : i === GROUPINGS.length - 1 ? " rounded-r-lg" : ""}`}
						>
							{label}
						</button>
					))}
				</div>
			</div>
			<div className="flex flex-col w-full my-2">
				<label>Search</label>
				<div className="flex flex-row my-2 p-2 flex-nowrap  justify-between bg-white rounded-lg  shadow  w-full ease-linear transition-all duration-150  ">
					<input
						className="focus:outline-none"
						type="text"
						value={search}
						onChange={(event) => { setSearch(event.target.value); }}
					></input>
					<i className="fa-solid fa-search"></i>
				</div>
			</div>
			<div className="flex flex-col my-2 w-full">
				<label>Per {type}</label>
				<select
					className="bg-white my-2 p-2 rounded-lg  shadow ease-linear transition-all duration-150  "
					value={type}
					onChange={(event) => { setType(event.target.value); }}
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
						onChange={(option) => { setGroupId(option.id); }}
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
						onChange={(option) => { setStudentId(option.id); }}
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
							onChange={(event) => { setStartDate(event.target.value); }}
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
							onChange={(event) => { setEndDate(event.target.value); }}
						></input>
					</div>
				</div>
			</div>
			<div className="flex justify-center my-4 w-full">
				<button
					className=" text-white bg-sky-600 active:bg-sky-700 font-bold uppercase  w-full py-2 px-4  rounded-lg shadow hover:shadow-md outline-none focus:outline-none  ease-linear transition-all duration-150"
					type="button"
					onClick={(event) => { event.preventDefault(); applyFilter(); hide(); }}
				>
					Save
				</button>
			</div>
		</div>
	);
}
