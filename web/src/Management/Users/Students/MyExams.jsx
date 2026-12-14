import { useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import moment from "moment";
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
			header: "Exam",
			sortable: true,
			nowrap: false,
			cellClassName: "font-semibold text-foreground",
			render: (exam) => exam.title || "Untitled exam",
		},
		{
			key: "date",
			header: "Date",
			sortable: true,
			mono: true,
			cellClassName: "text-muted",
			render: (exam) =>
				exam.date ? moment(exam.date).format("DD-MMMM hh:mm") : "—",
		},
		{
			key: "nb_question",
			header: "Questions",
			sortable: true,
			align: "center",
			mono: true,
			render: (exam) => exam.nb_question ?? 0,
		},
		{
			key: "score",
			header: "Score",
			sortable: true,
			align: "end",
			mono: true,
			cellClassName: "font-semibold",
			render: (exam) => `${getExamScorePct(exam)}%`,
		},
		{
			key: "actions",
			header: "Actions",
			type: "actions",
			align: "end",
			skeletonActions: 1,
			render: (exam) => (
				<IconButton
					tone="info"
					size="sm"
					title="View answers"
					aria-label="View answers"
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
		<SafeBoundary title="Unable to load exams" onReset={exams.reload}>
			<Dialog
				open={Boolean(selectedExam)}
				onClose={() => setSelectedExam(null)}
				title="Exam answers"
				subtitle={selectedExam?.title || undefined}
				size="xl"
				fixedHeight
			>
				<StudentAnswers answers={selectedExam?.answers ?? []} />
			</Dialog>

			<div className="flex w-full flex-col gap-6">
				<SectionHeader
					title="My exams"
					subtitle="Review your exams, question counts, scores, and recorded answers."
					action={
						<ActionButton
							type="button"
							variant="secondary"
							size="sm"
							loading={exams.isLoading}
							loadingText="Refreshing..."
							onClick={exams.reload}
						>
							<RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
							<span>Refresh</span>
						</ActionButton>
					}
				/>

				<DataTable
					search={search}
					onSearchChange={setSearch}
					searchPlaceholder="Search exams..."
					searchId="student-exams-search"
					error={exams.error}
					onRetry={exams.reload}
					loading={exams.isLoading}
					skeletonRows={5}
					sortBy={sortBy}
					sortDirection={sortDirection}
					onSort={handleSort}
					columns={columns}
					data={visibleExams}
					rowKey={(exam, idx) => exam.id ?? idx}
					onRowClick={(exam) => setSelectedExam(exam)}
					emptyTitle={search.trim() ? "No matching exams" : "No exams found"}
					emptyDescription={
						search.trim()
							? "Try adjusting your search query."
							: "Your completed and upcoming exams will appear here."
					}
				/>
			</div>
		</SafeBoundary>
	);
}
