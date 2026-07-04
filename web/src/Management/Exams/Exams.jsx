import { useAtom } from "jotai";
import { useNavigate } from "react-router-dom";
import moment from "moment/moment";
import { examsAtom, useExams, useExamActions } from "@/hooks/useExams.js";

export function Exams() {
  const [exams] = useAtom(examsAtom);
  const role = localStorage.getItem("role");
  const navigate = useNavigate();

  useExams();
  const { openExam, closeExam, deleteExam } = useExamActions();

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-row justify-between">
        <h4 className="font-bold">Exams</h4>
        {role !== "student" && role !== "supervisor" && (
          <button
            onClick={(e) => { e.stopPropagation(); navigate("/exams/create"); }}
            className="text-foreground bg-primary bg-primary rounded-lg h-fit px-4 py-2"
          >
            Create Exam
          </button>
        )}
      </div>
      <div className="grid grid-cols-3 gap-4">
        {exams.map((exam, id) => (
          <div key={id} className="rounded-lg bg-canvas shadow-lg flex flex-col gap-4 p-4 hover:shadow-sm hover:border-surface hover:border">
            <div className="flex flex-row justify-between">
              <h4 className="font-medium flex flex-col">
                {exam.title}
                <span className={exam.status === "closed" ? "text-danger" : exam.status === "pending" ? "text-warning" : "text-success"}>
                  {exam.status}
                </span>
              </h4>
              <div className="flex flex-row items-center justify-center gap-4">
                <button onClick={(e) => { e.stopPropagation(); navigate("/exams/" + exam.id); }}>
                  <i className="fa-solid fa-info text-foreground hover:bg-accent hover:shadow-md p-2 rounded-full text-center" />
                </button>
                <>
                  {exam.status === "opened" ? (
                    <button onClick={(e) => { e.stopPropagation(); closeExam(exam.id); }}>
                      <i className="fa-solid fa-lock text-warning hover:bg-accent hover:shadow-md p-2 rounded-full text-center" />
                    </button>
                  ) : (
                    <button onClick={(e) => { e.stopPropagation(); openExam(exam.id); }}>
                      <i className="fa-solid fa-lock-open text-success hover:bg-accent hover:shadow-md p-2 rounded-full text-center" />
                    </button>
                  )}
                  <button onClick={(e) => { e.stopPropagation(); deleteExam(exam.id); }}>
                    <i className="fa-solid fa-trash text-danger hover:bg-accent hover:shadow-md p-2 rounded-full text-center" />
                  </button>
                </>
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
                  onClick={(e) => { e.stopPropagation(); navigate("/exams/" + exam.id + "/take"); }}
                  className="text-foreground w-full bg-primary hover:bg-primary-hover rounded-lg px-4 py-2"
                >
                  Take Exam
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
