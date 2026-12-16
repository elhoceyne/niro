import { useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowUpRight, Eye, Mail, Phone, RefreshCw } from "lucide-react";
import moment from "moment/moment";
import QRCode from "react-qr-code";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import { IconButton, StatusBadge } from "@/Components/UI/Primitives";
import { StudentAnswers } from "./StudentAnswers";
import { useStudentExams } from "@/hooks/useExams.js";
import { translateApiMessage } from "@/utils/i18nDynamic.js";

function formatPhones(raw) {
  if (Array.isArray(raw)) {
    return raw
      .map((p) => (typeof p === "string" ? p : p?.value))
      .filter(Boolean)
      .join(", ");
  }
  return raw || "";
}

function getExamScorePct(exam) {
  const totalScore = (exam?.answers ?? []).reduce(
    (total, answer) => total + (answer.score ?? 0),
    0,
  );
  return exam?.nb_question
    ? Math.min(100, Math.round((totalScore / exam.nb_question) * 1000) / 10)
    : 0;
}

function formatExamDate(value, language) {
  if (!value) return "—";
  const parsed = moment(value);
  if (!parsed.isValid()) return "—";
  const locale = language?.startsWith("ar")
    ? "ar-DZ"
    : language?.startsWith("fr")
      ? "fr-FR"
      : "en-US";
  return new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "long",
    hour: "2-digit",
    minute: "2-digit",
  }).format(parsed.toDate());
}

