import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { z } from "zod";
import { ActionButton, FieldError, FormErrorBanner } from "@/Components/Resilience";
import { useCreateExam } from "@/hooks/useExams.js";
import { dateSchema, requiredString, validateSchema } from "@/utils/validation.js";

const MAX_AUDIO_BYTES = 10 * 1024 * 1024;
const AUDIO_EXT_RE = /\.(mp3|wav|ogg|m4a|aac|flac|webm)$/i;

function isValidAudioFile(file) {
  if (!file) return true;
  if (!(file instanceof File)) return true;
  return Boolean(file.type?.startsWith("audio/") || AUDIO_EXT_RE.test(file.name));
}

const choiceSchema = z.object({
  content: requiredString("Choice text"),
});

const questionSchema = z
  .object({
    content: requiredString("Question text"),
    nb_choice: z.coerce
      .number({ invalid_type_error: "Number of choices must be a number" })
      .int("Must be a whole number")
      .min(1, "At least 1 choice is required"),
    choices: z.array(choiceSchema).min(1, "At least one choice is required"),
    answer: requiredString("Correct answer"),
    audio: z
      .any()
      .nullable()
      .optional()
      .refine((file) => isValidAudioFile(file), "Please upload a valid audio file")
      .refine(
        (file) => !file || !(file instanceof File) || file.size <= MAX_AUDIO_BYTES,
        "Audio file must be 10 MB or smaller",
      ),
  })
  .superRefine((q, ctx) => {
    const ans = Number(q.answer);
    if (q.answer && (!Number.isInteger(ans) || ans < 1 || ans > q.choices.length)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["answer"],
        message: "Select a valid correct answer",
      });
    }
  });

const examSchema = z.object({
  title: requiredString("Title"),
  date: dateSchema("Date"),
  duration: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? undefined : v),
    z.coerce
      .number({
        required_error: "Duration is required",
        invalid_type_error: "Duration must be a number",
      })
      .refine((n) => Number.isFinite(n) && n > 0, "Duration must be greater than 0"),
  ),
  nb_question: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? undefined : v),
    z.coerce
      .number({
        required_error: "Number of questions is required",
        invalid_type_error: "Number of questions must be a number",
      })
      .int("Number of questions must be a whole number")
      .min(1, "At least 1 question is required"),
  ),
  questions: z.array(questionSchema).min(1, "At least one question is required"),
});

const createBlankQuestion = () => ({
  audio: null,
  audio_url: "",
  content: "",
  answer: "",
  nb_choice: 4,
  choices: [{ content: "" }, { content: "" }, { content: "" }, { content: "" }],
});

