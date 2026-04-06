import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { StudentAnswers } from "./StudentAnswers.jsx";
import { useExam } from "@/hooks/useExams.js";

export function Exam() {
  const [student, setStudent] = useState([]);
  const [info, setInfo] = useState(false);

  const { exam_id } = useParams();
  const navigate = useNavigate();

  const exam = useExam(exam_id);

  const showInfo = (s) => {
    setInfo(true);
    setStudent(s);
  };

  return (
    <>
      {info && (
        <div className="fixed bg-black/25 top-0 left-0 z-50 w-full h-screen flex justify-center items-center">
          <div className="bg-slate-100 w-full rounded-lg max-h-[calc(100vh-3rem)] h-auto flex flex-col align-middle overflow-auto scrollbar-hide gap-4">
            <div className="flex flex-row items-center justify-between bg-white rounded-t-lg">
              <h6 className="text-slate-700 font-bold capitalize">Student Answers</h6>
              <button
                className="hover:text-white hover:bg-red-600 text-gray-500 w-8 h-8 rounded-full hover:shadow-lg outline-none ease-linear transition-all duration-150"
                type="button"
                onClick={(e) => { e.preventDefault(); setInfo(false); }}
              >
                <i className="fa-solid fa-close" />
              </button>
            </div>
            <StudentAnswers answers={student.answers} />
          </div>
        </div>
      )}

      <div className="flex flex-col gap-4">
        <div className="flex flex-row justify-between items-center">
          <button
            onClick={(e) => { e.stopPropagation(); navigate("/exams"); }}
            className="text-white bg-sky-500 hover:bg-sky-600 rounded-lg flex items-center gap-2 px-4 py-2"
          >
            <i className="fa-solid fa-arrow-left" />Return to Exams
          </button>
          <h4 className="font-bold">{exam.title}</h4>
        </div>

        <div className="flex-auto">
          <div className="grid md:grid-cols-4 gap-4 grid-cols-2 my-4">
            {exam.questions?.map((question, index) => (
              <div key={index} className="w-full flex flex-col gap-4 bg-white shadow-lg rounded-lg p-4">
                <h5 className="font-bold">Question {index + 1}</h5>
                <div className="w-full">{question.content}</div>
                {question.audio && (
                  <div className="w-full">
                    <audio controls className="w-full" src={question.audio_url}>
                      Your browser does not support the audio element.
                    </audio>
                  </div>
                )}
                <div className="w-full">Answer: {question.answer}</div>
                <label className="block uppercase text-slate-600 font-bold">Choices</label>
                {question.choices?.map((choice, id) => (
                  <div key={id} className="flex flex-row gap-4 items-center">
                    <label>{id + 1}: {choice.content}</label>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>

        <div className="wrap-break-word w-full shadow-lg overflow-auto my-4 border-0">
          <table className="w-full border-collapse">
            <thead className="sticky top-0 whitespace-nowrap">
              <tr>
                <th className="align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500">Name</th>
                <th className="align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500">Email</th>
                <th className="align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500">Level</th>
                <th className="align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500">Score</th>
              </tr>
            </thead>
            <tbody>
              {exam.students?.map((s, id) => (
                <tr
                  key={id}
                  onClick={() => navigate("/students/" + s.id + "/exams")}
                  className="bg-white hover:bg-slate-100 cursor-grab"
                >
                  <th className="whitespace-nowrap border border-slate-200 text-left align-middle flex items-center gap-2">
                    <Link
                      role="button"
                      onClick={(e) => { e.stopPropagation(); showInfo(s); }}
                      className="hover:text-blue-500 transition duration-150 ease-in-out bg-white rounded-lg shadow-md hover:shadow-lg w-8 h-8 text-center"
                    >
                      <i className="fa-solid fa-info" />
                    </Link>
                    <span className="font-bold">{s.user.firstname}</span>
                  </th>
                  <td className="whitespace-nowrap border border-slate-200 text-left align-middle">{s.user.email}</td>
                  <td className="whitespace-nowrap border border-slate-200 text-left align-middle">
                    {s.level.year} {s.level.education} {s.level.specialty}
                  </td>
                  <td className="font-bold whitespace-nowrap border border-slate-200 text-left align-middle">
                    {(s.answers.reduce((total, answer) => total + answer.score, 0) / exam.nb_question) * 100} %
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
