import { useMemo } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ActionButton,
  DetailSkeleton,
  FormErrorBanner,
  SafeBoundary,
} from "@/Components/Resilience";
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
      <div className="flex flex-col gap-4">
        {!isPropMode && student_id && (
          <div className="flex items-center justify-between">
            <ActionButton
              variant="primary"
              onClick={() => navigate(`/students/${student_id}/exams`)}
            >
              <i className="fa-solid fa-arrow-left" /> Return to Student Exams
            </ActionButton>
            <h4 className="font-bold">Student Answers</h4>
          </div>
        )}

        {!isPropMode && error && (
          <div className="flex flex-col gap-2">
            <FormErrorBanner message={error} />
            <div>
              <ActionButton variant="secondary" onClick={reload}>
                Retry
              </ActionButton>
            </div>
          </div>
        )}

        {!isPropMode && isLoading ? (
          <DetailSkeleton />
        ) : answers.length === 0 ? (
          <div className="rounded-xl border border-border bg-surface p-6 text-center text-sm text-muted">
            No answers recorded for this exam.
          </div>
        ) : (
          <div className="grid xl:grid-cols-4 gap-4 md:grid-cols-2 grid-cols-1">
            {answers.map((answer, index) => (
              <div
                key={answer.id ?? index}
                className={
                  answer.score === 1
                    ? "w-full flex flex-col gap-2 shadow-lg rounded-lg p-4 bg-canvas"
                    : "w-full flex flex-col gap-2 shadow-lg rounded-lg p-4 bg-surface"
                }
              >
                <h6 className="font-bold">Question {index + 1}</h6>
                <h6>{answer.question?.content}</h6>
                <h6 className="uppercase font-medium underline">Choices:</h6>
                {answer.question?.choices?.map((choice, id) => (
                  <div key={choice.id ?? id} className="flex flex-row gap-4 items-center">
                    <label>
                      Option {id + 1}: {choice.content}
                    </label>
                  </div>
                ))}
                <div className="w-full font-medium">Answer: Option {answer.answer}</div>
              </div>
            ))}
          </div>
        )}
      </div>
    </SafeBoundary>
  );
}
