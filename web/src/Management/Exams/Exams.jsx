import { useAtom } from "jotai";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import moment from "moment/moment";
import {
  ActionButton,
  CardGridSkeleton,
  FormErrorBanner,
  SafeBoundary,
} from "@/Components/Resilience";
import { EmptyState, IconButton, StatusBadge } from "@/Components/UI/Primitives";
import { examsAtom, useExams, useExamActions } from "@/hooks/useExams.js";
import { translateApiMessage, translateStatus } from "@/utils/i18nDynamic.js";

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

function getExamStatusLabel(status, t) {
  if (!status) return t("commonUnknown");
  const normalized = String(status).trim().toLowerCase();
  if (normalized === "opened") return t("examStatusOpened");
  if (normalized === "closed") return t("examStatusClosed");
  return translateStatus(normalized);
}

export function Exams() {
  const { t, i18n } = useTranslation();
  const [exams] = useAtom(examsAtom);
  const role = localStorage.getItem("role");
  const canManage = !["student", "parent", "supervisor"].includes(role);
  const navigate = useNavigate();

  const { isLoading, error, reload } = useExams();
  const { openExam, closeExam, deleteExam, pendingId, deletingId, isPending } =
    useExamActions();

  return (
    <SafeBoundary title={t("examsLoadError")} onReset={reload}>
      <div data-label="exams-page" className="flex w-full flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-md-outline-variant pb-4">
          <div className="flex items-center gap-2.5">
            <h4 className="font-display text-lg font-semibold text-foreground">
              {t("examsTitle")}
            </h4>
            {!isLoading && exams.length > 0 && (
              <span className="font-mono-num rounded-full border border-md-outline-variant bg-md-surface-container px-2.5 py-0.5 text-xs font-medium text-muted">
                {exams.length}
              </span>
            )}
          </div>
          {canManage && (
            <ActionButton
              variant="primary"
              size="sm"
              data-label="create-exam-btn"
              onClick={(e) => {
                e.stopPropagation();
                navigate("/exams/create");
              }}
            >
              <i className="fa-solid fa-plus leading-none" aria-hidden="true" />
              <span>{t("examsCreate")}</span>
            </ActionButton>
          )}
        </div>

        {error && !isLoading && (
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

        {isLoading ? (
          <CardGridSkeleton count={3} columns={3} />
        ) : exams.length === 0 ? (
          !error ? (
            <EmptyState
              title={t("examsEmptyTitle")}
              description={t("examsEmptyDesc")}
              actionLabel={canManage ? t("examsCreate") : undefined}
              onAction={canManage ? () => navigate("/exams/create") : undefined}
            />
          ) : null
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {exams.map((exam, id) => {
              const isToggling = pendingId === exam.id;
              const isDeleting = deletingId === exam.id;
              const statusTone =
                exam.status === "closed"
                  ? "danger"
                  : exam.status === "pending"
                    ? "warning"
                    : "success";
              return (
                <div
                  key={exam.id ?? id}
                  data-label={`exam-card-${exam.id}`}
                  className="flex flex-col justify-between gap-4 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5 text-foreground transition-colors hover:border-primary/40 hover:bg-md-surface-low/50"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1.5">
                      <h5 className="truncate font-display text-base font-semibold text-foreground">
                        {exam.title || t("examsUntitled")}
                      </h5>
                      <StatusBadge tone={statusTone} className="capitalize">
                        {getExamStatusLabel(exam.status, t)}
                      </StatusBadge>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <IconButton
                        tone="neutral"
                        size="md"
                        data-label={`exam-info-${exam.id}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate("/exams/" + exam.id);
                        }}
                        aria-label={t("examDetails")}
                      >
                        <i className="fa-solid fa-info leading-none" aria-hidden="true" />
                      </IconButton>
                      {canManage && (
                        <>
                          {exam.status === "opened" ? (
                            <IconButton
                              tone="warning"
                              size="md"
                              loading={isToggling}
                              disabled={isPending}
                              data-label={`exam-close-${exam.id}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                closeExam(exam.id);
                              }}
                              aria-label={t("examClose")}
                            >
                              <i className="fa-solid fa-lock leading-none" aria-hidden="true" />
                            </IconButton>
                          ) : (
                            <IconButton
                              tone="success"
                              size="md"
                              loading={isToggling}
                              disabled={isPending}
                              data-label={`exam-open-${exam.id}`}
                              onClick={(e) => {
                                e.stopPropagation();
                                openExam(exam.id);
                              }}
                              aria-label={t("examOpen")}
                            >
                              <i className="fa-solid fa-lock-open leading-none" aria-hidden="true" />
                            </IconButton>
                          )}
                          <IconButton
                            tone="danger"
                            size="md"
                            loading={isDeleting}
                            disabled={isPending}
                            data-label={`exam-delete-${exam.id}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              deleteExam(exam.id);
                            }}
                            aria-label={t("examDelete")}
                          >
                            <i className="fa-solid fa-trash leading-none" aria-hidden="true" />
                          </IconButton>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="divide-y divide-md-outline-variant/60 border-t border-md-outline-variant pt-1.5 text-sm">
                    <div className="flex items-center justify-between gap-2 py-1.5">
                      <span className="text-muted">{t("examDate")}</span>
                      <span className="font-mono-num font-medium text-foreground">
                        {formatExamDate(exam.date, i18n.language)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 py-1.5">
                      <span className="text-muted">{t("examDuration")}</span>
                      <span className="font-mono-num font-medium text-foreground">
                        {exam.duration != null
                          ? t("examDurationMinutesValue", { count: exam.duration })
                          : "—"}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 py-1.5">
                      <span className="text-muted">{t("examQuestions")}</span>
                      <span className="font-mono-num font-medium text-foreground">
                        {exam.nb_question ?? 0}
                      </span>
                    </div>
                  </div>

                  {role === "student" && exam.status === "opened" && (
                    <ActionButton
                      variant="primary"
                      className="w-full"
                      data-label={`exam-take-${exam.id}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate("/exams/" + exam.id + "/take");
                      }}
                    >
                      {t("examTake")}
                    </ActionButton>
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
