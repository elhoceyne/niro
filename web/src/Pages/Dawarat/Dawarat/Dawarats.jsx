import { Fragment, useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAtom } from "jotai";
import FormModal from "@/Components/Dropdowns/FormModal.jsx";
import SelectOption from "@/Components/Dropdowns/SelectOption.jsx";
import { DawaratForm } from "./DawaratForm.jsx";
import { InfoDawarat } from "./InfoDawarat.jsx";
import { dawaratsAtom, dawaratsTotalPagesAtom, useDawarats, useDeleteDawarat } from "@/hooks/useDawarat.js";
import { fetchDawarat } from "@/services/dawarat.js";
import { fetchLevels } from "@/services/levels.js";
import { fetchTeachers } from "@/services/teachers.js";

export function Dawarats({ minimal }) {
	const navigate = useNavigate();

	const [form, setForm] = useState(false);
	const [selected, setSelected] = useState({});
	const [infoCard, setInfoCard] = useState(false);
	const [method, setMethod] = useState("add");
	const [currentPage, setCurrentPage] = useState(1);
	const [sortBy, setSortBy] = useState("created_at");
	const [sortDirection, setSortDirection] = useState("desc");
	const [search, setSearch] = useState("");
	const [level, setLevel] = useState({});
	const [teacherId, setTeacherId] = useState("");
	const [levels, setLevels] = useState([]);
	const [teachers, setTeachers] = useState([]);
	const [levelPage, setLevelPage] = useState(1);
	const [teacherPage, setTeacherPage] = useState(1);
	const [lastLevelPage, setLastLevelPage] = useState(1);
	const [lastTeacherPage, setLastTeacherPage] = useState(1);
	const [teacherSearch, setTeacherSearch] = useState("");
	const [levelSearch, setLevelSearch] = useState("");

	useDawarats({ page: currentPage, sortBy, sortDirection, search, level_id: level.id, teacher_id: teacherId });
	const [dawarats] = useAtom(dawaratsAtom);
	const [totalPages] = useAtom(dawaratsTotalPagesAtom);
	const { deleteDawarat } = useDeleteDawarat();

	const showForm = (action, data = {}) => { setMethod(action); setSelected(data); setForm(true); };
	const hide = () => { setForm(false); setInfoCard(false); };

	const openEdit = async (id) => {
		const data = await fetchDawarat(id).catch(() => null);
		if (data) showForm("edit", data);
	};

	const toggleSort = (field) => {
		setSortBy(field);
		setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
	};

	useEffect(() => {
		fetchLevels({ page: levelPage, search: levelSearch }).then((res) => {
			setLevels((res.data ?? []).map((item) => ({
				...item,
				label: `${item.education ?? ""} ${item.year ?? ""} ${item.specialty ?? ""}`.trim(),
			})));
			setLastLevelPage(res.last_page ?? 1);
		}).catch(() => {});
	}, [levelPage, levelSearch]);

	useEffect(() => {
		fetchTeachers({ level: level.label, page: teacherPage, search: teacherSearch }).then((res) => {
			setTeachers((res.data ?? []).map((item) => ({ ...item, label: item.user.firstname })));
			setLastTeacherPage(res.last_page ?? 1);
		}).catch(() => {});
	}, [level, teacherPage, teacherSearch]);

	return (
		<>
			{form && (
				<FormModal hide={hide} title="Dawarat Form">
					<DawaratForm action={method} data={selected} hide={hide} />
				</FormModal>
			)}
			{infoCard && (
				<FormModal hide={hide} title="Dawarat Info">
					<InfoDawarat id={selected.id} hide={hide} />
				</FormModal>
			)}
			<div className="flex w-full justify-between align-middle items-center gap-2">
				{!minimal && (
					<div className="flex flex-row py-4 flex-nowrap w-3/4 gap-2 whitespace-nowrap scrollbar-hide">
						<div className="flex flex-col">
							<label>Level Filter:</label>
							<SelectOption
								onChange={(option) => setLevel(option)}
								data={levels}
								page={levelPage}
								setPage={setLevelPage}
								withPagination={true}
								setSearch={setLevelSearch}
								lastPage={lastLevelPage}
							/>
						</div>
						<div className="flex flex-col">
							<label>Teacher Filter:</label>
							<SelectOption
								onChange={(option) => setTeacherId(option.id)}
								data={teachers}
								page={teacherPage}
								setPage={setTeacherPage}
								withPagination={true}
								setSearch={setTeacherSearch}
								lastPage={lastTeacherPage}
							/>
						</div>
					</div>
				)}
				{minimal && <div />}
				<div className="flex flex-col">
					<label>Search</label>
					<div className="flex flex-row flex-nowrap p-2 items-center bg-white rounded-lg shadow w-full ease-linear transition-all duration-150">
						<input
							className="focus:outline-none"
							type="text"
							value={search}
							onChange={(e) => setSearch(e.target.value)}
						/>
						<i className="fa-solid fa-search" />
					</div>
				</div>
			</div>
			<div className="my-2">
				<div className="break-words w-full shadow-lg overflow-auto border-0">
					<div className="w-full">
						<table className="w-full border-collapse">
							<thead className="sticky top-0 whitespace-nowrap">
								<tr>
									<th className={"align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500"}>
										<button onClick={() => toggleSort("module")}><i className="fa-solid fa-filter" /></button>
										Dawarat
									</th>
									{!minimal && (
										<th className={"align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500"}>
											<button onClick={() => toggleSort("capacity")}><i className="fa-solid fa-filter" /></button>
											Capacity
										</th>
									)}
									{!minimal && (
										<th className={"align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500"}>
											<button onClick={() => toggleSort("type")}><i className="fa-solid fa-filter" /></button>
											Type
										</th>
									)}
									<th className={"align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500"}>Level</th>
									<th className={"align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500"}>Price</th>
									{minimal ? (
										<th className={"align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500"} />
									) : (
										<th className={"uppercase font-semibold flex justify-around transition-all duration-150 hover:bg-sky-900 text-white bg-blue-500"}>
											<Link
												className="w-full ease-linear"
												role="button"
												onClick={(e) => { e.preventDefault(); showForm("add"); }}
											>
												Add <i className="fa-solid fa-plus" />
											</Link>
										</th>
									)}
								</tr>
							</thead>
							<tbody>
								{dawarats.map((teacher, idx) =>
									teacher.groups?.length > 0 && (
										<Fragment key={idx}>
											<tr
												className="bg-slate-300 hover:bg-slate-400 hover:cursor-grab"
												onClick={() => navigate("/users/" + teacher.user_id)}
											>
												<th className={"whitespace-nowrap border border-slate-200 text-left align-middle"} colSpan={6}>
													{teacher.user.firstname} / {teacher.user.phone_number}
												</th>
											</tr>
											{teacher.groups.map((dawarat, id) => (
												<tr key={id} className="bg-white hover:bg-slate-100">
													<th className={"whitespace-nowrap border border-slate-200 text-left align-middle"}>
														<span className="font-bold">{dawarat.module} {dawarat.name}</span>
													</th>
													{!minimal && (
														<th className={"whitespace-nowrap border border-slate-200 text-left align-middle"}>
															<span className="font-bold">{dawarat.capacity}</span>
														</th>
													)}
													<td className={"whitespace-nowrap border border-slate-200 text-left align-middle"}>{dawarat.type}</td>
													<td className={"whitespace-nowrap border border-slate-200 text-left align-middle"}>
														{dawarat.level.year} {dawarat.level.education} {dawarat.level.specialty}
													</td>
													<td className={"whitespace-nowrap border border-slate-200 text-left align-middle"}>{dawarat.price_per_month}</td>
													<td className={"whitespace-nowrap border border-slate-200 text-left items-center flex justify-evenly gap-2"}>
														<Link
															to={"/dawarat/" + dawarat.id + "/register"}
															className="hover:text-slate-500 transition duration-150 ease-in-out bg-white rounded-full shadow-md hover:shadow-lg w-8 h-8 text-center"
														>
															<i className="fa-solid fa-link" />
														</Link>
														<Link
															role="button"
															onClick={(e) => { e.stopPropagation(); setSelected(dawarat); setInfoCard(true); }}
															className="hover:text-blue-500 transition duration-150 ease-in-out bg-white rounded-full shadow-md hover:shadow-lg w-8 h-8 text-center"
														>
															<i className="fa-solid fa-info" />
														</Link>
														<Link
															role="button"
															onClick={(e) => { e.stopPropagation(); openEdit(dawarat.id); }}
															className="hover:text-yellow-400 transition duration-150 ease-in-out bg-white rounded-full shadow-md hover:shadow-lg w-8 h-8 text-center"
														>
															<i className="fa-solid fa-pen-to-square" />
														</Link>
														<Link
															role="button"
															onClick={(e) => { e.stopPropagation(); deleteDawarat(dawarat.id); }}
															className="hover:text-red-600 transition duration-150 ease-in-out bg-white rounded-full shadow-md hover:shadow-lg w-8 h-8 text-center"
														>
															<i className="fa-solid fa-trash" />
														</Link>
													</td>
												</tr>
											))}
										</Fragment>
									)
								)}
							</tbody>
						</table>
					</div>
				</div>
			</div>
			<div className="flex flex-row justify-center gap-2 py-4">
				<button
					className="px-4 py-2 flex items-center justify-center gap-4 shadow hover:shadow-lg bg-white rounded-lg cursor-pointer disabled:cursor-default disabled:bg-slate-100"
					disabled={currentPage === 1}
					onClick={() => setCurrentPage((p) => p - 1)}
				>
					<i className="fa-solid fa-backward" /> Previous
				</button>
				<button
					className="px-4 py-2 flex items-center justify-center gap-4 shadow hover:shadow-lg bg-white rounded-lg cursor-pointer disabled:cursor-default disabled:bg-slate-100"
					disabled={currentPage === totalPages}
					onClick={() => setCurrentPage((p) => p + 1)}
				>
					Next <i className="fa-solid fa-forward" />
				</button>
			</div>
		</>
	);
}