export function ExamForm() {
  const [nb_question, setNbQuestion] = useState(0);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [duration, setDuration] = useState("");
  const [questions, setQuestions] = useState([]);
  const [clientErrors, setClientErrors] = useState({});
  const [formError, setFormError] = useState("");
  const blobUrlsRef = useRef(new Set());

  const navigate = useNavigate();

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
    const parsed = parseInt(value, 10);
    if (!Number.isNaN(parsed) && parsed > 0) {
      setNbQuestion(parsed);
      setQuestions((prev) =>
        Array.from({ length: parsed }, (_, idx) => prev[idx] ?? createBlankQuestion()),
      );
    } else {
      setNbQuestion(0);
      setQuestions([]);
    }
    clearFieldError("nb_question");
    clearFieldError("questions");
  };

  const updateQuestion = (index, updater) => {
    setQuestions((prev) =>
      prev.map((q, idx) => (idx === index ? updater(q) : q)),
    );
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
    <div className="flex flex-col gap-4">
      <div className="flex flex-row justify-between items-center">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            navigate("/exams");
          }}
          className="text-foreground bg-primary hover:bg-primary-hover rounded-lg h-fit py-2 px-4 flex items-center gap-2"
        >
          <i className="fa-solid fa-arrow-left" />Return to Exams
        </button>
        <h4 className="font-bold">Create New Exams</h4>
      </div>

      <form onSubmit={submit} noValidate className="flex flex-col py-4 gap-4">
        <FormErrorBanner message={bannerError} />

        <div className="w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="my-2">
            <label className="block uppercase text-foreground font-bold">title</label>
            <input
              className="my-2 p-3 text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
              onChange={(e) => {
                setTitle(e.target.value);
                clearFieldError("title");
              }}
              value={title}
              placeholder="Title"
              type="text"
            />
            <FieldError error={fieldErrors.title} />
          </div>
          <div className="my-2">
            <label className="block uppercase text-foreground font-bold">date</label>
            <input
              type="datetime-local"
              className="my-2 p-3 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
              placeholder="Date"
              onChange={(e) => {
                setDate(e.target.value);
                clearFieldError("date");
              }}
              value={date}
            />
            <FieldError error={fieldErrors.date} />
          </div>
          <div className="my-2">
            <label className="block uppercase text-foreground font-bold">Number of Questions</label>
            <input
              type="number"
              onWheel={(e) => e.target.blur()}
              min="1"
              value={nb_question || ""}
              className="my-2 p-3 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
              placeholder="Number Of questions"
              onChange={(e) => handleQuestionCountChange(e.target.value)}
            />
            <FieldError error={fieldErrors.nb_question || fieldErrors.questions} />
          </div>
          <div className="my-2">
            <label className="block uppercase text-foreground font-bold">Duration in minutes</label>
            <input
              type="number"
              onWheel={(e) => e.target.blur()}
              min="1"
              value={duration}
              className="my-2 p-3 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
              placeholder="Duration"
              onChange={(e) => {
                setDuration(e.target.value);
                clearFieldError("duration");
              }}
            />
            <FieldError error={fieldErrors.duration} />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 w-full">
          {questions.map((question, index) => (
            <div key={index} className="w-full p-4 flex flex-col gap-4 bg-canvas shadow-lg rounded-lg">
              <h5 className="font-bold">Question {index + 1}</h5>
              <div className="w-full my-2">
                <label className="block uppercase text-foreground font-bold">Question</label>
                <textarea
                  className="my-2 p-3 text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
                  onChange={(e) => {
                    const val = e.target.value;
                    updateQuestion(index, (q) => ({ ...q, content: val }));
                    clearFieldError(`questions.${index}.content`);
                  }}
                  value={question.content}
                  placeholder="Question"
                />
                <FieldError error={fieldErrors[`questions.${index}.content`]} />

                <div className="flex w-full gap-4 items-center my-2">
                  <label>
                    <div className="rounded-full border-dashed text-foreground flex justify-center gap-4 w-fit p-4 items-center hover:cursor-pointer hover:border-primary transition-all duration-200 ease-in-out hover:text-foreground hover:border-solid">
                      <i className="fa-solid fa-add" />Upload Audio
                    </div>
                    <input
                      className="hidden"
                      type="file"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        if (!isValidAudioFile(file)) {
                          setClientErrors((prev) => ({
                            ...prev,
                            [`questions.${index}.audio`]: "Please upload a valid audio file",
                          }));
                          e.target.value = "";
                          return;
                        }
                        if (file.size > MAX_AUDIO_BYTES) {
                          setClientErrors((prev) => ({
                            ...prev,
                            [`questions.${index}.audio`]: "Audio file must be 10 MB or smaller",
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
                  <audio controls src={question.audio_url} className="flex-1">
                    Your browser does not support the audio element.
                  </audio>
                </div>
                <FieldError error={fieldErrors[`questions.${index}.audio`]} />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 w-full gap-4">
                <div className="my-2">
                  <label className="block uppercase text-foreground font-bold">Number of Choices</label>
                  <input
                    type="number"
                    onWheel={(e) => e.target.blur()}
                    min="1"
                    value={question.nb_choice}
                    className="my-2 p-3 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
                    onChange={(e) => {
                      const parsed = parseInt(e.target.value, 10);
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
                      }
                    }}
                  />
                  <FieldError error={fieldErrors[`questions.${index}.nb_choice`]} />
                </div>
                <div className="my-2">
                  <label className="block uppercase text-foreground font-bold">Answer</label>
                  <select
                    className="my-2 p-3 text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
                    value={question.answer}
                    onChange={(e) => {
                      const val = e.target.value;
                      updateQuestion(index, (q) => ({ ...q, answer: val }));
                      clearFieldError(`questions.${index}.answer`);
                    }}
                  >
                    <option value="">Select an option</option>
                    {Array.from({ length: question.nb_choice }, (_, i) => (
                      <option key={i} value={String(i + 1)}>
                        Option {i + 1}
                      </option>
                    ))}
                  </select>
                  <FieldError error={fieldErrors[`questions.${index}.answer`]} />
                </div>
              </div>

              <label className="block my-2 uppercase text-foreground font-bold">Choices</label>
              {question.choices.map((choice, id) => (
                <div key={id}>
                  <input
                    className="my-2 p-3 text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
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
                    placeholder={`Choice ${id + 1}`}
                    type="text"
                  />
                  <FieldError error={fieldErrors[`questions.${index}.choices.${id}.content`]} />
                </div>
              ))}
            </div>
          ))}
        </div>

        <div className="flex justify-center my-2 w-full">
          <ActionButton
            type="submit"
            loading={isPending}
            loadingText="Saving exam..."
            className="w-full font-bold uppercase py-2.5"
          >
            Save
          </ActionButton>
        </div>
      </form>
    </div>
  );
}
