import { useNavigate } from "react-router-dom";
import moment from "moment/moment";
import {
	ActionButton,
	FormErrorBanner,
	SafeBoundary,
	TableSkeleton,
} from "@/Components/Resilience";
import { useTeacherExams } from "@/hooks/useTeachers.js";

export function MyExams() {
	const navigate = useNavigate();
	const {
		exams,
		isLoading,
		error,
		pendingId,
		deletingId,
		isPending,
		openExam,
		closeExam,
		deleteExam,
	} = useTeacherExams();

	return (
		<SafeBoundary>
			<div className="flex flex-col gap-4">
				<div className="flex flex-row items-center justify-between">
					<h1 className="text-xl font-bold text-foreground">Exams</h1>
					<ActionButton type="button" onClick={() => navigate("/exams/create")}>
						Create Exam
					</ActionButton>
				</div>

				<FormErrorBanner message={error} />

				{isLoading ? (
					<TableSkeleton rows={5} columns={4} />
				) : exams.length === 0 ? (
					<p className="rounded-xl border border-dashed border-border bg-surface p-8 text-center text-sm text-muted">
						No exams found.
					</p>
				) : (
					<div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
						{exams.map((exam, idx) => {
							const isRowBusy = isPending || pendingId === exam.id || deletingId === exam.id;
							return (
								<div
									key={exam.id ?? idx}
									onClick={() => navigate(`/exams/${exam.id}`)}
									className="flex cursor-pointer flex-col gap-4 rounded-xl border border-border bg-surface p-4 shadow-sm transition-shadow hover:shadow-md"
								>
									<div className="flex flex-row items-start justify-between gap-2">
										<div className="flex flex-col">
											<h2 className="text-base font-semibold text-foreground">{exam.title}</h2>
											<span
												className={`text-xs font-semibold capitalize ${
													exam.status === "closed"
														? "text-danger"
														: exam.status === "pending"
															? "text-warning"
															: "text-success"
												}`}
											>
												{exam.status}
											</span>
										</div>

										<div className="flex flex-col gap-1.5">
											{exam.status !== "opened" ? (
												<ActionButton
													type="button"
													variant="ghost"
													loading={pendingId === exam.id}
													disabled={isRowBusy}
													title="Open exam"
													onClick={(event) => {
														event.stopPropagation();
														openExam(exam.id);
													}}
													className="h-8 w-8 rounded-full p-0 text-success hover:bg-success/10"
												>
													<i className="fa-solid fa-lock-open" />
												</ActionButton>
											) : (
												<ActionButton
													type="button"
													variant="ghost"
													loading={pendingId === exam.id}
													disabled={isRowBusy}
													title="Close exam"
													onClick={(event) => {
														event.stopPropagation();
														closeExam(exam.id);
													}}
													className="h-8 w-8 rounded-full p-0 text-danger hover:bg-danger/10"
												>
													<i className="fa-solid fa-lock" />
												</ActionButton>
											)}
											<button
												type="button"
												title="Exam details"
												onClick={(event) => {
													event.stopPropagation();
													navigate(`/exams/${exam.id}`);
												}}
												className="flex h-8 w-8 items-center justify-center rounded-full bg-surface-elevated text-foreground hover:bg-accent"
											>
												<i className="fa-solid fa-info" />
											</button>
											<ActionButton
												type="button"
												variant="ghost"
												loading={deletingId === exam.id}
												disabled={isRowBusy}
												title="Delete exam"
												onClick={(event) => {
													event.stopPropagation();
													deleteExam(exam.id);
												}}
												className="h-8 w-8 rounded-full p-0 text-danger hover:bg-danger/10"
											>
												<i className="fa-solid fa-trash" />
											</ActionButton>
										</div>
									</div>

									<div className="flex flex-col gap-1.5 text-sm text-muted">
										<div className="flex flex-row gap-2">
											<span className="font-medium text-foreground">Date:</span>
											<span>{moment(exam.date).format("DD-MMMM hh:mm")}</span>
										</div>
										<div className="flex flex-row gap-2">
											<span className="font-medium text-foreground">Duration:</span>
											<span>{exam.duration}</span>
										</div>
										<div className="flex flex-row gap-2">
											<span className="font-medium text-foreground">Questions:</span>
											<span>{exam.nb_question}</span>
										</div>
									</div>

									{exam.status !== "closed" ? (
										<div className="flex flex-row-reverse">
											<ActionButton
												type="button"
												onClick={(event) => {
													event.stopPropagation();
													navigate(`/exams/${exam.id}/take`);
												}}
											>
												Take Exam
											</ActionButton>
										</div>
									) : null}
								</div>
							);
						})}
					</div>
				)}
			</div>
		</SafeBoundary>
	);
}
