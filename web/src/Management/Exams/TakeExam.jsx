import { useCallback, useEffect, useRef, useState } from "react";
import { useBlocker, useNavigate, useParams } from "react-router-dom";
import moment from "moment/moment";
import momentDurationFormatSetup from "moment-duration-format";
import Swal from "sweetalert2";
import warningSound from "@/assets/audio/warning.wav";
import {
  ActionButton,
  DetailSkeleton,
  FormErrorBanner,
  SafeBoundary,
} from "@/Components/Resilience";
import { useExamRaw, useSubmitExam } from "@/hooks/useExams.js";
import { getFileUrl } from "@/services/files.js";
import { confirmAction } from "@/utils/feedback.js";

export function TakeExam() {
  const [maxTabSwitch, setMaxTabSwitch] = useState(5);
  const [viewAll, setView] = useState(false);
  const [examLoaded, setExamLoaded] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [current_question, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [remainingTime, setRemainingTime] = useState(0);

  const answersRef = useRef([]);
  const allowLeaveRef = useRef(false);
  const autoSubmittedRef = useRef(false);

  const { exam_id } = useParams();
  const navigate = useNavigate();

  const rawExam = useExamRaw(exam_id);
  const { dispatch, isPending, error: submitError } = useSubmitExam(exam_id, () => {
    allowLeaveRef.current = true;
    setBlocked(false);
    document.title = "Niro";
    navigate("/exams");
  });

  const submitAnswersNow = useCallback(
    () => dispatch({ answers: answersRef.current }),
    [dispatch],
  );

  const handleFinish = async () => {
    const currentAnswers = answersRef.current;
    const unansweredCount = currentAnswers.filter((a) => !a?.answer).length;
    if (unansweredCount > 0) {
      const confirmed = await confirmAction({
        title: "Unanswered Questions",
        text: `You have ${unansweredCount} unanswered question${unansweredCount > 1 ? "s" : ""}. Submit anyway?`,
        confirmText: "Submit Exam",
        cancelText: "Keep Answering",
        confirmButtonColor: "#3085d6",
      });
      if (!confirmed) return;
    }
    await submitAnswersNow();
  };

  const shouldBlock = useCallback(
    ({ currentLocation, nextLocation }) =>
      !allowLeaveRef.current && currentLocation.pathname !== nextLocation.pathname,
    [],
  );
  const blocker = useBlocker(shouldBlock);

  useEffect(() => {
    momentDurationFormatSetup(moment);
    return () => {
      document.title = "Niro";
    };
  }, []);

  useEffect(() => {
    answersRef.current = answers;
  }, [answers]);

  useEffect(() => {
    if (!rawExam.nb_question) return;
    const initialAnswers = Array.from(
      { length: parseInt(rawExam.nb_question, 10) },
      (_, index) => ({
        answer: "",
        question_id: rawExam.questions?.[index]?.id,
        score: 0,
      }),
    );
    answersRef.current = initialAnswers;
    setAnswers(initialAnswers);
    setRemainingTime((rawExam.duration || 0) * 60);
    autoSubmittedRef.current = false;
    allowLeaveRef.current = false;
    setExamLoaded(true);
    setBlocked(true);
  }, [rawExam]);

  useEffect(() => {
    if (blocker.state === "blocked" && blocked) {
      Swal.fire({
        text: "You Cannot take this exam again. Are you sure you want to leave?",
        title: "",
        icon: "warning",
        showCancelButton: true,
        confirmButtonColor: "#3085d6",
        cancelButtonColor: "#d33",
        confirmButtonText: "Yes, leave",
        cancelButtonText: "Cancel",
      }).then((result) => {
        if (result.isConfirmed) {
          document.title = "Niro";
          blocker.proceed?.();
        } else {
          blocker.reset?.();
        }
      });
    } else if (blocker.state === "blocked") {
      blocker.proceed?.();
    }
  }, [blocker, blocked]);

  useEffect(() => {
    const handleVisibilityChange = async () => {
      if (document.visibilityState === "hidden") {
        if (maxTabSwitch === 0) {
          allowLeaveRef.current = true;
          setBlocked(false);
          document.title = "Niro";
          Swal.close();
          await submitAnswersNow();
          return;
        }
        setMaxTabSwitch((prev) => prev - 1);
        document.title = "⚠️ Attention: Exam in Progress";
        try {
          const audioContext = new (window.AudioContext || window.webkitAudioContext)();
          const audioElement = new Audio(warningSound);
          audioElement.addEventListener("canplaythrough", () => {
            const audioSource = audioContext.createMediaElementSource(audioElement);
            audioSource.connect(audioContext.destination);
            audioElement.play().catch(() => {});
          });
        } catch {
          // Ignore AudioContext restrictions
        }
        Swal.fire({
          text: "Switching tabs during the exam is not allowed. Please focus on the exam.",
          title: "",
          icon: "warning",
          confirmButtonColor: "#3085d6",
          cancelButtonColor: "#d33",
        });
      } else {
        document.title = "Niro";
      }
    };

    const handleBeforeUnload = (event) => {
      const message = "Are you sure you want to leave? Changes may not be saved.";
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
  }, [maxTabSwitch, examLoaded, navigate, submitAnswersNow]);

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

  return (
    <SafeBoundary title="Unable to load exam" onReset={rawExam.reload}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap flex-row justify-between items-center gap-3">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              navigate("/exams");
            }}
            className="text-on-primary bg-primary hover:bg-primary-hover rounded-lg px-4 py-2 flex items-center gap-2 text-sm font-medium transition-colors"
          >
            <i className="fa-solid fa-arrow-left rtl:rotate-180" />
            <span>Return to Exams</span>
          </button>
          {remainingTime > 0 && (
            <h4 className="font-light text-foreground">
              {moment.duration(remainingTime, "seconds").format("h:mm:ss")}
            </h4>
          )}
          <div className="flex items-center gap-2 font-bold text-foreground">
            <span>{rawExam.title}</span>
            <button
              type="button"
              onClick={() => setView((prev) => !prev)}
              aria-label={viewAll ? "Switch to single question view" : "Switch to all questions view"}
              title={viewAll ? "Click to see one question at a time" : "Click to see all questions"}
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-foreground transition-colors hover:bg-surface-elevated"
            >
              <i className={`fa-solid ${viewAll ? "fa-file" : "fa-layer-group"} text-base`} />
            </button>
          </div>
        </div>

        {submitError && <FormErrorBanner message={submitError} />}

        {rawExam.error && (
          <div className="flex flex-col gap-2">
            <FormErrorBanner message={rawExam.error} />
            <div>
              <ActionButton variant="secondary" onClick={rawExam.reload}>
                Retry
              </ActionButton>
            </div>
          </div>
        )}

        {rawExam.isLoading ? (
          <DetailSkeleton />
        ) : !rawExam.error && (!rawExam.questions || rawExam.questions.length === 0) ? (
          <div className="rounded-xl border border-border bg-surface p-6 text-center text-sm text-muted">
            No questions available for this exam.
          </div>
        ) : (
          <div className="flex-auto">
            <form onSubmit={(e) => e.preventDefault()}>
              <div className="flex flex-col w-full gap-4 my-4">
                {rawExam.questions?.map((question, index) => (
                  <div
                    key={question.id ?? index}
                    className={
                      viewAll || current_question === index
                        ? "w-full flex flex-col gap-4 rounded-xl border border-border bg-surface text-foreground shadow-sm p-4"
                        : "hidden"
                    }
                  >
                    <h5 className="font-bold">Question {index + 1}</h5>
                    <div className="w-full text-lg capitalize">{question.content}</div>
                    {question.audio?.url && (
                      <div className="w-full">
                        <audio controls className="w-full" src={getFileUrl(question.audio.url)}>
                          Your browser does not support the audio element.
                        </audio>
                      </div>
                    )}
                    <label className="block underline uppercase text-foreground font-bold">
                      Choices :
                    </label>
                    {question.choices?.map((choice, id) => (
                      <div key={choice.id ?? id} className="flex flex-row gap-4 items-center capitalize px-4">
                        <input
                          type="radio"
                          name={`question-${index}`}
                          value={choice.content}
                          onChange={(e) => {
                            if (e.target.checked) {
                              const newAnswers = [...answersRef.current];
                              newAnswers[index] = {
                                answer: id + 1,
                                question_id: question.id,
                                score: question.answer == id + 1 ? 1 : 0,
                              };
                              answersRef.current = newAnswers;
                              setAnswers(newAnswers);
                            }
                          }}
                          className="scale-150 cursor-pointer"
                          checked={answers[index]?.answer == id + 1}
                        />
                        <h6 className="font-light">{choice.content}</h6>
                      </div>
                    ))}
                  </div>
                ))}
              </div>

              <div className="flex justify-center gap-4 items-center">
                {!viewAll && current_question > 0 && (
                  <ActionButton
                    type="button"
                    variant="primary"
                    className="font-bold uppercase"
                    onClick={() => setCurrentQuestion((p) => (p > 0 ? p - 1 : p))}
                  >
                    Previous
                  </ActionButton>
                )}
                {!viewAll && current_question < rawExam.nb_question - 1 && (
                  <ActionButton
                    type="button"
                    variant="primary"
                    className="font-bold uppercase"
                    onClick={() =>
                      setCurrentQuestion((p) => (p < rawExam.nb_question - 1 ? p + 1 : p))
                    }
                  >
                    Next
                  </ActionButton>
                )}
                {(viewAll || current_question === rawExam.nb_question - 1) && (
                  <ActionButton
                    type="button"
                    variant="primary"
                    loading={isPending}
                    loadingText="Submitting..."
                    className="font-bold uppercase"
                    onClick={handleFinish}
                  >
                    Finish
                  </ActionButton>
                )}
              </div>
            </form>
          </div>
        )}
      </div>
    </SafeBoundary>
  );
}
