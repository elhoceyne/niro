import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import moment from "moment/moment";
import QRCode from "react-qr-code";
import { PortalWrapper } from "@/Layouts/PortalWrapper";
import {
  ActionButton,
  DetailSkeleton,
  FormErrorBanner,
  SafeBoundary,
  TableSkeleton,
} from "@/Components/Resilience";
import { StudentAnswers } from "./StudentAnswers";
import { useStudentExams } from "@/hooks/useExams.js";

export function StudentExams() {
  const [answers, setAnswers] = useState([]);
  const [info, setInfo] = useState(false);
  const navigate = useNavigate();

  const { student_id } = useParams();
  const student = useStudentExams(student_id);

  const showInfo = (a) => {
    setAnswers(a ?? []);
    setInfo(true);
  };

  return (
    <SafeBoundary title="Unable to load student exams" onReset={student.reload}>
      {info && (
        <PortalWrapper>
          <div className="fixed bg-black/25 top-0 left-0 z-50 w-full h-screen flex justify-center items-center">
            <div className="bg-surface w-full rounded-lg max-h-[calc(100vh-3rem)] h-auto flex flex-col align-middle overflow-auto scrollbar-hide gap-4">
              <div className="flex flex-row items-center justify-between p-4 bg-canvas rounded-t-lg">
                <h6 className="text-foreground font-bold capitalize">Student Answers</h6>
                <button
                  className="hover:text-foreground hover:bg-danger-hover text-secondary w-8 h-8 rounded-full hover:shadow-lg outline-none ease-linear transition-all duration-150"
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    setInfo(false);
                  }}
                >
                  <i className="fa-solid fa-close" />
                </button>
              </div>
              <div className="p-4">
                <StudentAnswers answers={answers} />
              </div>
            </div>
          </div>
        </PortalWrapper>
      )}

      {student.error && (
        <div className="my-2 flex flex-col gap-2">
          <FormErrorBanner message={student.error} />
          <div>
            <ActionButton variant="secondary" onClick={student.reload}>
              Retry
            </ActionButton>
          </div>
        </div>
      )}

      {student.isLoading ? (
        <div className="flex flex-col gap-4">
          <DetailSkeleton />
          <TableSkeleton rows={4} columns={4} />
        </div>
      ) : (
        <>
          <div
            onClick={() => student.user_id && navigate("/users/" + student.user_id)}
            className="cursor-pointer flex md:flex-row flex-col-reverse p-4 bg-canvas shadow-lg rounded-lg gap-4 w-full justify-between bg-surface transition-all duration-150"
          >
            <div className="flex flex-row gap-4">
              <div className="flex flex-col font-light text-foreground">
                <h5 className="text-foreground font-medium font-mono capitalize">
                  {student.user?.firstname}
                </h5>
                <h6>
                  {student.user?.email} / {student.user?.phone_numbers}
                </h6>
                <h6 className="capitalize">Student</h6>
              </div>
            </div>
            <div className="md:w-20 sm:h-20 w-full aspect-square">
              {student.user_id && (
                <QRCode
                  value={String(student.user_id)}
                  style={{ height: "100%", width: "100%" }}
                />
              )}
            </div>
          </div>

          <div className="break-words w-full shadow-lg overflow-auto">
            <table className="w-full border-collapse">
              <thead className="sticky top-0 whitespace-nowrap">
                <tr>
                  <th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">
                    Exam
                  </th>
                  <th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">
                    Date
                  </th>
                  <th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">
                    Questions
                  </th>
                  <th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">
                    Score
                  </th>
                </tr>
              </thead>
              <tbody>
                {student.exams?.map((exam, id) => {
                  const totalScore = (exam.answers ?? []).reduce(
                    (total, answer) => total + (answer.score ?? 0),
                    0,
                  );
                  const percentage = exam.nb_question
                    ? Math.min(100, Math.round(((totalScore / exam.nb_question) * 100) * 10) / 10)
                    : 0;
                  return (
                    <tr key={exam.id ?? id} className="bg-canvas bg-surface">
                      <th className="whitespace-nowrap  border-accent text-left align-middle flex items-center gap-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            showInfo(exam.answers);
                          }}
                          aria-label="View student answers"
                          className="hover:text-foreground transition duration-150 ease-in-out bg-canvas rounded-lg shadow-md hover:shadow-lg w-8 h-8 text-center"
                        >
                          <i className="fa-solid fa-info" />
                        </button>
                        <span className="font-bold">{exam.title}</span>
                      </th>
                      <td className="whitespace-nowrap  border-accent text-left align-middle">
                        {moment(exam.date).format("DD-MMMM hh:mm")}
                      </td>
                      <td className="whitespace-nowrap  border-accent text-left align-middle">
                        {exam.nb_question}
                      </td>
                      <td className="font-bold whitespace-nowrap  border-accent text-left align-middle">
                        {percentage} %
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </SafeBoundary>
  );
}
