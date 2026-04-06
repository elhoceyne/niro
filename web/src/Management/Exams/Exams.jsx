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
            className="text-white bg-blue-500 hover:bg-sky-900 rounded-lg h-fit px-4 py-2"
          >
            Create Exam
          </button>
        )}
      </div>
      <div className="grid grid-cols-3 gap-4">
        {exams.map((exam, id) => (
          <div key={id} className="rounded-lg bg-white shadow-lg flex flex-col gap-4 p-4 hover:shadow-sm hover:border-slate-100 hover:border">
            <div className="flex flex-row justify-between">
              <h4 className="font-medium flex flex-col">
                {exam.title}
                <span className={exam.status === "closed" ? "text-red-500" : exam.status === "pending" ? "text-yellow-500" : "text-green-500"}>
                  {exam.status}
                </span>
              </h4>
              <div className="flex flex-row items-center justify-center gap-4">
                <button onClick={(e) => { e.stopPropagation(); navigate("/exams/" + exam.id); }}>
                  <i className="fa-solid fa-info text-sky-500 hover:bg-sky-100 hover:shadow-md p-2 rounded-full text-center" />
                </button>
                <>
                  {exam.status === "opened" ? (
                    <button onClick={(e) => { e.stopPropagation(); closeExam(exam.id); }}>
                      <i className="fa-solid fa-lock text-yellow-500 hover:bg-yellow-100 hover:shadow-md p-2 rounded-full text-center" />
                    </button>
                  ) : (
                    <button onClick={(e) => { e.stopPropagation(); openExam(exam.id); }}>
                      <i className="fa-solid fa-lock-open text-green-500 hover:bg-green-100 hover:shadow-md p-2 rounded-full text-center" />
                    </button>
                  )}
                  <button onClick={(e) => { e.stopPropagation(); deleteExam(exam.id); }}>
                    <i className="fa-solid fa-trash text-red-500 hover:bg-red-100 hover:shadow-md p-2 rounded-full text-center" />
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
                  className="text-white w-full bg-sky-500 hover:bg-sky-600 rounded-lg px-4 py-2"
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
