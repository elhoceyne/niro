import { useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ActionButton,
  CardGridSkeleton,
  FormErrorBanner,
  SafeBoundary,
} from "@/Components/Resilience";
import { EmptyState, StatusBadge } from "@/Components/UI/Primitives";
import { useStudentExams } from "@/hooks/useExams.js";
import { translateApiMessage } from "@/utils/i18nDynamic.js";

export function StudentAnswers({ answers: answersProp }) {
  const { t } = useTranslation();
  const { student_id, exam_id } = useParams();
  const navigate = useNavigate();
  const isPropMode = answersProp !== undefined;

  const { exams, isLoading, error, reload } = useStudentExams(
    !isPropMode ? student_id : null,
  );

  const answers = useMemo(() => {
    if (isPropMode) {
      return Array.isArray(answersProp) ? answersProp : [];
    }
    const matchedExam = (exams ?? []).find((e) => String(e.id) === String(exam_id));
    return Array.isArray(matchedExam?.answers) ? matchedExam.answers : [];
  }, [isPropMode, answersProp, exams, exam_id]);

  return (
    <SafeBoundary
      title={t("studentAnswersLoadError")}
      onReset={!isPropMode ? reload : undefined}
    >
      <div data-label="student-answers-page" className="flex w-full flex-col gap-4">
        {!isPropMode && student_id && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-md-outline-variant pb-4">
            <ActionButton
              variant="primary"
              size="sm"
              data-label="student-answers-back-btn"
              onClick={() => navigate(`/students/${student_id}/exams`)}
            >
              <i
                className="fa-solid fa-arrow-left leading-none rtl:rotate-180"
                aria-hidden="true"
              />
              <span>{t("returnToStudentExams")}</span>
            </ActionButton>
            <h4 className="font-display text-lg font-semibold text-foreground">
              {t("studentAnswersTitle")}
            </h4>
          </div>
        )}

        {!isPropMode && error && !isLoading && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-danger/30 bg-danger/10 px-4 py-3">
            <FormErrorBanner
              message={translateApiMessage(error)}
              className="flex-1 border-0 bg-transparent p-0"
            />
            <ActionButton variant="secondary" size="sm" onClick={reload}>
              {t("commonRetry")}
            </ActionButton>
          </div>
        )}

        {!isPropMode && isLoading ? (
          <CardGridSkeleton count={4} columns={4} />
        ) : answers.length === 0 ? (
          isPropMode || !error ? (
            <EmptyState
              title={t("studentAnswersEmptyTitle")}
              description={t("studentAnswersEmptyDesc")}
            />
          ) : null
        ) : (
          <div
            className={
              isPropMode
                ? "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
                : "grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4"
            }
          >
            {answers.map((answer, index) => {
              const isCorrect = Number(answer.score) > 0;
              const hasAnswer =
                answer.answer !== undefined &&
                answer.answer !== null &&
                String(answer.answer).trim() !== "";
              const statusTone = isCorrect ? "success" : hasAnswer ? "danger" : "neutral";
              const statusLabel = isCorrect
                ? t("answerCorrect")
                : hasAnswer
                  ? t("answerIncorrect")
                  : t("answerUnanswered");

              return (
                <div
                  key={answer.id ?? index}
                  className={
                    isCorrect
                      ? "flex w-full flex-col gap-3 rounded-[24px] border border-success/40 bg-success/5 p-5 text-start"
                      : "flex w-full flex-col gap-3 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5 text-start"
                  }
                >
                  <div className="flex items-center justify-between gap-2">
                    <h6 className="font-display text-sm font-semibold text-foreground">
                      {t("questionNumber", { number: index + 1 })}
                    </h6>
                    <StatusBadge tone={statusTone}>{statusLabel}</StatusBadge>
                  </div>

                  <p className="text-sm leading-relaxed text-foreground">
                    {answer.question?.content || "—"}
                  </p>

                  {answer.question?.choices?.length > 0 && (
                    <div className="space-y-1.5">
                      <span className="block text-xs font-medium text-muted">
                        {t("examChoices")}
                      </span>
                      <div className="divide-y divide-md-outline-variant/60 border-y border-md-outline-variant/60">
                        {answer.question.choices.map((choice, id) => {
                          const optionNumber = String(id + 1);
                          const isSelected = hasAnswer && String(answer.answer) === optionNumber;
                          return (
                            <div
                              key={choice.id ?? id}
                              className={`px-2 py-1.5 text-xs ${
                                isSelected
                                  ? isCorrect
                                    ? "bg-success/10 font-medium text-foreground"
                                    : "bg-primary/10 font-medium text-foreground"
                                  : "text-foreground"
                              }`}
                            >
                              {t("optionNumber", { number: optionNumber })}: {choice.content}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="mt-auto border-t border-md-outline-variant pt-2.5 text-xs font-semibold text-foreground">
                    {t("examAnswerLabel")}:{" "}
                    {hasAnswer
                      ? t("optionNumber", { number: answer.answer })
                      : t("examNoAnswer")}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </SafeBoundary>
  );
}
