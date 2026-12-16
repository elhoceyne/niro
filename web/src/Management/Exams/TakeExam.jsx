import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useBlocker, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  FileText,
  Layers,
} from "lucide-react";
import warningSound from "@/assets/audio/warning.wav";
import {
  ActionButton,
  FormErrorBanner,
  SafeBoundary,
} from "@/Components/Resilience";
import { Dialog } from "@/Components/UI/Dialog";
import {
  EmptyState,
  IconButton,
  StatusBadge,
} from "@/Components/UI/Primitives";
import { useExamRaw, useSubmitExam } from "@/hooks/useExams.js";
import { getFileUrl } from "@/services/files.js";
import { translateApiMessage } from "@/utils/i18nDynamic.js";

const INITIAL_MAX_TAB_SWITCHES = 5;

function formatRemainingTime(totalSeconds) {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const pad = (n) => String(n).padStart(2, "0");

  if (hours > 0) {
    return `${hours}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${minutes}:${pad(seconds)}`;
}

function ExamLoadingSkeleton({ ariaLabel }) {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label={ariaLabel}
      className="mx-auto flex w-full max-w-3xl animate-pulse flex-col gap-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[20px] border border-md-outline-variant bg-md-surface-low px-4 py-3">
        <div className="flex items-center gap-1.5">
          {Array.from({ length: 5 }).map((_, idx) => (
            <div key={idx} className="h-8 w-8 rounded-full bg-skeleton" />
          ))}
        </div>
        <div className="h-4 w-24 rounded-full bg-skeleton" />
      </div>

      <div className="flex flex-col gap-4 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <div className="h-4 w-28 rounded-full bg-skeleton" />
          <div className="h-5 w-20 rounded-full bg-skeleton" />
        </div>
        <div className="space-y-2">
          <div className="h-5 w-11/12 rounded-full bg-skeleton" />
          <div className="h-5 w-2/3 rounded-full bg-skeleton" />
        </div>
        <div className="space-y-2.5 pt-2">
          <div className="h-3.5 w-16 rounded-full bg-skeleton" />
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-11 w-full rounded-2xl border border-md-outline-variant bg-md-surface-low"
            />
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between pt-1">
        <div className="h-9 w-28 rounded-full bg-skeleton" />
        <div className="h-9 w-28 rounded-full bg-skeleton" />
      </div>
    </div>
  );
}

