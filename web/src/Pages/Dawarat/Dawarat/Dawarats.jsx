import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router-dom";
import { useAtom } from "jotai";
import { SelectOption } from "@/Components/Dropdowns/SelectOption";
import { DawaratForm } from "./DawaratForm";
import { InfoDawarat } from "./InfoDawarat";
import { dawaratsAtom, dawaratsTotalPagesAtom, useDawarats, useDeleteDawarat } from "@/hooks/useDawarat.js";
import { fetchDawarat } from "@/services/dawarat.js";
import { fetchLevels } from "@/services/levels.js";
import { fetchTeachers } from "@/services/teachers.js";
import { extractApiErrors } from "@/config/axios.js";
import { notifyError } from "@/utils/feedback.js";
import { formatCurrency, translateStatus } from "@/utils/i18nDynamic.js";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import { ActionTooltip } from "@/Components/UI/ActionTooltip";
import { IconButton, StatusBadge } from "@/Components/UI/Primitives";

export function Dawarats({ minimal = false }) {
	const { t } = useTranslation();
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

	const { isLoading, error, reload } = useDawarats({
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

	const groupedRows = useMemo(
		() =>
			(dawarats ?? [])
				.filter((teacher) => teacher.groups?.length > 0)
				.map((teacher, idx) => ({
					key: teacher.id ?? teacher.user_id ?? idx,
					header:
						[teacher.user?.firstname, teacher.user?.phone_numbers]
							.filter(Boolean)
							.join(" / ") || t("roleTeacher"),
					onHeaderClick: teacher.user_id
						? () => navigate("/users/" + teacher.user_id)
						: undefined,
					rows: teacher.groups,
				})),
		[dawarats, navigate, t]
	);

	const columns = [
		{
			key: "module",
			header: t("dawarat"),
			sortable: true,
			sortKey: "module",
			cellClassName: "font-medium",
			render: (dawarat) =>
				[dawarat.module, dawarat.name].filter(Boolean).join(" ") || "—",
		},
		{
			key: "nb_session",
			header: t("fixedSessionsCount"),
			sortable: true,
			sortKey: "nb_session",
			hidden: Boolean(minimal),
			mono: true,
			cellClassName: "font-medium",
			render: (dawarat) => (
				<span className="font-mono-num">
					{t("sessionsUnit", { count: Number(dawarat.nb_session ?? 0) })}
				</span>
			),
		},
		{
			key: "capacity",
			header: t("availablePlaces"),
			sortable: true,
			sortKey: "capacity",
			hidden: Boolean(minimal),
			mono: true,
			render: (dawarat) => {
				const cap = Number(dawarat.capacity ?? 0);
				const activeCount =
					dawarat.tickets_count != null
						? Number(dawarat.tickets_count)
						: (dawarat.tickets?.filter((tk) => tk.status !== "canceled").length ?? 0);
				const remaining =
					dawarat.remaining_places != null
						? Number(dawarat.remaining_places)
						: Math.max(0, cap - activeCount);
				const tone = remaining > 5 ? "success" : remaining > 0 ? "warning" : "danger";
				return (
					<StatusBadge tone={tone}>
						<span className="font-mono-num">
							{remaining} / {cap}
						</span>
					</StatusBadge>
				);
			},
		},
		{
			key: "type",
			header: t("type"),
			sortable: true,
			sortKey: "type",
			hidden: Boolean(minimal),
			render: (dawarat) => (
				<StatusBadge tone="primary">
					{dawarat.type === "dawarat" ? t("oneTimeWorkshopBadge") : translateStatus(dawarat.type)}
				</StatusBadge>
			),
		},
		{
			key: "level",
			header: t("level"),
			render: (dawarat) =>
				[dawarat.level?.year, dawarat.level?.education, dawarat.level?.specialty]
					.filter(Boolean)
					.join(" ") || "—",
		},
		{
			key: "price_per_month",
			header: t("workshopTicketPrice"),
			mono: true,
			render: (dawarat) =>
				dawarat.price_per_month != null ? formatCurrency(dawarat.price_per_month, "DZD") : "—",
		},
		{
			key: "actions",
			header: t("commonActions"),
			type: "actions",
			align: "end",
			skeletonActions: 4,
			render: (dawarat) => {
				const isEditLoading = loadingEditId === dawarat.id;
				const isDeleting = deletingId === dawarat.id;
				return (
					<>
						<ActionTooltip label={t("registrationLink")}>
							<Link
								to={"/dawarat/" + dawarat.id + "/register"}
								aria-label={t("registrationLink")}
								onClick={(e) => e.stopPropagation()}
								className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-md-outline-variant bg-md-surface-low text-xs leading-none text-foreground transition-[border-radius,background-color,border-color] hover:border-md-outline hover:bg-md-surface-highest active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
							>
								<i className="fa-solid fa-link" aria-hidden="true" />
							</Link>
						</ActionTooltip>
						<IconButton
							tone="info"
							size="md"
							aria-label={t("dawaratInfo")}
							dataLabel={`dawarat-info-${dawarat.id}`}
							disabled={isRowActionBlocked}
							onClick={(e) => {
								e.stopPropagation();
								setSelected(dawarat);
								setInfoCard(true);
							}}
						>
							<i className="fa-solid fa-info" aria-hidden="true" />
						</IconButton>
						<IconButton
							tone="warning"
							size="md"
							aria-label={t("editDawarat")}
							dataLabel={`dawarat-edit-${dawarat.id}`}
							loading={isEditLoading}
							disabled={isRowActionBlocked}
							onClick={(e) => {
								e.stopPropagation();
								openEdit(dawarat.id);
							}}
						>
							<i className="fa-solid fa-pen-to-square" aria-hidden="true" />
						</IconButton>
						<IconButton
							tone="danger"
							size="md"
							aria-label={t("deleteDawarat")}
							dataLabel={`dawarat-delete-${dawarat.id}`}
							loading={isDeleting}
							disabled={isRowActionBlocked}
							onClick={(e) => {
								e.stopPropagation();
								deleteDawarat(dawarat.id);
							}}
						>
							<i className="fa-solid fa-trash" aria-hidden="true" />
						</IconButton>
					</>
				);
			},
		},
	];

	return (
		<SafeBoundary variant="section" title={t("dawaratListError")} onReset={reload}>
			<Dialog
				open={form}
				onClose={hide}
				size="xl"
				fixedHeight
				dataLabel="dawarat-form-dialog"
				closeLabel={t("close")}
				title={method === "edit" ? t("editDawarat") : t("dawaratForm")}
			>
				<DawaratForm action={method} data={selected} hide={hide} />
			</Dialog>

			<Dialog
				open={infoCard}
				onClose={hide}
				size="xl"
				fixedHeight
				dataLabel="dawarat-info-dialog"
				closeLabel={t("close")}
				title={t("dawaratInfo")}
			>
				{selected?.id ? <InfoDawarat id={selected.id} hide={hide} /> : null}
			</Dialog>

			<DataTable
				dataLabel="dawarats-table"
				title={
					!minimal ? (
						<div className="flex flex-wrap items-center gap-2">
							<h4 className="font-display text-base font-semibold text-foreground">
								{t("dawarat")}
							</h4>
							<StatusBadge tone="primary">{t("oneTimeWorkshopEvent")}</StatusBadge>
						</div>
					) : null
				}
				headerActions={
					!minimal ? (
						<ActionButton
							variant="primary"
							size="sm"
							dataLabel="add-dawarat-btn"
							onClick={() => showForm("add")}
						>
							<i className="fa-solid fa-plus" aria-hidden="true" />
							<span>{t("addDawarat")}</span>
						</ActionButton>
					) : null
				}
				toolbar={
					!minimal ? (
						<>
							<div className="flex min-w-[190px] flex-col gap-1">
								<label className="text-xs font-medium text-muted">
									{t("levelFilter")}
								</label>
								<SelectOption
									placeholder={t("selectLevel")}
									value={level}
									onChange={(option) => {
										setLevel(option || {});
										setCurrentPage(1);
									}}
									data={levels}
									page={levelPage}
									setPage={setLevelPage}
									withPagination={true}
									setSearch={setLevelSearch}
									lastPage={lastLevelPage}
								/>
							</div>
							<div className="flex min-w-[190px] flex-col gap-1">
								<label className="text-xs font-medium text-muted">
									{t("teacherFilter")}
								</label>
								<SelectOption
									placeholder={t("selectTeacher")}
									value={teacherId}
									onChange={(option) => {
										setTeacherId(option?.id || "");
										setCurrentPage(1);
									}}
									data={teachers}
									page={teacherPage}
									setPage={setTeacherPage}
									withPagination={true}
									setSearch={setTeacherSearch}
									lastPage={lastTeacherPage}
								/>
							</div>
						</>
					) : null
				}
				search={search}
				onSearchChange={(val) => {
					setSearch(val);
					setCurrentPage(1);
				}}
				searchPlaceholder={t("searchDawaratPlaceholder")}
				searchId={minimal ? "dawarat-search-minimal" : "dawarat-search"}
				error={error}
				onRetry={reload}
				retryLabel={t("commonRetry")}
				loading={isLoading}
				skeletonRows={6}
				columns={columns}
				groups={groupedRows}
				rowKey={(dawarat, idx) => dawarat.id ?? idx}
				sortBy={sortBy}
				sortDirection={sortDirection}
				onSort={toggleSort}
				emptyMessage={t("noDawaratFound")}
				pagination={{
					currentPage,
					totalPages: totalPages || 1,
					onPageChange: setCurrentPage,
					disabled: isLoading,
				}}
			/>
		</SafeBoundary>
	);
}
