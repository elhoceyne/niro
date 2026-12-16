import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { ActionButton, FieldError, FormErrorBanner } from "@/Components/Resilience";
import { useCreateExam } from "@/hooks/useExams.js";
import { translateApiMessage } from "@/utils/i18nDynamic.js";
import { dateSchema, requiredString, validateSchema } from "@/utils/validation.js";

const MAX_AUDIO_BYTES = 10 * 1024 * 1024;
const AUDIO_EXT_RE = /\.(mp3|wav|ogg|m4a|aac|flac|webm)$/i;

function isValidAudioFile(file) {
  if (!file) return true;
  if (!(file instanceof File)) return true;
  return Boolean(file.type?.startsWith("audio/") || AUDIO_EXT_RE.test(file.name));
}

function createExamSchema(t) {
  const choiceSchema = z.object({
    content: z.string({ error: t("examChoiceTextRequired") }).trim().min(1, t("examChoiceTextRequired")),
  });

  const questionSchema = z
    .object({
      content: z.string({ error: t("examQuestionTextRequired") }).trim().min(1, t("examQuestionTextRequired")),
      nb_choice: z.preprocess(
        (v) => (v === "" || v === null || v === undefined ? undefined : v),
        z.coerce
          .number({
            required_error: t("examNbChoicesNumber"),
            invalid_type_error: t("examNbChoicesNumber"),
          })
          .int(t("examMustBeWholeNumber"))
          .min(1, t("examMinChoices")),
      ),
      choices: z.array(choiceSchema).min(1, t("examMinChoices")),
      answer: z.string({ error: t("examCorrectAnswerRequired") }).trim().min(1, t("examCorrectAnswerRequired")),
      audio: z
        .any()
        .nullable()
        .optional()
        .refine((file) => isValidAudioFile(file), t("examInvalidAudio"))
        .refine(
          (file) => !file || !(file instanceof File) || file.size <= MAX_AUDIO_BYTES,
          t("examAudioTooLarge"),
        ),
    })
    .superRefine((q, ctx) => {
      const ans = Number(q.answer);
      if (q.answer && (!Number.isInteger(ans) || ans < 1 || ans > q.choices.length)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["answer"],
          message: t("examInvalidCorrectAnswer"),
        });
      }
    });

  return z.object({
    title: requiredString(t("examFieldTitle")),
    date: dateSchema(t("examDate")),
    duration: z.preprocess(
      (v) => (v === "" || v === null || v === undefined ? undefined : v),
      z.coerce
        .number({
          required_error: t("examDurationRequired"),
          invalid_type_error: t("examDurationNumber"),
        })
        .int(t("examMustBeWholeNumber"))
        .refine((n) => Number.isFinite(n) && n > 0, t("examDurationPositive")),
    ),
    nb_question: z.preprocess(
      (v) => (v === "" || v === null || v === undefined ? undefined : v),
      z.coerce
        .number({
          required_error: t("examNbQuestionsRequired"),
          invalid_type_error: t("examNbQuestionsNumber"),
        })
        .int(t("examNbQuestionsInt"))
        .min(1, t("examMinQuestions")),
    ),
    questions: z.array(questionSchema).min(1, t("examMinQuestions")),
  });
}

const createBlankQuestion = () => ({
  audio: null,
  audio_url: "",
  content: "",
  answer: "",
  nb_choice: 4,
  choices: [{ content: "" }, { content: "" }, { content: "" }, { content: "" }],
});

