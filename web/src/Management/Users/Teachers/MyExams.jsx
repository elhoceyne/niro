import { useNavigate } from "react-router-dom";
import moment from "moment/moment";
import { useTranslation } from "react-i18next";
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
import { translateStatus } from "@/utils/i18nDynamic.js";

export function MyExams() {
	const { t, i18n } = useTranslation();
	const locale = i18n.language === "ar" ? "ar-DZ" : i18n.language === "fr" ? "fr-FR" : "en-US";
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

	const formatExamStatus = (status) => {
		if (!status) return t("unknownLabel");
		if (status === "opened") return t("examStatusOpened");
		if (status === "closed") return t("examStatusClosed");
		return translateStatus(status);
	};

	return (
		<SafeBoundary title={t("unableToLoadExams")} onReset={reload}>
			<div className="flex w-full flex-col gap-6">
				<SectionHeader
					title={t("myExamsTitle")}
					subtitle={t("teacherExamsSubtitle")}
					action={
						<ActionButton
							type="button"
							variant="primary"
							size="sm"
							onClick={() => navigate("/exams/create")}
						>
							<i className="fa-solid fa-plus leading-none" aria-hidden="true" />
							<span>{t("createExam")}</span>
						</ActionButton>
					}
				/>

				{error && !isLoading ? (
					<div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-danger/30 bg-danger/10 px-4 py-3">
						<FormErrorBanner message={error} className="flex-1 border-0 bg-transparent p-0" />
						<ActionButton variant="secondary" size="sm" onClick={reload}>
							{t("commonRetry")}
						</ActionButton>
					</div>
				) : null}

				{isLoading ? (
					<CardGridSkeleton count={6} columns={3} />
				) : exams.length === 0 ? (
					!error ? (
						<EmptyState
							title={t("noExamsFound")}
							description={t("teacherExamsEmptyDesc")}
							actionLabel={t("createExam")}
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
							const parsedDate = exam.date ? moment(exam.date) : null;
							const formattedDate =
								parsedDate && parsedDate.isValid()
									? parsedDate.toDate().toLocaleString(locale, {
											day: "2-digit",
											month: "long",
											hour: "2-digit",
											minute: "2-digit",
											hour12: false,
										})
									: "—";

							return (
								<div
									key={exam.id ?? idx}
									onClick={() => navigate(`/exams/${exam.id}`)}
									className="flex cursor-pointer flex-col justify-between gap-4 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5 text-foreground transition-colors hover:border-primary/50 hover:bg-md-surface-low"
								>
									<div className="flex items-start justify-between gap-3">
										<div className="min-w-0 space-y-1.5">
											<h2 className="truncate font-display text-base font-semibold text-foreground">
												{exam.title || t("untitledExam")}
											</h2>
											<StatusBadge tone={statusTone} className="capitalize">
												{formatExamStatus(exam.status)}
											</StatusBadge>
										</div>

										<div className="flex shrink-0 items-center gap-1.5">
											{exam.status !== "opened" ? (
												<IconButton
													tone="success"
													size="md"
													loading={pendingId === exam.id}
													disabled={isRowBusy}
													title={t("openExam")}
													aria-label={t("openExam")}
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
													title={t("closeExam")}
													aria-label={t("closeExam")}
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
												title={t("examDetails")}
												aria-label={t("examDetails")}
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
												title={t("deleteExam")}
												aria-label={t("deleteExam")}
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
											<span className="text-muted">{t("dateLabel")}</span>
											<span className="font-mono-num font-medium text-foreground">
												{formattedDate}
											</span>
										</div>
										<div className="flex items-center justify-between gap-2">
											<span className="text-muted">{t("durationLabel")}</span>
											<span className="font-mono-num font-medium text-foreground">
												{exam.duration != null ? `${exam.duration} ${t("minutesShort")}` : "—"}
											</span>
										</div>
										<div className="flex items-center justify-between gap-2">
											<span className="text-muted">{t("questionsLabel")}</span>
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
											{t("takeExam")}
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
