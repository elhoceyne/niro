import { useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ActionButton,
  CardGridSkeleton,
  FormErrorBanner,
  SafeBoundary,
} from "@/Components/Resilience";
import { EmptyState, StatusBadge } from "@/Components/UI/Primitives";
import { useStudentExams } from "@/hooks/useExams.js";

export function StudentAnswers({ answers: answersProp }) {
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
      title="Unable to load student answers"
      onReset={!isPropMode ? reload : undefined}
    >
      <div className="flex w-full flex-col gap-4">
        {!isPropMode && student_id && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
            <ActionButton
              variant="primary"
              size="sm"
              onClick={() => navigate(`/students/${student_id}/exams`)}
            >
              <i
                className="fa-solid fa-arrow-left leading-none rtl:rotate-180"
                aria-hidden="true"
              />
              <span>Return to student exams</span>
            </ActionButton>
            <h4 className="font-display text-lg font-semibold text-foreground">
              Student answers
            </h4>
          </div>
        )}

        {!isPropMode && error && !isLoading && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger/30 bg-danger/10 px-4 py-3">
            <FormErrorBanner message={error} className="flex-1 border-0 bg-transparent p-0" />
            <ActionButton variant="secondary" size="sm" onClick={reload}>
              Retry
            </ActionButton>
          </div>
        )}

        {!isPropMode && isLoading ? (
          <CardGridSkeleton count={4} columns={4} />
        ) : answers.length === 0 ? (
          isPropMode || !error ? (
            <EmptyState
              title="No answers recorded"
              description="No answers were recorded for this exam."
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
              const isCorrect = answer.score === 1;
              const hasAnswer =
                answer.answer !== undefined &&
                answer.answer !== null &&
                String(answer.answer).trim() !== "";
              const statusTone = isCorrect ? "success" : hasAnswer ? "danger" : "neutral";
              const statusLabel = isCorrect
                ? "Correct"
                : hasAnswer
                  ? "Incorrect"
                  : "Unanswered";

              return (
                <div
                  key={answer.id ?? index}
                  className={
                    isCorrect
                      ? "flex w-full flex-col gap-3 rounded-xl border border-success/40 bg-success/5 p-4 text-start shadow-2xs"
                      : "flex w-full flex-col gap-3 rounded-xl border border-border bg-surface p-4 text-start shadow-2xs"
                  }
                >
                  <div className="flex items-center justify-between gap-2">
                    <h6 className="font-display text-sm font-semibold text-foreground">
                      Question {index + 1}
                    </h6>
                    <StatusBadge tone={statusTone}>{statusLabel}</StatusBadge>
                  </div>

                  <p className="text-sm leading-relaxed text-foreground">
                    {answer.question?.content || "—"}
                  </p>

                  {answer.question?.choices?.length > 0 && (
                    <div className="space-y-1.5">
                      <span className="block text-xs font-medium text-muted">
                        Choices
                      </span>
                      <div className="space-y-1">
                        {answer.question.choices.map((choice, id) => {
                          const optionNumber = String(id + 1);
                          const isSelected = hasAnswer && String(answer.answer) === optionNumber;
                          return (
                            <div
                              key={choice.id ?? id}
                              className={`rounded-md border px-2.5 py-1.5 text-xs ${
                                isSelected
                                  ? isCorrect
                                    ? "border-success/40 bg-success/10 font-medium text-foreground"
                                    : "border-primary/40 bg-primary/10 font-medium text-foreground"
                                  : "border-border/60 bg-surface-elevated/40 text-foreground"
                              }`}
                            >
                              Option {optionNumber}: {choice.content}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  <div className="mt-auto rounded-lg border border-border bg-surface-elevated/60 px-3 py-1.5 text-xs font-semibold text-foreground">
                    Answer: {hasAnswer ? `Option ${answer.answer}` : "No answer"}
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