export function ExamForm() {
  const { t } = useTranslation();
  const [nb_question, setNbQuestion] = useState(0);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [duration, setDuration] = useState("");
  const [questions, setQuestions] = useState([]);
  const [clientErrors, setClientErrors] = useState({});
  const [formError, setFormError] = useState("");
  const blobUrlsRef = useRef(new Set());
  const questionsBufferRef = useRef([]);

  const navigate = useNavigate();

  const examSchema = useMemo(() => createExamSchema(t), [t]);

  const {
    dispatch,
    isPending,
    error: serverError,
    fieldErrors: serverFieldErrors,
  } = useCreateExam(() => navigate("/exams"));

  useEffect(() => {
    const urls = blobUrlsRef.current;
    return () => {
      for (const url of urls) {
        URL.revokeObjectURL(url);
      }
      urls.clear();
    };
  }, []);

  const fieldErrors =
    Object.keys(clientErrors).length > 0 ? clientErrors : serverFieldErrors;
  const bannerError =
    formError || (!Object.keys(fieldErrors).length ? serverError : "");

  const clearFieldError = (field) => {
    setClientErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
    setFormError("");
  };

  const handleQuestionCountChange = (value) => {
    if (value === "") {
      setNbQuestion("");
      setQuestions((prev) => {
        if (prev.length > 0) {
          const nextBuf = [...questionsBufferRef.current];
          prev.forEach((q, idx) => {
            nextBuf[idx] = q;
          });
          questionsBufferRef.current = nextBuf;
        }
        return [];
      });
      clearFieldError("nb_question");
      clearFieldError("questions");
      return;
    }

    const parsed = parseInt(value, 10);
    if (!Number.isNaN(parsed) && parsed > 0) {
      setNbQuestion(parsed);
      setQuestions((prev) => {
        const nextBuf = [...questionsBufferRef.current];
        prev.forEach((q, idx) => {
          nextBuf[idx] = q;
        });
        const next = Array.from(
          { length: parsed },
          (_, idx) => prev[idx] ?? nextBuf[idx] ?? createBlankQuestion(),
        );
        next.forEach((q, idx) => {
          nextBuf[idx] = q;
        });
        questionsBufferRef.current = nextBuf;
        return next;
      });
    } else {
      setNbQuestion(value);
      setQuestions((prev) => {
        if (prev.length > 0) {
          const nextBuf = [...questionsBufferRef.current];
          prev.forEach((q, idx) => {
            nextBuf[idx] = q;
          });
          questionsBufferRef.current = nextBuf;
        }
        return [];
      });
    }
    clearFieldError("nb_question");
    clearFieldError("questions");
  };

  const updateQuestion = (index, updater) => {
    setQuestions((prev) => {
      const next = prev.map((q, idx) => (idx === index ? updater(q) : q));
      questionsBufferRef.current[index] = next[index];
      return next;
    });
  };

  const submit = async (event) => {
    event.preventDefault();
    const payload = {
      nb_question,
      date,
      title,
      duration,
      questions,
    };

    const validation = validateSchema(examSchema, payload);
    if (!validation.success) {
      setClientErrors(validation.fieldErrors);
      setFormError(validation.message);
      return;
    }

    setClientErrors({});
    setFormError("");
    await dispatch({
      nb_question: validation.data.nb_question,
      date: validation.data.date,
      title: validation.data.title,
      duration: validation.data.duration,
      questions,
    });
  };

  return (
    <div data-label="exam-form-page" className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-md-outline-variant pb-4">
        <ActionButton
          variant="secondary"
          size="sm"
          data-label="exam-form-back-btn"
          onClick={(e) => {
            e.stopPropagation();
            navigate("/exams");
          }}
        >
          <i className="fa-solid fa-arrow-left leading-none rtl:rotate-180" aria-hidden="true" />
          <span>{t("returnToExams")}</span>
        </ActionButton>
        <h4 className="font-display text-lg font-semibold text-foreground">
          {t("examCreateTitle")}
        </h4>
      </div>

      <form onSubmit={submit} noValidate className="flex flex-col gap-5 py-2">
        <FormErrorBanner message={translateApiMessage(bannerError)} />

        <div className="grid w-full grid-cols-1 gap-4 rounded-[24px] border border-md-outline-variant bg-md-surface-low p-5 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="exam-title" className="mb-1.5 block text-xs font-medium text-muted">
              {t("examFieldTitle")}
            </label>
            <input
              id="exam-title"
              data-label="exam-title-input"
              className="w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3.5 py-2.5 text-sm text-foreground placeholder:text-placeholder transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              onChange={(e) => {
                setTitle(e.target.value);
                clearFieldError("title");
              }}
              value={title}
              placeholder={t("examTitlePlaceholder")}
              type="text"
            />
            <FieldError error={fieldErrors.title} />
          </div>
          <div>
            <label htmlFor="exam-date" className="mb-1.5 block text-xs font-medium text-muted">
              {t("examDate")}
            </label>
            <input
              id="exam-date"
              data-label="exam-date-input"
              type="datetime-local"
              className="w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3.5 py-2.5 text-sm text-foreground placeholder:text-placeholder transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              placeholder={t("examDate")}
              onChange={(e) => {
                setDate(e.target.value);
                clearFieldError("date");
              }}
              value={date}
            />
            <FieldError error={fieldErrors.date} />
          </div>
          <div>
            <label htmlFor="exam-nb-question" className="mb-1.5 block text-xs font-medium text-muted">
              {t("examNbQuestions")}
            </label>
            <input
              id="exam-nb-question"
              data-label="exam-nb-question-input"
              type="number"
              onWheel={(e) => e.target.blur()}
              min="1"
              value={nb_question || ""}
              className="w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3.5 py-2.5 text-sm text-foreground placeholder:text-placeholder transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              placeholder={t("examNbQuestions")}
              onChange={(e) => handleQuestionCountChange(e.target.value)}
            />
            <FieldError error={fieldErrors.nb_question || fieldErrors.questions} />
          </div>
          <div>
            <label htmlFor="exam-duration" className="mb-1.5 block text-xs font-medium text-muted">
              {t("examDurationMinutes")}
            </label>
            <input
              id="exam-duration"
              data-label="exam-duration-input"
              type="number"
              onWheel={(e) => e.target.blur()}
              min="1"
              value={duration}
              className="w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3.5 py-2.5 text-sm text-foreground placeholder:text-placeholder transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              placeholder={t("examDurationMinutes")}
              onChange={(e) => {
                setDuration(e.target.value);
                clearFieldError("duration");
              }}
            />
            <FieldError error={fieldErrors.duration} />
          </div>
        </div>

        <div className="grid w-full grid-cols-1 gap-4">
          {questions.map((question, index) => (
            <div key={index} className="flex w-full flex-col gap-4 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5">
              <h5 className="font-display text-base font-semibold text-foreground">
                {t("questionNumber", { number: index + 1 })}
              </h5>
              <div className="w-full space-y-3">
                <div>
                  <label htmlFor={`question-${index}-content`} className="mb-1.5 block text-xs font-medium text-muted">
                    {t("examQuestionLabel")}
                  </label>
                  <textarea
                    id={`question-${index}-content`}
                    data-label={`question-${index}-content`}
                    className="w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3.5 py-2.5 text-sm text-foreground placeholder:text-placeholder transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                    onChange={(e) => {
                      const val = e.target.value;
                      updateQuestion(index, (q) => ({ ...q, content: val }));
                      clearFieldError(`questions.${index}.content`);
                    }}
                    value={question.content}
                    placeholder={t("examQuestionPromptPlaceholder")}
                  />
                  <FieldError error={fieldErrors[`questions.${index}.content`]} />
                </div>

                <div className="flex w-full flex-wrap items-center gap-3">
                  <label className="inline-flex h-9 cursor-pointer items-center justify-center gap-2 rounded-full border border-dashed border-md-outline-variant bg-md-surface-low px-4 text-xs font-medium leading-none text-foreground transition-[border-radius,background-color,border-color] hover:border-primary hover:bg-md-surface-container active:rounded-xl focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary">
                    <i className="fa-solid fa-plus leading-none" aria-hidden="true" />
                    <span>{t("examUploadAudio")}</span>
                    <input
                      data-label={`question-${index}-audio-input`}
                      className="hidden"
                      type="file"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        if (!isValidAudioFile(file)) {
                          setClientErrors((prev) => ({
                            ...prev,
                            [`questions.${index}.audio`]: t("examInvalidAudio"),
                          }));
                          e.target.value = "";
                          return;
                        }
                        if (file.size > MAX_AUDIO_BYTES) {
                          setClientErrors((prev) => ({
                            ...prev,
                            [`questions.${index}.audio`]: t("examAudioTooLarge"),
                          }));
                          e.target.value = "";
                          return;
                        }
                        if (question.audio_url) {
                          URL.revokeObjectURL(question.audio_url);
                          blobUrlsRef.current.delete(question.audio_url);
                        }
                        const url = URL.createObjectURL(file);
                        blobUrlsRef.current.add(url);
                        updateQuestion(index, (q) => ({
                          ...q,
                          audio: file,
                          audio_url: url,
                        }));
                        clearFieldError(`questions.${index}.audio`);
                      }}
                      accept="audio/*"
                    />
                  </label>
                  <audio controls src={question.audio_url || undefined} className="min-w-[220px] flex-1">
                    {t("audioNotSupported")}
                  </audio>
                </div>
                <FieldError error={fieldErrors[`questions.${index}.audio`]} />
              </div>

              <div className="grid w-full grid-cols-1 gap-4 md:grid-cols-2">
                <div>
                  <label htmlFor={`question-${index}-nb-choice`} className="mb-1.5 block text-xs font-medium text-muted">
                    {t("examNbChoices")}
                  </label>
                  <input
                    id={`question-${index}-nb-choice`}
                    data-label={`question-${index}-nb-choice`}
                    type="number"
                    onWheel={(e) => e.target.blur()}
                    min="1"
                    value={question.nb_choice}
                    className="w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3.5 py-2.5 text-sm text-foreground placeholder:text-placeholder transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                    onChange={(e) => {
                      const raw = e.target.value;
                      if (raw === "") {
                        updateQuestion(index, (q) => ({
                          ...q,
                          nb_choice: "",
                        }));
                        clearFieldError(`questions.${index}.nb_choice`);
                        return;
                      }
                      const parsed = parseInt(raw, 10);
                      if (!Number.isNaN(parsed) && parsed > 0) {
                        updateQuestion(index, (q) => ({
                          ...q,
                          nb_choice: parsed,
                          choices: Array.from(
                            { length: parsed },
                            (_, cIdx) => q.choices[cIdx] ?? { content: "" },
                          ),
                          answer: Number(q.answer) > parsed ? "" : q.answer,
                        }));
                        clearFieldError(`questions.${index}.nb_choice`);
                        clearFieldError(`questions.${index}.choices`);
                      } else {
                        updateQuestion(index, (q) => ({
                          ...q,
                          nb_choice: raw,
                        }));
                      }
                    }}
                  />
                  <FieldError error={fieldErrors[`questions.${index}.nb_choice`]} />
                </div>
                <div>
                  <label htmlFor={`question-${index}-answer`} className="mb-1.5 block text-xs font-medium text-muted">
                    {t("examCorrectAnswer")}
                  </label>
                  <select
                    id={`question-${index}-answer`}
                    data-label={`question-${index}-answer`}
                    className="w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3.5 py-2.5 text-sm text-foreground transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                    value={question.answer}
                    onChange={(e) => {
                      const val = e.target.value;
                      updateQuestion(index, (q) => ({ ...q, answer: val }));
                      clearFieldError(`questions.${index}.answer`);
                    }}
                  >
                    <option value="">{t("examSelectOption")}</option>
                    {Array.from(
                      { length: Math.max(0, parseInt(question.nb_choice, 10) || 0) },
                      (_, i) => (
                        <option key={i} value={String(i + 1)}>
                          {t("optionNumber", { number: i + 1 })}
                        </option>
                      ),
                    )}
                  </select>
                  <FieldError error={fieldErrors[`questions.${index}.answer`]} />
                </div>
              </div>

              <div className="space-y-2.5">
                <label className="block text-xs font-medium text-muted">
                  {t("examChoices")}
                </label>
                {question.choices.map((choice, id) => (
                  <div key={id}>
                    <input
                      data-label={`question-${index}-choice-${id}`}
                      aria-label={t("examQuestionChoiceAria", {
                        question: index + 1,
                        choice: id + 1,
                      })}
                      className="w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3.5 py-2.5 text-sm text-foreground placeholder:text-placeholder transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                      onChange={(e) => {
                        const val = e.target.value;
                        updateQuestion(index, (q) => ({
                          ...q,
                          choices: q.choices.map((c, cIdx) =>
                            cIdx === id ? { ...c, content: val } : c,
                          ),
                        }));
                        clearFieldError(`questions.${index}.choices.${id}.content`);
                      }}
                      value={choice.content}
                      placeholder={t("examChoicePlaceholder", { number: id + 1 })}
                      type="text"
                    />
                    <FieldError error={fieldErrors[`questions.${index}.choices.${id}.content`]} />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div className="flex w-full justify-end">
          <ActionButton
            type="submit"
            variant="primary"
            size="lg"
            loading={isPending}
            loadingText={t("examSaving")}
            data-label="exam-form-save"
            className="w-full sm:w-auto sm:min-w-44"
          >
            {t("examSave")}
          </ActionButton>
        </div>
      </form>
    </div>
  );
}
