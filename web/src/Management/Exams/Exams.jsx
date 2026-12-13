import { useAtom } from "jotai";
import { useNavigate } from "react-router-dom";
import moment from "moment/moment";
import {
  ActionButton,
  FormErrorBanner,
  InlineSpinner,
  SafeBoundary,
  TableSkeleton,
} from "@/Components/Resilience";
import { examsAtom, useExams, useExamActions } from "@/hooks/useExams.js";

export function Exams() {
  const [exams] = useAtom(examsAtom);
  const role = localStorage.getItem("role");
  const navigate = useNavigate();

  const { isLoading, error, reload } = useExams();
  const { openExam, closeExam, deleteExam, pendingId, deletingId, isPending } =
    useExamActions();

  return (
    <SafeBoundary title="Unable to load exams" onReset={reload}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-row justify-between items-center">
          <h4 className="font-bold text-foreground">Exams</h4>
          {role !== "student" && role !== "supervisor" && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                navigate("/exams/create");
              }}
              className="text-on-primary bg-primary hover:bg-primary-hover rounded-lg h-fit px-4 py-2 font-medium"
            >
              Create Exam
            </button>
          )}
        </div>

        {error && (
          <div className="flex flex-col gap-2">
            <FormErrorBanner message={error} />
            <div>
              <ActionButton variant="secondary" onClick={reload}>
                Retry
              </ActionButton>
            </div>
          </div>
        )}

        {isLoading ? (
          <TableSkeleton rows={4} columns={3} />
        ) : exams.length === 0 && !error ? (
          <p className="rounded-lg border border-dashed border-border bg-canvas/40 py-8 text-center text-sm text-muted">
            No exams found.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {exams.map((exam, id) => {
              const isToggling = pendingId === exam.id;
              const isDeleting = deletingId === exam.id;
              return (
                <div
                  key={exam.id ?? id}
                  className="rounded-lg border border-border bg-surface text-foreground shadow-sm flex flex-col gap-4 p-4 hover:shadow-md"
                >
                  <div className="flex flex-row justify-between">
                    <h4 className="font-medium flex flex-col">
                      {exam.title}
                      <span
                        className={
                          exam.status === "closed"
                            ? "text-danger"
                            : exam.status === "pending"
                              ? "text-warning"
                              : "text-success"
                        }
                      >
                        {exam.status}
                      </span>
                    </h4>
                    <div className="flex flex-row items-center justify-center gap-4">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate("/exams/" + exam.id);
                        }}
                        aria-label="Exam details"
                      >
                        <i className="fa-solid fa-info text-foreground hover:bg-accent hover:shadow-md p-2 rounded-full text-center" />
                      </button>
                      {role !== "student" && role !== "supervisor" && (
                        <>
                          {exam.status === "opened" ? (
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={(e) => {
                                e.stopPropagation();
                                closeExam(exam.id);
                              }}
                              aria-label="Close exam"
                              className="disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              {isToggling ? (
                                <InlineSpinner className="h-4 w-4 text-warning" />
                              ) : (
                                <i className="fa-solid fa-lock text-warning hover:bg-accent hover:shadow-md p-2 rounded-full text-center" />
                              )}
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={isPending}
                              onClick={(e) => {
                                e.stopPropagation();
                                openExam(exam.id);
                              }}
                              aria-label="Open exam"
                              className="disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              {isToggling ? (
                                <InlineSpinner className="h-4 w-4 text-success" />
                              ) : (
                                <i className="fa-solid fa-lock-open text-success hover:bg-accent hover:shadow-md p-2 rounded-full text-center" />
                              )}
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={isPending}
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteExam(exam.id);
                            }}
                            aria-label="Delete exam"
                            className="disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            {isDeleting ? (
                              <InlineSpinner className="h-4 w-4 text-danger" />
                            ) : (
                              <i className="fa-solid fa-trash text-danger hover:bg-accent hover:shadow-md p-2 rounded-full text-center" />
                            )}
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-col gap-2">
                    <div className="flex flex-row gap-2">
                      <label>date: </label>
                      <p>{moment(exam.date).format("DD-MMMM hh:mm")}</p>
                    </div>
                    <div className="flex flex-row gap-2">
                      <label>duration: </label>
                      <p>{exam.duration} min</p>
                    </div>
                    <div className="flex flex-row gap-2">
                      <label>questions: </label>
                      <p>{exam.nb_question}</p>
                    </div>
                  </div>
                  {exam.status === "opened" && (
                    <div className="flex flex-row w-full">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate("/exams/" + exam.id + "/take");
                        }}
                        className="text-on-primary w-full bg-primary hover:bg-primary-hover rounded-lg px-4 py-2 font-medium"
                      >
                        Take Exam
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </SafeBoundary>
  );
}
