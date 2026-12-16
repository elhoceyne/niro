import { useCallback, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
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
import { getFileUrl } from "@/services/files.js";
import { translateApiMessage, translateStatus } from "@/utils/i18nDynamic.js";

const EDUCATION_KEYS = {
  preschool: "levelEduPreschool",
  "primary school": "levelEduPrimary",
  "middle school": "levelEduMiddle",
  "high school": "levelEduHigh",
  "higher education": "levelEduHigher",
};

const SPECIALTY_KEYS = {
  ccst: "levelSpecCcst",
  es: "levelSpecEs",
  ts: "levelSpecTs",
  mathematics: "levelSpecMath",
  ccl: "levelSpecCcl",
  literature: "levelSpecLit",
  languages: "levelSpecLang",
  philosophy: "levelSpecPhil",
};

function getExamAnswersForStudent(student, examId) {
  const answers = student?.answers ?? [];
  if (!examId) return answers;
  return answers.filter((a) => !a?.exam_id || String(a.exam_id) === String(examId));
}

function getStudentScorePct(student, nbQuestions, examId) {
  const totalScore = getExamAnswersForStudent(student, examId).reduce(
    (total, answer) => total + (answer.score ?? 0),
    0,
  );
  if (!nbQuestions) return 0;
  return Math.min(100, Math.round(((totalScore / nbQuestions) * 100) * 10) / 10);
}

function getExamStatusTone(status) {
  if (status === "closed") return "danger";
  if (status === "pending") return "warning";
  return "success";
}

function getExamStatusLabel(status, t) {
  const normalized = String(status || "").trim().toLowerCase();
  if (normalized === "opened") return t("examStatusOpened");
  if (normalized === "closed") return t("examStatusClosed");
  return translateStatus(normalized);
}

export function Exam() {
  const { t } = useTranslation();
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState(null);
  const [sortDirection, setSortDirection] = useState("asc");

  const { exam_id } = useParams();
  const navigate = useNavigate();

  const exam = useExam(exam_id);
  const questions = exam.questions ?? [];
  const students = useMemo(() => exam.students ?? [], [exam.students]);

  const formatLevel = useCallback(
    (level) => {
      if (!level) return "—";
      const eduKey = level.education
        ? EDUCATION_KEYS[String(level.education).trim().toLowerCase()]
        : null;
      const specKey = level.specialty
        ? SPECIALTY_KEYS[String(level.specialty).trim().toLowerCase()]
        : null;
      const edu = eduKey ? t(eduKey) : level.education;
      const year = level.year ? t("levelYearNum", { number: level.year }) : null;
      const spec = specKey ? t(specKey) : level.specialty;
      const parts = [year, edu, spec].filter(Boolean);
      return parts.length > 0 ? parts.join(" ") : "—";
    },
    [t],
  );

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

    const examId = exam.id ?? exam_id;
    const dir = sortDirection === "asc" ? 1 : -1;
    return filtered.sort((a, b) => {
      if (sortBy === "score") {
        return (
          (getStudentScorePct(a, exam.nb_question, examId) -
            getStudentScorePct(b, exam.nb_question, examId)) *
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
  }, [students, search, sortBy, sortDirection, exam.id, exam_id, exam.nb_question, formatLevel]);

  const columns = [
    {
      key: "name",
      header: t("colName"),
      sortable: true,
      cellClassName: "font-semibold text-foreground",
      render: (s) => s.user?.firstname || "—",
    },
    {
      key: "email",
      header: t("colEmail"),
      sortable: true,
      cellClassName: "text-muted",
      render: (s) => s.user?.email || "—",
    },
    {
      key: "level",
      header: t("level"),
      sortable: true,
      render: (s) => formatLevel(s.level),
    },
    {
      key: "score",
      header: t("examScore"),
      sortable: true,
      align: "end",
      mono: true,
      cellClassName: "font-semibold",
      render: (s) => `${getStudentScorePct(s, exam.nb_question, exam.id ?? exam_id)}%`,
    },
    {
      key: "actions",
      header: t("commonActions"),
      type: "actions",
      align: "end",
      skeletonActions: 1,
      render: (s) => (
        <IconButton
          tone="info"
          size="sm"
          dataLabel={`exam-student-answers-${s.id}`}
          onClick={(e) => {
            e.stopPropagation();
            setSelectedStudent(s);
          }}
          aria-label={t("viewStudentAnswers")}
        >
          <i className="fa-solid fa-info leading-none" aria-hidden="true" />
        </IconButton>
      ),
    },
  ];

  return (
    <SafeBoundary title={t("examDetailsLoadError")} onReset={exam.reload}>
      <Dialog
        open={Boolean(selectedStudent)}
        onClose={() => setSelectedStudent(null)}
        title={t("studentAnswersTitle")}
        closeLabel={t("close")}
        subtitle={
          selectedStudent?.user?.firstname ||
          selectedStudent?.user?.email ||
          undefined
        }
        size="xl"
        fixedHeight
      >
        <StudentAnswers
          answers={getExamAnswersForStudent(selectedStudent, exam.id ?? exam_id)}
        />
      </Dialog>

      <div data-label="exam-detail-page" className="flex w-full flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-md-outline-variant pb-4">
          <div className="flex flex-wrap items-center gap-3">
            <ActionButton
              variant="secondary"
              size="sm"
              data-label="exam-detail-back-btn"
              onClick={(e) => {
                e.stopPropagation();
                navigate("/exams");
              }}
            >
              <i
                className="fa-solid fa-arrow-left leading-none rtl:rotate-180"
                aria-hidden="true"
              />
              <span>{t("returnToExams")}</span>
            </ActionButton>
            <h4 className="font-display text-lg font-semibold text-foreground">
              {exam.title || (exam.isLoading ? t("examLoadingDots") : t("examDetails"))}
            </h4>
          </div>

          {!exam.isLoading && !exam.error && (
            <div className="flex flex-wrap items-center gap-2">
              {exam.status ? (
                <StatusBadge
                  tone={getExamStatusTone(exam.status)}
                  className="capitalize"
                >
                  {getExamStatusLabel(exam.status, t)}
                </StatusBadge>
              ) : null}
              <span className="font-mono-num rounded-full border border-md-outline-variant bg-md-surface-container px-3 py-1 text-xs font-medium text-muted">
                {questions.length === 1
                  ? t("examQuestionCountOne", { count: questions.length })
                  : t("examQuestionCountOther", { count: questions.length })}
              </span>
              <span className="font-mono-num rounded-full border border-md-outline-variant bg-md-surface-container px-3 py-1 text-xs font-medium text-muted">
                {students.length === 1
                  ? t("examSubmissionCountOne", { count: students.length })
                  : t("examSubmissionCountOther", { count: students.length })}
              </span>
            </div>
          )}
        </div>

        {exam.error && !exam.isLoading && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-danger/30 bg-danger/10 px-4 py-3">
            <FormErrorBanner
              message={translateApiMessage(exam.error)}
              className="flex-1 border-0 bg-transparent p-0"
            />
            <ActionButton variant="secondary" size="sm" onClick={exam.reload}>
              {t("commonRetry")}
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
                  ? t("optionNumber", { number: question.answer })
                  : String(question.answer)
                : "—";

              const audioSrc =
                question.audio_url ||
                (question.audio?.url ? getFileUrl(question.audio.url) : "");

              return (
                <div
                  key={question.id ?? index}
                  className="flex w-full flex-col gap-3 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5 text-start"
                >
                  <h5 className="font-display text-sm font-semibold text-foreground">
                    {t("questionNumber", { number: index + 1 })}
                  </h5>
                  <p className="text-sm leading-relaxed text-foreground">
                    {question.content || "—"}
                  </p>
                  {audioSrc && (
                    <div className="w-full">
                      <audio controls className="w-full" src={audioSrc}>
                        {t("audioNotSupported")}
                      </audio>
                    </div>
                  )}
                  {question.choices?.length > 0 && (
                    <div className="space-y-1.5">
                      <span className="block text-xs font-medium text-muted">
                        {t("examChoices")}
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
                              {t("optionNumber", { number: optionNumber })}: {choice.content}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                  <div className="mt-auto border-t border-md-outline-variant pt-2.5 text-xs font-semibold text-foreground">
                    {t("examAnswerLabel")}: {answerDisplay}
                  </div>
                </div>
              );
            })}
          </div>
        ) : !exam.error ? (
          <EmptyState
            title={t("examNoQuestionsTitle")}
            description={t("examNoQuestionsDesc")}
          />
        ) : null}

        <DataTable
          title={t("examSubmissionsTitle")}
          subtitle={t("examSubmissionsSub")}
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder={t("searchStudentsPlaceholder")}
          searchId="exam-students-search"
          retryLabel={t("commonRetry")}
          loading={exam.isLoading}
          skeletonRows={5}
          sortBy={sortBy}
          sortDirection={sortDirection}
          onSort={handleSort}
          columns={columns}
          data={visibleStudents}
          rowKey={(s, idx) => s.id ?? idx}
          onRowClick={(s) => navigate(`/students/${s.id}/exams`)}
          emptyTitle={search.trim() ? t("examNoMatchingStudents") : t("examNoSubmissionsTitle")}
          emptyDescription={
            search.trim()
              ? t("tryAdjustingSearch")
              : t("examNoSubmissionsDesc")
          }
        />
      </div>
    </SafeBoundary>
  );
}