export function TakeExam() {
  const { t } = useTranslation();
  const [maxTabSwitch, setMaxTabSwitch] = useState(INITIAL_MAX_TAB_SWITCHES);
  const [viewAll, setViewAll] = useState(false);
  const [examLoaded, setExamLoaded] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [currentQuestion, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [remainingTime, setRemainingTime] = useState(0);
  const [tabSwitchWarningOpen, setTabSwitchWarningOpen] = useState(false);
  const [confirmFinishOpen, setConfirmFinishOpen] = useState(false);

  const answersRef = useRef([]);
  const allowLeaveRef = useRef(false);
  const autoSubmittedRef = useRef(false);
  const maxTabSwitchRef = useRef(INITIAL_MAX_TAB_SWITCHES);
  const initializedExamIdRef = useRef(null);
  const questionRefs = useRef([]);

  const { exam_id } = useParams();
  const navigate = useNavigate();

  const rawExam = useExamRaw(exam_id);
  const { dispatch, isPending, error: submitError } = useSubmitExam(exam_id, () => {
    allowLeaveRef.current = true;
    setBlocked(false);
    setConfirmFinishOpen(false);
    setTabSwitchWarningOpen(false);
    document.title = "Niro";
    navigate("/exams");
  });

  const questions = useMemo(
    () => (Array.isArray(rawExam.questions) ? rawExam.questions : []),
    [rawExam.questions],
  );
  const totalQuestions = questions.length || parseInt(rawExam.nb_question, 10) || 0;
  const answeredCount = useMemo(
    () =>
      answers.filter(
        (a) => a?.answer !== "" && a?.answer !== undefined && a?.answer !== null,
      ).length,
    [answers],
  );
  const unansweredCount = Math.max(0, totalQuestions - answeredCount);

  const isExamOpened = rawExam.status === "opened";

  const submitAnswersNow = useCallback(() => {
    if (!isExamOpened) return Promise.resolve({ success: false });
    return dispatch({ answers: answersRef.current });
  }, [dispatch, isExamOpened]);

  const handleFinish = () => {
    if (unansweredCount > 0) {
      setConfirmFinishOpen(true);
      return;
    }
    submitAnswersNow();
  };

  const shouldBlock = useCallback(
    ({ currentLocation, nextLocation }) =>
      !allowLeaveRef.current && currentLocation.pathname !== nextLocation.pathname,
    [],
  );
  const blocker = useBlocker(shouldBlock);

  useEffect(() => {
    return () => {
      document.title = "Niro";
    };
  }, []);

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  useEffect(() => {
    const loadedExamId = rawExam.exam?.id;
    if (!loadedExamId || rawExam.status !== "opened") return;
    if (initializedExamIdRef.current === loadedExamId) return;

    const count =
      (Array.isArray(questions) ? questions.length : 0) ||
      parseInt(rawExam.nb_question, 10) ||
      0;
    if (!count) return;

    initializedExamIdRef.current = loadedExamId;
    const initialAnswers = Array.from({ length: count }, (_, index) => ({
      answer: "",
      question_id: questions?.[index]?.id,
      score: 0,
    }));
    answersRef.current = initialAnswers;
    setAnswers(initialAnswers);
    setCurrentQuestion(0);
    setRemainingTime((rawExam.duration || 0) * 60);
    maxTabSwitchRef.current = INITIAL_MAX_TAB_SWITCHES;
    setMaxTabSwitch(INITIAL_MAX_TAB_SWITCHES);
    autoSubmittedRef.current = false;
    allowLeaveRef.current = false;
    setExamLoaded(true);
    setBlocked(true);
  }, [rawExam.exam?.id, rawExam.status, rawExam.nb_question, rawExam.duration, questions]);

  useEffect(() => {
    if (blocker.state === "blocked" && !blocked) {
      blocker.proceed?.();
    }
  }, [blocker, blocked]);

  useEffect(() => {
    const handleVisibilityChange = async () => {
      if (document.visibilityState === "hidden") {
        if (autoSubmittedRef.current) return;
        const nextRemaining = Math.max(0, maxTabSwitchRef.current - 1);
        maxTabSwitchRef.current = nextRemaining;
        setMaxTabSwitch(nextRemaining);

        if (nextRemaining <= 0) {
          autoSubmittedRef.current = true;
          setTabSwitchWarningOpen(false);
          document.title = "Niro";
          const res = await submitAnswersNow();
          if (!res?.success) {
            autoSubmittedRef.current = false;
          }
          return;
        }
        document.title = t("examInProgressTitle");

        try {
          const audioElement = new Audio(warningSound);
          audioElement.play().catch(() => {});
        } catch {
          // Ignore audio playback restrictions
        }
        setTabSwitchWarningOpen(true);
      } else {
        document.title = "Niro";
      }
    };

    const handleBeforeUnload = (event) => {
      const message = t("examLeaveBrowserWarning");
      event.returnValue = message;
      return message;
    };

    const preventDefault = (e) => e.preventDefault();

    if (examLoaded) {
      document.addEventListener("copy", preventDefault);
      document.addEventListener("paste", preventDefault);
      document.addEventListener("contextmenu", preventDefault);
      document.addEventListener("visibilitychange", handleVisibilityChange);
      window.addEventListener("beforeunload", handleBeforeUnload);

      return () => {
        document.removeEventListener("copy", preventDefault);
        document.removeEventListener("paste", preventDefault);
        document.removeEventListener("contextmenu", preventDefault);
        document.removeEventListener("visibilitychange", handleVisibilityChange);
        window.removeEventListener("beforeunload", handleBeforeUnload);
      };
    }
  }, [examLoaded, submitAnswersNow, t]);

  useEffect(() => {
    if (!examLoaded || !(rawExam.duration > 0)) return;
    const countdown = setInterval(() => {
      setRemainingTime((prevTime) => (prevTime > 0 ? prevTime - 1 : 0));
    }, 1000);
    return () => clearInterval(countdown);
  }, [examLoaded, rawExam.duration]);

  useEffect(() => {
    if (
      examLoaded &&
      rawExam.duration > 0 &&
      remainingTime === 0 &&
      !autoSubmittedRef.current
    ) {
      autoSubmittedRef.current = true;
      submitAnswersNow();
    }
  }, [examLoaded, rawExam.duration, remainingTime, submitAnswersNow]);

  const timerToneClass =
    remainingTime <= 60
      ? "border-danger/40 bg-danger/10 text-danger"
      : remainingTime <= 300
        ? "border-warning/40 bg-warning/10 text-warning"
        : "border-md-outline-variant bg-md-surface-container text-foreground";

  const handleSelectQuestion = (index) => {
    setCurrentQuestion(index);
    if (viewAll) {
      questionRefs.current[index]?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }
  };

  return (
    <SafeBoundary title={t("examLoadError")} onReset={rawExam.reload}>
      <Dialog
        open={blocker.state === "blocked" && blocked}
        onClose={() => blocker.reset?.()}
        title={t("examLeaveTitle")}
        closeLabel={t("close")}
        subtitle={rawExam.title || undefined}
        size="sm"
        footer={
          <>
            <ActionButton
              type="button"
              variant="secondary"
              size="sm"
              data-label="take-exam-leave-stay"
              onClick={() => blocker.reset?.()}
            >
              {t("examStay")}
            </ActionButton>
            <ActionButton
              type="button"
              variant="danger"
              size="sm"
              data-label="take-exam-leave-confirm"
              onClick={() => {
                allowLeaveRef.current = true;
                setBlocked(false);
                document.title = "Niro";
              }}
            >
              {t("examConfirmLeave")}
            </ActionButton>
          </>
        }
      >
        <div className="flex w-full items-start gap-3 rounded-[20px] border border-warning/30 bg-warning/10 p-4 text-start text-sm text-foreground">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warning" aria-hidden="true" />
          <p className="leading-relaxed">
            {t("examLeaveWarning")}
          </p>
        </div>
      </Dialog>

      <Dialog
        open={tabSwitchWarningOpen}
        onClose={() => setTabSwitchWarningOpen(false)}
        title={t("examTabSwitchTitle")}
        closeLabel={t("close")}
        subtitle={rawExam.title || undefined}
        size="sm"
        footer={
          <ActionButton
            type="button"
            variant="primary"
            size="sm"
            data-label="take-exam-tab-continue"
            onClick={() => setTabSwitchWarningOpen(false)}
          >
            {t("examContinue")}
          </ActionButton>
        }
      >
        <div className="flex w-full flex-col gap-3 text-start text-sm text-foreground">
          <div className="flex items-start gap-3 rounded-[20px] border border-warning/30 bg-warning/10 p-4">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warning" aria-hidden="true" />
            <p className="leading-relaxed">
              {t("examTabSwitchDesc")}
            </p>
          </div>
          <p className="text-xs text-muted">
            {t("examRemainingWarnings")}{" "}
            <span className="font-mono-num font-semibold text-foreground">{maxTabSwitch}</span>
          </p>
        </div>
      </Dialog>

      <Dialog
        open={confirmFinishOpen}
        onClose={() => {
          if (!isPending) setConfirmFinishOpen(false);
        }}
        title={t("examSubmitTitle")}
        closeLabel={t("close")}
        subtitle={rawExam.title || undefined}
        size="sm"
        footer={
          <>
            <ActionButton
              type="button"
              variant="secondary"
              size="sm"
              data-label="take-exam-finish-cancel"
              disabled={isPending}
              onClick={() => setConfirmFinishOpen(false)}
            >
              {t("examKeepAnswering")}
            </ActionButton>
            <ActionButton
              type="button"
              variant="primary"
              size="sm"
              data-label="take-exam-finish-confirm"
              loading={isPending}
              loadingText={t("examSubmitting")}
              onClick={async () => {
                const res = await submitAnswersNow();
                if (res && !res.success) {
                  setConfirmFinishOpen(false);
                }
              }}
            >
              {t("examSubmitButton")}
            </ActionButton>
          </>
        }
      >
        <div className="flex w-full flex-col gap-3 text-start text-sm text-foreground">
          <div className="flex items-start gap-3 rounded-[20px] border border-warning/30 bg-warning/10 p-4">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-warning" aria-hidden="true" />
            <p className="leading-relaxed">
              {unansweredCount === 1
                ? t("examUnansweredConfirmOne", { count: unansweredCount })
                : t("examUnansweredConfirmOther", { count: unansweredCount })}
            </p>
          </div>
        </div>
      </Dialog>

      <div data-label="take-exam-page" className="flex w-full flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-md-outline-variant pb-4">
          <ActionButton
            variant="secondary"
            size="sm"
            data-label="take-exam-back-btn"
            onClick={(e) => {
              e.stopPropagation();
              navigate("/exams");
            }}
          >
            <ArrowLeft className="h-3.5 w-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
            <span>{t("returnToExams")}</span>
          </ActionButton>

          <div className="min-w-0 flex-1 text-center sm:flex-initial">
            <h1 className="truncate font-display text-lg font-semibold text-foreground">
              {rawExam.title || t("examSingle")}
            </h1>
          </div>

          <div className="flex items-center gap-2.5">
            {remainingTime > 0 && (
              <div
                aria-label={t("examRemainingTime")}
                className={`font-mono-num inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-sm font-semibold ${timerToneClass}`}
              >
                <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{formatRemainingTime(remainingTime)}</span>
              </div>
            )}
            {totalQuestions > 1 && isExamOpened && (
              <IconButton
                tone={viewAll ? "primary" : "neutral"}
                size="lg"
                dataLabel="take-exam-view-toggle-btn"
                onClick={() => setViewAll((prev) => !prev)}
                aria-pressed={viewAll}
                aria-label={viewAll ? t("examSwitchSingleView") : t("examSwitchAllView")}
                tooltip={viewAll ? t("examViewOneAtATime") : t("examViewAllQuestions")}
              >
                {viewAll ? (
                  <FileText className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Layers className="h-4 w-4" aria-hidden="true" />
                )}
              </IconButton>
            )}
          </div>
        </div>

        {submitError && <FormErrorBanner message={translateApiMessage(submitError)} />}

        {rawExam.error && !rawExam.isLoading && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-danger/30 bg-danger/10 px-4 py-3">
            <FormErrorBanner
              message={translateApiMessage(rawExam.error)}
              className="flex-1 border-0 bg-transparent p-0"
            />
            <ActionButton variant="secondary" size="sm" onClick={rawExam.reload}>
              {t("commonRetry")}
            </ActionButton>
          </div>
        )}

        {rawExam.isLoading ? (
          <ExamLoadingSkeleton ariaLabel={t("examLoadingAria")} />
        ) : rawExam.error ? null : !isExamOpened ? (
          <EmptyState
            title={t("examNotOpenedTitle", { defaultValue: "Exam is not open" })}
            description={t("examNotOpenedDesc", {
              defaultValue: "This exam must be opened before it can be taken.",
            })}
            actionLabel={t("returnToExams")}
            onAction={() => navigate("/exams")}
          />
        ) : questions.length === 0 ? (
          <EmptyState
            title={t("examNoQuestionsAvailableTitle")}
            description={t("examNoQuestionsAvailableDesc")}
            actionLabel={t("returnToExams")}
            onAction={() => navigate("/exams")}
          />
        ) : (
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-4">
            {totalQuestions > 1 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-md-outline-variant bg-md-surface-low px-4 py-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {questions.map((question, idx) => {
                    const isCurrent = !viewAll && currentQuestion === idx;
                    const isAnswered =
                      answers[idx]?.answer !== "" &&
                      answers[idx]?.answer !== undefined &&
                      answers[idx]?.answer !== null;

                    return (
                      <button
                        key={question.id ?? idx}
                        type="button"
                        data-label={`take-exam-stepper-${idx}`}
                        onClick={() => handleSelectQuestion(idx)}
                        aria-label={
                          isAnswered
                            ? t("examQuestionStepperAnsweredAria", { number: idx + 1 })
                            : t("examQuestionStepperAria", { number: idx + 1 })
                        }
                        aria-current={isCurrent ? "step" : undefined}
                        className={`font-mono-num inline-flex h-8 min-w-8 items-center justify-center rounded-full border px-2 text-xs font-semibold leading-none transition-[border-radius,background-color,color] active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                          isCurrent
                            ? "border-primary bg-primary text-on-primary"
                            : isAnswered
                              ? "border-primary/35 bg-md-primary-container text-md-on-primary-container hover:bg-md-primary-container/80"
                              : "border-md-outline-variant bg-md-surface-lowest text-muted hover:border-md-outline hover:text-foreground"
                        }`}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
                </div>
                <span className="font-mono-num text-xs font-medium text-muted">
                  {t("examAnsweredProgress", {
                    answered: answeredCount,
                    total: totalQuestions,
                  })}
                </span>
              </div>
            )}

            <form onSubmit={(e) => e.preventDefault()} className="flex flex-col gap-4">
              <div className="flex w-full flex-col gap-4">
                {questions.map((question, index) => {
                  const isVisible = viewAll || currentQuestion === index;
                  const selectedAnswer = answers[index]?.answer;
                  const hasAnswer =
                    selectedAnswer !== "" &&
                    selectedAnswer !== undefined &&
                    selectedAnswer !== null;

                  return (
                    <div
                      key={question.id ?? index}
                      ref={(el) => {
                        questionRefs.current[index] = el;
                      }}
                      className={
                        isVisible
                          ? "flex w-full flex-col gap-4 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5 text-start text-foreground sm:p-6"
                          : "hidden"
                      }
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="font-display text-sm font-semibold text-muted">
                          {t("examQuestionOfTotal", {
                            current: index + 1,
                            total: totalQuestions,
                          })}
                        </h2>
                        <StatusBadge tone={hasAnswer ? "success" : "neutral"}>
                          {hasAnswer ? t("examAnswered") : t("answerUnanswered")}
                        </StatusBadge>
                      </div>

                      <div className="w-full text-base leading-relaxed font-medium text-foreground">
                        {question.content}
                      </div>

                      {question.audio?.url && (
                        <div className="w-full border-y border-md-outline-variant py-2.5">
                          <audio controls className="w-full" src={getFileUrl(question.audio.url)}>
                            {t("audioNotSupported")}
                          </audio>
                        </div>
                      )}

                      <div className="space-y-2.5">
                        <span className="block text-xs font-medium text-muted">
                          {t("examChoices")}
                        </span>
                        <div className="space-y-2">
                          {question.choices?.map((choice, id) => {
                            const optionNumber = id + 1;
                            const isSelected = selectedAnswer == optionNumber;

                            return (
                              <label
                                key={choice.id ?? id}
                                data-label={`take-exam-choice-${index}-${optionNumber}`}
                                className={`flex cursor-pointer items-center gap-3 rounded-2xl border px-4 py-3 text-sm transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-primary ${
                                  isSelected
                                    ? "border-primary bg-md-primary-container/50 font-medium text-foreground"
                                    : "border-md-outline-variant bg-md-surface-low/60 text-foreground hover:border-md-outline hover:bg-md-surface-container"
                                }`}
                              >
                                <input
                                  type="radio"
                                  name={`question-${index}`}
                                  value={choice.content}
                                  onChange={(e) => {
                                    if (e.target.checked) {
                                      const newAnswers = [...answersRef.current];
                                      newAnswers[index] = {
                                        answer: optionNumber,
                                        question_id: question.id,
                                        score: question.answer == optionNumber ? 1 : 0,
                                      };
                                      answersRef.current = newAnswers;
                                      setAnswers(newAnswers);
                                    }
                                  }}
                                  className="h-4 w-4 shrink-0 cursor-pointer accent-primary focus:outline-none"
                                  checked={isSelected}
                                />
                                <span className="min-w-0 flex-1 leading-snug">
                                  {choice.content}
                                </span>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-2">
                  {!viewAll && currentQuestion > 0 && (
                    <ActionButton
                      type="button"
                      variant="secondary"
                      size="md"
                      data-label="take-exam-prev-btn"
                      onClick={() => setCurrentQuestion((p) => (p > 0 ? p - 1 : p))}
                    >
                      <ArrowLeft className="h-4 w-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
                      <span>{t("previous")}</span>
                    </ActionButton>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {!viewAll && currentQuestion < totalQuestions - 1 && (
                    <ActionButton
                      type="button"
                      variant="primary"
                      size="md"
                      data-label="take-exam-next-btn"
                      onClick={() =>
                        setCurrentQuestion((p) => (p < totalQuestions - 1 ? p + 1 : p))
                      }
                    >
                      <span>{t("next")}</span>
                      <ArrowRight className="h-4 w-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
                    </ActionButton>
                  )}
                  {(viewAll || currentQuestion === totalQuestions - 1) && (
                    <ActionButton
                      type="button"
                      variant="primary"
                      size="md"
                      loading={isPending}
                      loadingText={t("examSubmitting")}
                      data-label="take-exam-finish-btn"
                      onClick={handleFinish}
                    >
                      <Check className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{t("examFinish")}</span>
                    </ActionButton>
                  )}
                </div>
              </div>
            </form>
          </div>
        )}
      </div>
    </SafeBoundary>
  );
}