export function StudentExams() {
  const { t, i18n } = useTranslation();
  const [selectedExam, setSelectedExam] = useState(null);
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("date");
  const [sortDirection, setSortDirection] = useState("desc");
  const navigate = useNavigate();

  const { student_id } = useParams();
  const student = useStudentExams(student_id);

  const fullName =
    [student.user?.firstname, student.user?.lastname]
      .filter(Boolean)
      .join(" ")
      .trim() || t("roleStudent");
  const phoneDisplay = formatPhones(student.user?.phone_numbers);
  const exams = useMemo(
    () => (Array.isArray(student.exams) ? student.exams : []),
    [student.exams],
  );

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
          (exam?.title || "").toLowerCase().includes(term),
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
      header: t("examSingle"),
      sortable: true,
      nowrap: false,
      cellClassName: "font-semibold text-foreground",
      render: (exam) => exam.title || t("examsUntitled"),
    },
    {
      key: "date",
      header: t("examDate"),
      sortable: true,
      mono: true,
      cellClassName: "text-muted",
      render: (exam) => formatExamDate(exam.date, i18n.language),
    },
    {
      key: "nb_question",
      header: t("examQuestions"),
      sortable: true,
      align: "center",
      mono: true,
      render: (exam) => exam.nb_question ?? 0,
    },
    {
      key: "score",
      header: t("examScore"),
      sortable: true,
      align: "end",
      mono: true,
      cellClassName: "font-semibold",
      render: (exam) => `${getExamScorePct(exam)}%`,
    },
    {
      key: "actions",
      header: t("commonActions"),
      type: "actions",
      align: "end",
      skeletonActions: 1,
      render: (exam) => (
        <IconButton
          tone="info"
          size="sm"
          dataLabel={`student-exam-answers-${exam.id}`}
          onClick={(e) => {
            e.stopPropagation();
            setSelectedExam(exam);
          }}
          aria-label={t("viewStudentAnswers")}
        >
          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
        </IconButton>
      ),
    },
  ];

  return (
    <SafeBoundary title={t("studentExamsLoadError")} onReset={student.reload}>
      <Dialog
        open={Boolean(selectedExam)}
        onClose={() => setSelectedExam(null)}
        title={t("studentAnswersTitle")}
        closeLabel={t("close")}
        subtitle={selectedExam?.title || undefined}
        size="xl"
        fixedHeight
      >
        <StudentAnswers answers={selectedExam?.answers ?? []} />
      </Dialog>

      <div data-label="student-exams-page" className="flex w-full flex-col gap-4">
        {student.isLoading ? (
          <div className="flex w-full animate-pulse flex-col-reverse justify-between gap-4 rounded-[24px] border border-md-outline-variant bg-md-surface-low p-5 md:flex-row md:items-center">
            <div className="flex flex-1 flex-col gap-2.5">
              <div className="flex items-center gap-2.5">
                <div className="h-5 w-44 rounded-full bg-skeleton" />
                <div className="h-5 w-16 rounded-full bg-skeleton" />
              </div>
              <div className="flex flex-wrap gap-3">
                <div className="h-4 w-48 rounded-full bg-skeleton" />
                <div className="h-4 w-32 rounded-full bg-skeleton" />
              </div>
              <div className="pt-1">
                <div className="h-8 w-28 rounded-full bg-skeleton" />
              </div>
            </div>
            <div className="h-20 w-20 shrink-0 rounded-2xl bg-skeleton" />
          </div>
        ) : student.user ? (
          <div className="flex w-full flex-col-reverse justify-between gap-4 rounded-[24px] border border-md-outline-variant bg-md-surface-low p-5 md:flex-row md:items-center">
            <div className="flex min-w-0 flex-1 flex-col gap-2 text-start text-foreground">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-display text-lg font-semibold capitalize text-foreground">
                  {fullName}
                </h1>
                <StatusBadge tone="primary">{t("roleStudent")}</StatusBadge>
              </div>

              {(student.user?.email || phoneDisplay) && (
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
                  {student.user?.email && (
                    <span className="inline-flex items-center gap-1.5">
                      <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span className="truncate">{student.user.email}</span>
                    </span>
                  )}
                  {phoneDisplay && (
                    <span className="font-mono-num inline-flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{phoneDisplay}</span>
                    </span>
                  )}
                </div>
              )}

              {student.user_id && (
                <div className="pt-1">
                  <ActionButton
                    variant="secondary"
                    size="sm"
                    data-label="student-profile-btn"
                    onClick={() => navigate(`/users/${student.user_id}`)}
                  >
                    <span>{t("viewProfile")}</span>
                    <ArrowUpRight
                      className="h-3.5 w-3.5 shrink-0 rtl:-scale-x-100"
                      aria-hidden="true"
                    />
                  </ActionButton>
                </div>
              )}
            </div>

            {student.user_id && (
              <div className="aspect-square w-20 shrink-0 rounded-2xl border border-md-outline-variant bg-white p-1.5">
                <QRCode
                  value={String(student.user_id)}
                  style={{ height: "100%", width: "100%" }}
                />
              </div>
            )}
          </div>
        ) : null}

        <DataTable
          title={t("examsTitle")}
          subtitle={t("studentExamsSub")}
          headerActions={
            <ActionButton
              type="button"
              variant="secondary"
              size="sm"
              data-label="student-exams-refresh-btn"
              loading={student.isLoading}
              loadingText={t("refreshing")}
              onClick={student.reload}
            >
              <RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t("refresh")}</span>
            </ActionButton>
          }
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder={t("searchExamsPlaceholder")}
          searchId="student-exams-search"
          error={translateApiMessage(student.error)}
          onRetry={student.reload}
          retryLabel={t("commonRetry")}
          loading={student.isLoading}
          skeletonRows={5}
          sortBy={sortBy}
          sortDirection={sortDirection}
          onSort={handleSort}
          columns={columns}
          data={visibleExams}
          rowKey={(exam, idx) => exam.id ?? idx}
          onRowClick={(exam) => setSelectedExam(exam)}
          emptyTitle={search.trim() ? t("examNoMatchingExams") : t("examsEmptyTitle")}
          emptyDescription={
            search.trim()
              ? t("tryAdjustingSearch")
              : t("studentExamsEmptyDesc")
          }
        />
      </div>
    </SafeBoundary>
  );
}
