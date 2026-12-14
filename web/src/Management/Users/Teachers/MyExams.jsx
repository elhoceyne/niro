import { useNavigate } from "react-router-dom";
import moment from "moment/moment";
import {
	ActionButton,
	CardGridSkeleton,
	FormErrorBanner,
	SafeBoundary,
} from "@/Components/Resilience";
import {
	EmptyState,
	IconButton,
	SectionHeader,
	StatusBadge,
} from "@/Components/UI/Primitives";
import { useTeacherExams } from "@/hooks/useTeachers.js";

export function MyExams() {
	const navigate = useNavigate();
	const {
		exams,
		isLoading,
		error,
		reload,
		pendingId,
		deletingId,
		isPending,
		openExam,
		closeExam,
		deleteExam,
	} = useTeacherExams();

	return (
		<SafeBoundary title="Unable to load exams" onReset={reload}>
			<div className="flex w-full flex-col gap-6">
				<SectionHeader
					title="My exams"
					subtitle="Manage exams you created, control availability, or preview an exam."
					action={
						<ActionButton
							type="button"
							variant="primary"
							size="sm"
							onClick={() => navigate("/exams/create")}
						>
							<i className="fa-solid fa-plus leading-none" aria-hidden="true" />
							<span>Create exam</span>
						</ActionButton>
					}
				/>

				{error && !isLoading ? (
					<div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-danger/30 bg-danger/10 px-4 py-3">
						<FormErrorBanner message={error} className="flex-1 border-0 bg-transparent p-0" />
						<ActionButton variant="secondary" size="sm" onClick={reload}>
							Retry
						</ActionButton>
					</div>
				) : null}

				{isLoading ? (
					<CardGridSkeleton count={6} columns={3} />
				) : exams.length === 0 ? (
					!error ? (
						<EmptyState
							title="No exams found"
							description="Create your first exam to share it with your students."
							actionLabel="Create exam"
							onAction={() => navigate("/exams/create")}
						/>
					) : null
				) : (
					<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
						{exams.map((exam, idx) => {
							const isRowBusy = isPending || pendingId === exam.id || deletingId === exam.id;
							const statusTone =
								exam.status === "closed"
									? "danger"
									: exam.status === "pending"
										? "warning"
										: "success";

							return (
								<div
									key={exam.id ?? idx}
									onClick={() => navigate(`/exams/${exam.id}`)}
									className="flex cursor-pointer flex-col justify-between gap-4 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5 text-foreground transition-colors hover:border-primary/50 hover:bg-md-surface-low"
								>
									<div className="flex items-start justify-between gap-3">
										<div className="min-w-0 space-y-1.5">
											<h2 className="truncate font-display text-base font-semibold text-foreground">
												{exam.title || "Untitled exam"}
											</h2>
											<StatusBadge tone={statusTone} className="capitalize">
												{exam.status || "unknown"}
											</StatusBadge>
										</div>

										<div className="flex shrink-0 items-center gap-1.5">
											{exam.status !== "opened" ? (
												<IconButton
													tone="success"
													size="md"
													loading={pendingId === exam.id}
													disabled={isRowBusy}
													title="Open exam"
													aria-label="Open exam"
													onClick={(event) => {
														event.stopPropagation();
														openExam(exam.id);
													}}
												>
													<i className="fa-solid fa-lock-open leading-none" aria-hidden="true" />
												</IconButton>
											) : (
												<IconButton
													tone="warning"
													size="md"
													loading={pendingId === exam.id}
													disabled={isRowBusy}
													title="Close exam"
													aria-label="Close exam"
													onClick={(event) => {
														event.stopPropagation();
														closeExam(exam.id);
													}}
												>
													<i className="fa-solid fa-lock leading-none" aria-hidden="true" />
												</IconButton>
											)}
											<IconButton
												tone="neutral"
												size="md"
												title="Exam details"
												aria-label="Exam details"
												onClick={(event) => {
													event.stopPropagation();
													navigate(`/exams/${exam.id}`);
												}}
											>
												<i className="fa-solid fa-info leading-none" aria-hidden="true" />
											</IconButton>
											<IconButton
												tone="danger"
												size="md"
												loading={deletingId === exam.id}
												disabled={isRowBusy}
												title="Delete exam"
												aria-label="Delete exam"
												onClick={(event) => {
													event.stopPropagation();
													deleteExam(exam.id);
												}}
											>
												<i className="fa-solid fa-trash leading-none" aria-hidden="true" />
											</IconButton>
										</div>
									</div>

									<div className="space-y-1.5 text-sm">
										<div className="flex items-center justify-between gap-2">
											<span className="text-muted">Date</span>
											<span className="font-mono-num font-medium text-foreground">
												{exam.date ? moment(exam.date).format("DD-MMMM hh:mm") : "—"}
											</span>
										</div>
										<div className="flex items-center justify-between gap-2">
											<span className="text-muted">Duration</span>
											<span className="font-mono-num font-medium text-foreground">
												{exam.duration != null ? `${exam.duration} min` : "—"}
											</span>
										</div>
										<div className="flex items-center justify-between gap-2">
											<span className="text-muted">Questions</span>
											<span className="font-mono-num font-medium text-foreground">
												{exam.nb_question ?? 0}
											</span>
										</div>
									</div>

									{exam.status !== "closed" ? (
										<ActionButton
											type="button"
											variant="primary"
											size="md"
											className="w-full"
											onClick={(event) => {
												event.stopPropagation();
												navigate(`/exams/${exam.id}/take`);
											}}
										>
											Take exam
										</ActionButton>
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
