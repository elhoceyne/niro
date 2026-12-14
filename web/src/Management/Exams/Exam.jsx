import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  ActionButton,
  CardGridSkeleton,
  FormErrorBanner,
  SafeBoundary,
} from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import { EmptyState, IconButton, StatusBadge } from "@/Components/UI/Primitives";
import { StudentAnswers } from "./StudentAnswers";
import { useExam } from "@/hooks/useExams.js";

function getStudentScorePct(student, nbQuestions) {
  const totalScore = (student?.answers ?? []).reduce(
    (total, answer) => total + (answer.score ?? 0),
    0,
  );
  if (!nbQuestions) return 0;
  return Math.min(100, Math.round(((totalScore / nbQuestions) * 100) * 10) / 10);
}

function formatLevel(level) {
  const parts = [level?.year, level?.education, level?.specialty].filter(Boolean);
  return parts.length > 0 ? parts.join(" ") : "—";
}

function getExamStatusTone(status) {
  if (status === "closed") return "danger";
  if (status === "pending") return "warning";
  return "success";
}

export function Exam() {
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState(null);
  const [sortDirection, setSortDirection] = useState("asc");

  const { exam_id } = useParams();
  const navigate = useNavigate();

  const exam = useExam(exam_id);
  const questions = exam.questions ?? [];
  const students = useMemo(() => exam.students ?? [], [exam.students]);

  const handleSort = (columnKey) => {
    if (sortBy === columnKey) {
      setSortDirection((dir) => (dir === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(columnKey);
      setSortDirection("asc");
    }
  };

  const visibleStudents = useMemo(() => {
    const term = search.trim().toLowerCase();
    const filtered = term
      ? students.filter((s) => {
          const name = (s.user?.firstname || "").toLowerCase();
          const email = (s.user?.email || "").toLowerCase();
          const level = formatLevel(s.level).toLowerCase();
          return name.includes(term) || email.includes(term) || level.includes(term);
        })
      : [...students];

    if (!sortBy) return filtered;

    const dir = sortDirection === "asc" ? 1 : -1;
    return filtered.sort((a, b) => {
      if (sortBy === "score") {
        return (
          (getStudentScorePct(a, exam.nb_question) -
            getStudentScorePct(b, exam.nb_question)) *
          dir
        );
      }
      if (sortBy === "email") {
        return (
          (a.user?.email || "").localeCompare(b.user?.email || "", undefined, {
            sensitivity: "base",
          }) * dir
        );
      }
      if (sortBy === "level") {
        return (
          formatLevel(a.level).localeCompare(formatLevel(b.level), undefined, {
            sensitivity: "base",
          }) * dir
        );
      }
      return (
        (a.user?.firstname || "").localeCompare(b.user?.firstname || "", undefined, {
          sensitivity: "base",
        }) * dir
      );
    });
  }, [students, search, sortBy, sortDirection, exam.nb_question]);

  const columns = [
    {
      key: "name",
      header: "Name",
      sortable: true,
      cellClassName: "font-semibold text-foreground",
      render: (s) => s.user?.firstname || "—",
    },
    {
      key: "email",
      header: "Email",
      sortable: true,
      cellClassName: "text-muted",
      render: (s) => s.user?.email || "—",
    },
    {
      key: "level",
      header: "Level",
      sortable: true,
      render: (s) => formatLevel(s.level),
    },
    {
      key: "score",
      header: "Score",
      sortable: true,
      align: "end",
      mono: true,
      cellClassName: "font-semibold",
      render: (s) => `${getStudentScorePct(s, exam.nb_question)}%`,
    },
    {
      key: "actions",
      header: "Actions",
      type: "actions",
      align: "end",
      skeletonActions: 1,
      render: (s) => (
        <IconButton
          tone="info"
          size="sm"
          onClick={(e) => {
            e.stopPropagation();
            setSelectedStudent(s);
          }}
          aria-label="View student answers"
          title="View student answers"
        >
          <i className="fa-solid fa-info leading-none" aria-hidden="true" />
        </IconButton>
      ),
    },
  ];

  return (
    <SafeBoundary title="Unable to load exam details" onReset={exam.reload}>
      <Dialog
        open={Boolean(selectedStudent)}
        onClose={() => setSelectedStudent(null)}
        title="Student answers"
        subtitle={
          selectedStudent?.user?.firstname ||
          selectedStudent?.user?.email ||
          undefined
        }
        size="xl"
        fixedHeight
      >
        <StudentAnswers answers={selectedStudent?.answers ?? []} />
      </Dialog>

      <div className="flex w-full flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-md-outline-variant pb-4">
          <div className="flex flex-wrap items-center gap-3">
            <ActionButton
              variant="secondary"
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                navigate("/exams");
              }}
            >
              <i
                className="fa-solid fa-arrow-left leading-none rtl:rotate-180"
                aria-hidden="true"
              />
              <span>Return to exams</span>
            </ActionButton>
            <h4 className="font-display text-lg font-semibold text-foreground">
              {exam.title || (exam.isLoading ? "Loading exam..." : "Exam details")}
            </h4>
          </div>

          {!exam.isLoading && !exam.error && (
            <div className="flex flex-wrap items-center gap-2">
              {exam.status ? (
                <StatusBadge
                  tone={getExamStatusTone(exam.status)}
                  className="capitalize"
                >
                  {exam.status}
                </StatusBadge>
              ) : null}
              <span className="font-mono-num rounded-full border border-md-outline-variant bg-md-surface-container px-3 py-1 text-xs font-medium text-muted">
                {questions.length} {questions.length === 1 ? "question" : "questions"}
              </span>
              <span className="font-mono-num rounded-full border border-md-outline-variant bg-md-surface-container px-3 py-1 text-xs font-medium text-muted">
                {students.length} {students.length === 1 ? "submission" : "submissions"}
              </span>
            </div>
          )}
        </div>

        {exam.error && !exam.isLoading && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-danger/30 bg-danger/10 px-4 py-3">
            <FormErrorBanner
              message={exam.error}
              className="flex-1 border-0 bg-transparent p-0"
            />
            <ActionButton variant="secondary" size="sm" onClick={exam.reload}>
              Retry
            </ActionButton>
          </div>
        )}

        {exam.isLoading ? (
          <CardGridSkeleton count={4} columns={4} />
        ) : questions.length > 0 ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {questions.map((question, index) => {
              const hasAnswer =
                question.answer !== undefined &&
                question.answer !== null &&
                String(question.answer).trim() !== "";
              const answerDisplay = hasAnswer
                ? Number.isInteger(Number(question.answer))
                  ? `Option ${question.answer}`
                  : String(question.answer)
                : "—";

              return (
                <div
                  key={question.id ?? index}
                  className="flex w-full flex-col gap-3 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5 text-start"
                >
                  <h5 className="font-display text-sm font-semibold text-foreground">
                    Question {index + 1}
                  </h5>
                  <p className="text-sm leading-relaxed text-foreground">
                    {question.content || "—"}
                  </p>
                  {question.audio && (
                    <div className="w-full">
                      <audio controls className="w-full" src={question.audio_url}>
                        Your browser does not support the audio element.
                      </audio>
                    </div>
                  )}
                  {question.choices?.length > 0 && (
                    <div className="space-y-1.5">
                      <span className="block text-xs font-medium text-muted">
                        Choices
                      </span>
                      <div className="divide-y divide-md-outline-variant/60 border-y border-md-outline-variant/60">
                        {question.choices.map((choice, id) => {
                          const optionNumber = String(id + 1);
                          const isCorrectChoice =
                            hasAnswer && String(question.answer) === optionNumber;
                          return (
                            <div
                              key={choice.id ?? id}
                              className={`px-2 py-1.5 text-xs ${
                                isCorrectChoice
                                  ? "bg-success/10 font-medium text-foreground"
                                  : "text-foreground"
                              }`}
                            >
                              Option {optionNumber}: {choice.content}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                  <div className="mt-auto border-t border-md-outline-variant pt-2.5 text-xs font-semibold text-foreground">
                    Answer: {answerDisplay}
                  </div>
                </div>
              );
            })}
          </div>
        ) : !exam.error ? (
          <EmptyState
            title="No questions in this exam"
            description="Questions added to this exam will appear here."
          />
        ) : null}

        <DataTable
          title="Student submissions"
          subtitle="Click a row to open all student exams, or inspect answers for this exam."
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search students..."
          searchId="exam-students-search"
          loading={exam.isLoading}
          skeletonRows={5}
          sortBy={sortBy}
          sortDirection={sortDirection}
          onSort={handleSort}
          columns={columns}
          data={visibleStudents}
          rowKey={(s, idx) => s.id ?? idx}
          onRowClick={(s) => navigate(`/students/${s.id}/exams`)}
          emptyTitle={search.trim() ? "No matching students" : "No student submissions yet"}
          emptyDescription={
            search.trim()
              ? "Try adjusting your search query."
              : "Students who complete this exam will appear here."
          }
        />
      </div>
    </SafeBoundary>
  );
}
