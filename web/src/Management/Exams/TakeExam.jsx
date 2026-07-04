import { useCallback, useEffect, useState } from "react";
import { useBlocker, useNavigate, useParams } from "react-router-dom";
import moment from "moment/moment";
import momentDurationFormatSetup from "moment-duration-format";
import Swal from "sweetalert2";
import warningSound from "@/assets/audio/warning.wav";
import { Loading } from "@/Components/Loaders/Loading";
import { useExamRaw, useSubmitExam } from "@/hooks/useExams.js";

const BASE = import.meta.env.VITE_API_URL;

export function TakeExam() {
  const [maxTabSwitch, setMaxTabSwitch] = useState(5);
  const [viewAll, setView] = useState(false);
  const [examLoaded, setExamLoaded] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [current_question, setCurrentQuestion] = useState(0);
  const [answers, setAnswers] = useState([]);
  const [remainingTime, setRemainingTime] = useState(0);

  const { exam_id } = useParams();
  const navigate = useNavigate();

  const rawExam = useExamRaw(exam_id);
  const { dispatch, isPending } = useSubmitExam(exam_id, () => navigate("/exams"));

  const submit = () => dispatch({ answers });

  const shouldBlock = useCallback(
    ({ currentLocation, nextLocation }) => currentLocation.pathname !== nextLocation.pathname,
    [],
  );
  const blocker = useBlocker(shouldBlock);

  useEffect(() => {
    momentDurationFormatSetup(moment);
  }, []);

  useEffect(() => {
    if (!rawExam.nb_question) return;
    setRemainingTime(rawExam.duration * 60);
    setExamLoaded(true);
    setBlocked(true);
    let index = -1;
    setAnswers(
      Array.from({ length: parseInt(rawExam.nb_question, 10) }, () => {
        index++;
        return { answer: "", question_id: rawExam.questions?.[index]?.id, score: 0 };
      }),
    );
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
      }).then(async (result) => {
        if (result.isConfirmed) {
          blocker.proceed?.();
        } else {
          await submit();
          blocker.reset?.();
        }
      });
    } else if (blocker.state === "blocked") {
      blocker.proceed?.();
    }
  }, [blocker]);

  useEffect(() => {
    const handleVisibilityChange = async () => {
      if (document.visibilityState === "hidden") {
        if (maxTabSwitch === 0) {
          await submit();
          setBlocked(false);
          document.title = "Numidia";
          Swal.close();
          navigate("/exams");
          return;
        }
        setMaxTabSwitch((prev) => prev - 1);
        document.title = "⚠️ Attention: Exam in Progress";
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const audioElement = new Audio(warningSound);
        audioElement.addEventListener("canplaythrough", () => {
          const audioSource = audioContext.createMediaElementSource(audioElement);
          audioSource.connect(audioContext.destination);
          audioElement.play().catch(() => { });
        });
        Swal.fire({
          text: "Switching tabs during the exam is not allowed. Please focus on the exam.",
          title: "",
          icon: "warning",
          confirmButtonColor: "#3085d6",
          cancelButtonColor: "#d33",
        });
      } else {
        document.title = "Numidia";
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
  }, [maxTabSwitch, examLoaded]);

  useEffect(() => {
    const countdown = setInterval(() => {
      setRemainingTime((prevTime) => {
        if (rawExam.duration > 0) {
          if (prevTime <= 0) {
            submit();
            clearInterval(countdown);
            return 0;
          }
          return prevTime - 1;
        }
      });
    }, 1000);
    return () => clearInterval(countdown);
  }, [rawExam]);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-row justify-between items-center">
        <button
          onClick={(e) => { e.stopPropagation(); navigate("/exams"); }}
          className="text-foreground bg-primary hover:bg-primary-hover rounded-lg px-4 py-2 flex items-center gap-2"
        >
          <i className="fa-solid fa-arrow-left" />Return to Exams
        </button>
        {remainingTime > 0 && (
          <h4 className="font-light">{moment.duration(remainingTime, "seconds").format("h:mm:ss")}</h4>
        )}
        <h4 className="font-bold">
          {rawExam.title}{" "}
          {viewAll ? (
            <i
              onClick={(e) => { e.preventDefault(); setView(false); }}
              data-title="click to see one question at time"
              className="fa-solid fa-file text-xl hover:bg-primary-hover hover:text-foreground cursor-pointer p-2 rounded-lg transition-all duration-150 ease-linear"
            />
          ) : (
            <i
              onClick={(e) => { e.preventDefault(); setView(true); }}
              data-title="click to see all questions"
              className="fa-solid fa-layer-group text-xl hover:bg-primary-hover hover:text-foreground cursor-pointer p-2 rounded-lg transition-all duration-150 ease-linear"
            />
          )}
        </h4>
      </div>

      <div className="flex-auto">
        <form>
          <div className="flex flex-col w-full gap-4 my-4">
            {rawExam.questions?.map((question, index) => (
              <div
                key={index}
                className={viewAll || current_question === index ? "w-full flex flex-col gap-4 bg-canvas shadow-lg rounded-lg p-4" : "hidden"}
              >
                <h5 className="font-bold">Question {index + 1}</h5>
                <div className="w-full text-lg capitalize">{question.content}</div>
                {question.audio && (
                  <div className="w-full">
                    <audio controls className="w-full" src={`${BASE}/files?url=${question.audio.url}`}>
                      Your browser does not support the audio element.
                    </audio>
                  </div>
                )}
                <label className="block underline uppercase text-foreground font-bold">Choices :</label>
                {question.choices?.map((choice, id) => (
                  <div key={id} className="flex flex-row gap-4 items-center capitalize px-4">
                    <input
                      type="radio"
                      value={choice.content}
                      onChange={(e) => {
                        if (e.target.checked) {
                          const newAnswers = [...answers];
                          newAnswers[index] = {
                            answer: id + 1,
                            question_id: question.id,
                            score: question.answer == id + 1 ? 1 : 0,
                          };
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
              <button
                className="px-4 py-2 text-foreground bg-primary bg-primary font-bold uppercase rounded-lg shadow hover:shadow-md outline-none focus:outline-none ease-linear transition-all duration-150"
                type="button"
                onClick={() => setCurrentQuestion((p) => (p > 0 ? p - 1 : p))}
              >
                Previous
              </button>
            )}
            {!viewAll && current_question < rawExam.nb_question - 1 && (
              <button
                className="px-4 py-2 text-foreground bg-primary bg-primary font-bold uppercase rounded-lg shadow hover:shadow-md outline-none focus:outline-none ease-linear transition-all duration-150"
                type="button"
                onClick={() => setCurrentQuestion((p) => (p < rawExam.nb_question ? p + 1 : p))}
              >
                Next
              </button>
            )}
            {(viewAll || current_question === rawExam.nb_question - 1) && (
              <button
                className="px-4 py-2 text-foreground bg-primary bg-primary font-bold uppercase rounded-lg shadow hover:shadow-md outline-none focus:outline-none ease-linear transition-all duration-150"
                type="button"
                onClick={submit}
                disabled={isPending}
              >
                {isPending && <Loading width="20px" height="20px" color="white" weight="2px" />}
                Finish
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
