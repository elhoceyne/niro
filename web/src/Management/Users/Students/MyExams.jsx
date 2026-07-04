import { useState } from "react";
import { Link } from "react-router-dom";
import { StudentAnswers } from "@/Management/Exams/StudentAnswers";
import moment from "moment";
import { FormModal } from "@/Components/Dropdowns/FormModal";
import { useUserExams } from "@/hooks/useStudents.js";

export function MyExams() {
	const exams = useUserExams();
	const [answers, setAnswers] = useState([]);
	const [info, setInfo] = useState(false);

	const showInfo = (answers) => {
		setAnswers(answers);
		setInfo(true);
	};

	return (
		<>
			{info ? (
				<FormModal hide={() => setInfo(false)} title={"Exam Info"}>
					<StudentAnswers answers={answers}></StudentAnswers>
				</FormModal>
			) : (
				""
			)}
			<div className="break-words w-full shadow-lg overflow-auto ">
				<table className=" w-full border-collapse ">
					<thead className="sticky top-0 whitespace-nowrap">
						<tr>
							<th className={" align-middle uppercase font-semibold text-left bg-surface text-foreground "}>Exam</th>
							<th className={" align-middle uppercase font-semibold text-left bg-surface text-foreground "}>Date</th>
							<th className={" align-middle uppercase font-semibold text-left bg-surface text-foreground "}>Questions</th>
							<th className={" align-middle uppercase font-semibold text-left bg-surface text-foreground "}>Score</th>
						</tr>
					</thead>
					<tbody>
						{exams?.map((exam, id) => {
							return (
								<tr key={id} className=" bg-canvas bg-surface ">
									<th className={" whitespace-nowrap  border-accent text-left align-middle flex items-center gap-2"}>
										<Link
											role={"button"}
											onClick={(event) => {
												event.stopPropagation();
												showInfo(exam.answers);
											}}
											className="hover:text-foreground transition duration-150 ease-in-out bg-canvas rounded-lg shadow-md hover:shadow-lg w-8 h-8 text-center"
										>
											<i className="fa-solid fa-info"></i>
										</Link>
										<span className={"font-bold "}>{exam.title}</span>
									</th>
									<td className={" whitespace-nowrap  border-accent text-left align-middle"}>{moment(exam.date).format("DD-MMMM hh:mm")}</td>
									<td className={" whitespace-nowrap  border-accent text-left align-middle"}>{exam.nb_question}</td>
									<td className={" font-bold whitespace-nowrap  border-accent text-left align-middle"}>
										{(exam.answers.reduce((total, answer) => total + answer.score, 0) / exam.nb_question) * 100} %
									</td>
								</tr>
							);
						})}
					</tbody>
				</table>
			</div>
		</>
	);
}
