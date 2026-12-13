import { Fragment, useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAtom } from "jotai";
import { FormModal } from "@/Components/Dropdowns/FormModal";
import { SelectOption } from "@/Components/Dropdowns/SelectOption";
import { DawaratForm } from "./DawaratForm";
import { InfoDawarat } from "./InfoDawarat";
import { dawaratsAtom, dawaratsTotalPagesAtom, useDawarats, useDeleteDawarat } from "@/hooks/useDawarat.js";
import { fetchDawarat } from "@/services/dawarat.js";
import { fetchLevels } from "@/services/levels.js";
import { fetchTeachers } from "@/services/teachers.js";
import { extractApiErrors } from "@/config/axios.js";
import { notifyError } from "@/utils/feedback.js";
import { FormErrorBanner, InlineSpinner, SafeBoundary, TableSkeleton } from "@/Components/Resilience";

export function Dawarats({ minimal = false }) {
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
	const [loadingEditId, setLoadingEditId] = useState(null);
	const loadingEditRef = useRef(false);

	const { isLoading, error } = useDawarats({
		page: currentPage,
		sortBy,
		sortDirection,
		search,
		level_id: level?.id,
		teacher_id: teacherId,
	});
	const [dawarats] = useAtom(dawaratsAtom);
	const [totalPages] = useAtom(dawaratsTotalPagesAtom);
	const { deleteDawarat, deletingId } = useDeleteDawarat();

	const showForm = (action, data = {}) => {
		setMethod(action);
		setSelected(data);
		setForm(true);
	};
	const hide = () => {
		setForm(false);
		setInfoCard(false);
	};

	const openEdit = async (id) => {
		if (loadingEditRef.current || deletingId !== null) return;
		loadingEditRef.current = true;
		setLoadingEditId(id);
		try {
			const data = await fetchDawarat(id);
			if (data) showForm("edit", data);
		} catch (err) {
			notifyError(extractApiErrors(err).message);
		} finally {
			loadingEditRef.current = false;
			setLoadingEditId(null);
		}
	};

	const toggleSort = (field) => {
		setSortBy(field);
		setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
	};

	useEffect(() => {
		if (minimal) return;
		let cancelled = false;
		fetchLevels({ page: levelPage, search: levelSearch })
			.then((res) => {
				if (cancelled) return;
				setLevels(
					(res.data ?? []).map((item) => ({
						...item,
						label: `${item.education ?? ""} ${item.year ?? ""} ${item.specialty ?? ""}`.trim(),
					}))
				);
				setLastLevelPage(res.last_page ?? 1);
			})
			.catch(() => {});
		return () => {
			cancelled = true;
		};
	}, [minimal, levelPage, levelSearch]);

	useEffect(() => {
		if (minimal) return;
		let cancelled = false;
		fetchTeachers({ level: level?.label, page: teacherPage, search: teacherSearch })
			.then((res) => {
				if (cancelled) return;
				setTeachers(
					(res.data ?? []).map((item) => ({
						...item,
						label: item.user?.firstname ?? "",
					}))
				);
				setLastTeacherPage(res.last_page ?? 1);
			})
			.catch(() => {});
		return () => {
			cancelled = true;
		};
	}, [minimal, level?.label, teacherPage, teacherSearch]);

	const isRowActionBlocked = loadingEditId !== null || deletingId !== null;
	const colCount = minimal ? 4 : 6;

	return (
		<SafeBoundary variant="section" title="Dawarat list error">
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
				{!minimal ? (
					<div className="flex flex-row py-4 flex-nowrap w-3/4 gap-2 whitespace-nowrap scrollbar-hide">
						<div className="flex flex-col">
							<label>Level Filter:</label>
							<SelectOption
								onChange={(option) => setLevel(option || {})}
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
								onChange={(option) => setTeacherId(option?.id || "")}
								data={teachers}
								page={teacherPage}
								setPage={setTeacherPage}
								withPagination={true}
								setSearch={setTeacherSearch}
								lastPage={lastTeacherPage}
							/>
						</div>
					</div>
				) : (
					<div />
				)}
				<div className="flex flex-col">
					<label>Search</label>
					<div className="flex flex-row flex-nowrap p-2 items-center bg-canvas rounded-lg shadow w-full ease-linear transition-all duration-150">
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

			<FormErrorBanner message={error} className="my-2" />

			<div className="my-2">
				{isLoading && dawarats.length === 0 ? (
					<TableSkeleton rows={6} columns={colCount} />
				) : (
					<div className="break-words w-full shadow-lg overflow-auto border-0">
						<div className="w-full">
							<table className="w-full border-collapse">
								<thead className="sticky top-0 whitespace-nowrap">
									<tr>
										<th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">
											<button type="button" onClick={() => toggleSort("module")}>
												<i className="fa-solid fa-filter" />
											</button>{" "}
											Dawarat
										</th>
										{!minimal && (
											<th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">
												<button type="button" onClick={() => toggleSort("capacity")}>
													<i className="fa-solid fa-filter" />
												</button>{" "}
												Capacity
											</th>
										)}
										{!minimal && (
											<th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">
												<button type="button" onClick={() => toggleSort("type")}>
													<i className="fa-solid fa-filter" />
												</button>{" "}
												Type
											</th>
										)}
										<th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">Level</th>
										<th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">Price</th>
										{minimal ? (
											<th className="align-middle uppercase font-semibold text-left bg-surface text-foreground" />
										) : (
											<th className="uppercase font-semibold flex justify-around transition-all duration-150 bg-primary text-foreground">
												<button
													type="button"
													className="w-full ease-linear"
													onClick={() => showForm("add")}
												>
													Add <i className="fa-solid fa-plus" />
												</button>
											</th>
										)}
									</tr>
								</thead>
								<tbody>
									{dawarats.map((teacher, idx) =>
										teacher.groups?.length > 0 && (
											<Fragment key={teacher.id ?? idx}>
												<tr
													className="bg-accent-hover hover:bg-placeholder hover:cursor-grab"
													onClick={() => navigate("/users/" + teacher.user_id)}
												>
													<th className="whitespace-nowrap border-accent text-left align-middle" colSpan={colCount}>
														{teacher.user?.firstname} / {teacher.user?.phone_numbers}
													</th>
												</tr>
												{teacher.groups.map((dawarat) => {
													const isEditLoading = loadingEditId === dawarat.id;
													const isDeleting = deletingId === dawarat.id;
													return (
														<tr key={dawarat.id} className="bg-canvas bg-surface">
															<th className="whitespace-nowrap border-accent text-left align-middle">
																<span className="font-bold">
																	{dawarat.module} {dawarat.name}
																</span>
															</th>
															{!minimal && (
																<th className="whitespace-nowrap border-accent text-left align-middle">
																	<span className="font-bold">{dawarat.capacity}</span>
																</th>
															)}
															{!minimal && (
																<td className="whitespace-nowrap border-accent text-left align-middle">
																	{dawarat.type}
																</td>
															)}
															<td className="whitespace-nowrap border-accent text-left align-middle">
																{dawarat.level?.year} {dawarat.level?.education} {dawarat.level?.specialty}
															</td>
															<td className="whitespace-nowrap border-accent text-left align-middle">
																{dawarat.price_per_month}
															</td>
															<td className="whitespace-nowrap border-accent text-left items-center flex justify-evenly gap-2">
																<Link
																	to={"/dawarat/" + dawarat.id + "/register"}
																	className="text-foreground transition duration-150 ease-in-out bg-canvas rounded-full shadow-md hover:shadow-lg w-8 h-8 flex items-center justify-center"
																>
																	<i className="fa-solid fa-link" />
																</Link>
																<button
																	type="button"
																	onClick={(e) => {
																		e.stopPropagation();
																		setSelected(dawarat);
																		setInfoCard(true);
																	}}
																	className="hover:text-foreground transition duration-150 ease-in-out bg-canvas rounded-full shadow-md hover:shadow-lg w-8 h-8 flex items-center justify-center"
																>
																	<i className="fa-solid fa-info" />
																</button>
																<button
																	type="button"
																	disabled={isRowActionBlocked}
																	onClick={(e) => {
																		e.stopPropagation();
																		openEdit(dawarat.id);
																	}}
																	className="hover:text-warning transition duration-150 ease-in-out bg-canvas rounded-full shadow-md hover:shadow-lg w-8 h-8 flex items-center justify-center disabled:opacity-50"
																>
																	{isEditLoading ? <InlineSpinner className="h-3.5 w-3.5" /> : <i className="fa-solid fa-pen-to-square" />}
																</button>
																<button
																	type="button"
																	disabled={isRowActionBlocked}
																	onClick={(e) => {
																		e.stopPropagation();
																		deleteDawarat(dawarat.id);
																	}}
																	className="text-danger transition duration-150 ease-in-out bg-canvas rounded-full shadow-md hover:shadow-lg w-8 h-8 flex items-center justify-center disabled:opacity-50"
																>
																	{isDeleting ? <InlineSpinner className="h-3.5 w-3.5" /> : <i className="fa-solid fa-trash" />}
																</button>
															</td>
														</tr>
													);
												})}
											</Fragment>
										)
									)}
								</tbody>
							</table>
						</div>
					</div>
				)}
			</div>

			<div className="flex flex-row justify-center gap-2 py-4">
				<button
					type="button"
					className="px-4 py-2 flex items-center justify-center gap-4 shadow hover:shadow-lg bg-canvas rounded-lg cursor-pointer disabled:cursor-default bg-accent"
					disabled={currentPage === 1}
					onClick={() => setCurrentPage((p) => p - 1)}
				>
					<i className="fa-solid fa-backward" /> Previous
				</button>
				<button
					type="button"
					className="px-4 py-2 flex items-center justify-center gap-4 shadow hover:shadow-lg bg-canvas rounded-lg cursor-pointer disabled:cursor-default bg-accent"
					disabled={currentPage === totalPages}
					onClick={() => setCurrentPage((p) => p + 1)}
				>
					Next <i className="fa-solid fa-forward" />
				</button>
			</div>
		</SafeBoundary>
	);
}
