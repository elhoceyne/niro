import { useMemo, useState } from "react";
import { FilePen, RefreshCw } from "lucide-react";
import moment from "moment";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router-dom";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import { IconButton, SectionHeader } from "@/Components/UI/Primitives";
import { useUserExams } from "@/hooks/useStudents.js";
import { StudentAnswers } from "@/Management/Exams/StudentAnswers";

function getExamScorePct(exam) {
	const totalScore = (exam?.answers ?? []).reduce(
		(total, answer) => total + (answer.score ?? 0),
		0
	);
	return exam?.nb_question
		? Math.min(100, Math.round(((totalScore / exam.nb_question) * 100) * 10) / 10)
		: 0;
}

export function MyExams() {
	const { t, i18n } = useTranslation();
	const navigate = useNavigate();
	const locale = i18n.language === "ar" ? "ar-DZ" : i18n.language === "fr" ? "fr-FR" : "en-US";
	const exams = useUserExams();
	const [selectedExam, setSelectedExam] = useState(null);
	const [search, setSearch] = useState("");
	const [sortBy, setSortBy] = useState("date");
	const [sortDirection, setSortDirection] = useState("desc");

	const handleSort = (column) => {
		if (sortBy === column) {
			setSortDirection((dir) => (dir === "asc" ? "desc" : "asc"));
		} else {
			setSortBy(column);
			setSortDirection("asc");
		}
	};

	const visibleExams = useMemo(() => {
		const term = search.trim().toLowerCase();
		const filtered = term
			? exams.filter((exam) =>
					(exam?.title || "").toLowerCase().includes(term)
				)
			: [...exams];

		const dir = sortDirection === "asc" ? 1 : -1;
		return filtered.sort((a, b) => {
			if (sortBy === "nb_question") {
				return ((a?.nb_question ?? 0) - (b?.nb_question ?? 0)) * dir;
			}
			if (sortBy === "score") {
				return (getExamScorePct(a) - getExamScorePct(b)) * dir;
			}
			if (sortBy === "date") {
				const timeA = a?.date ? new Date(a.date).getTime() : 0;
				const timeB = b?.date ? new Date(b.date).getTime() : 0;
				return (timeA - timeB) * dir;
			}
			return (
				(a?.title || "").localeCompare(b?.title || "", undefined, {
					sensitivity: "base",
				}) * dir
			);
		});
	}, [exams, search, sortBy, sortDirection]);

	const columns = [
		{
			key: "title",
			header: t("examLabel"),
			sortable: true,
			nowrap: false,
			cellClassName: "font-semibold text-foreground",
			render: (exam) => exam.title || t("untitledExam"),
		},
		{
			key: "date",
			header: t("dateLabel"),
			sortable: true,
			mono: true,
			cellClassName: "text-muted",
			render: (exam) => {
				if (!exam.date) return "—";
				const parsed = moment(exam.date);
				return parsed.isValid()
					? parsed.toDate().toLocaleString(locale, {
							day: "2-digit",
							month: "long",
							hour: "2-digit",
							minute: "2-digit",
							hour12: false,
						})
					: exam.date;
			},
		},
		{
			key: "nb_question",
			header: t("questionsLabel"),
			sortable: true,
			align: "center",
			mono: true,
			render: (exam) => exam.nb_question ?? 0,
		},
		{
			key: "score",
			header: t("scoreLabel"),
			sortable: true,
			align: "end",
			mono: true,
			cellClassName: "font-semibold",
			render: (exam) => `${getExamScorePct(exam)}%`,
		},
		{
			key: "actions",
			header: t("commonActions"),
			type: "actions",
			align: "end",
			skeletonActions: 1,
			render: (exam) => (
				<IconButton
					tone="info"
					size="sm"
					aria-label={t("viewAnswers")}
					onClick={(event) => {
						event.stopPropagation();
						setSelectedExam(exam);
					}}
				>
					<i className="fa-solid fa-info leading-none" aria-hidden="true" />
				</IconButton>
			),
		},
	];

	return (
		<SafeBoundary title={t("unableToLoadExams")} onReset={exams.reload}>
			<Dialog
				open={Boolean(selectedExam)}
				onClose={() => setSelectedExam(null)}
				title={t("examAnswers")}
				subtitle={selectedExam?.title || undefined}
				size="xl"
				fixedHeight
				closeLabel={t("close")}
			>
				<StudentAnswers answers={selectedExam?.answers ?? []} />
			</Dialog>

			<div className="flex w-full flex-col gap-6">
				<SectionHeader
					title={t("myExamsTitle")}
					subtitle={t("studentExamsSubtitle")}
					action={
						<div className="flex flex-wrap items-center gap-2">
							<ActionButton
								type="button"
								variant="primary"
								size="sm"
								data-label="student-open-exams-btn"
								onClick={() => navigate("/exams")}
							>
								<FilePen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
								<span>{t("availableExams", { defaultValue: "Available Exams" })}</span>
							</ActionButton>
							<ActionButton
								type="button"
								variant="secondary"
								size="sm"
								loading={exams.isLoading}
								loadingText={t("refreshing")}
								onClick={exams.reload}
							>
								<RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
								<span>{t("refresh")}</span>
							</ActionButton>
						</div>
					}
				/>

				<DataTable
					search={search}
					onSearchChange={setSearch}
					searchPlaceholder={t("searchExamsPlaceholder")}
					searchId="student-exams-search"
					error={exams.error}
					onRetry={exams.reload}
					retryLabel={t("commonRetry")}
					loading={exams.isLoading}
					skeletonRows={5}
					sortBy={sortBy}
					sortDirection={sortDirection}
					onSort={handleSort}
					columns={columns}
					data={visibleExams}
					rowKey={(exam, idx) => exam.id ?? idx}
					onRowClick={(exam) => setSelectedExam(exam)}
					emptyTitle={search.trim() ? t("noMatchingExams") : t("noExamsFound")}
					emptyDescription={
						search.trim()
							? t("adjustSearchQuery")
							: t("studentExamsEmptyDesc")
					}
				/>
			</div>
		</SafeBoundary>
	);
}
