import { useNavigate } from "react-router-dom";
import moment from "moment/moment";
import { useTeacherExams } from "@/hooks/useTeachers.js";

export function MyExams() {
	const navigate = useNavigate();
	const { exams, openExam, closeExam, deleteExam } = useTeacherExams();

	return (
		<div className="flex flex-col gap-4">
			<div className="flex flex-row justify-between">
				<h1 className=" font-bold">Exams</h1>
				<button
					onClick={(event) => {
						event.stopPropagation();
						navigate("/exams/create");
					}}
					className="text-foreground bg-primary hover:bg-primary-hover rounded-lg "
				>
					Create Exam
				</button>
			</div>
			<div className="grid grid-cols-3 gap-4">
				{exams.map((exam, id) => {
					return (
						<div
							key={id}
							onClick={(event) => {
								event.preventDefault();
								navigate("/exams/" + exam.id);
							}}
							className="rounded-lg bg-canvas shadow-lg flex flex-col gap-4"
						>
							<div className="flex flex-row justify-between">
								<h1 className=" font-medium flex flex-col">
									{exam.title} <span className={exam.status === "closed" ? "text-danger" : exam.status === "pending" ? "text-warning" : "text-success"}>{exam.status}</span>
								</h1>
								<div className="flex flex-col ">
									{exam.status !== "opened" ? (
										<button
											onClick={(event) => {
												event.stopPropagation();
												openExam(exam.id);
											}}
										>
											<i className="fa-solid fa-lock-open text-success bg-surface rounded-full text-center "></i>
										</button>
									) : (
										<button
											onClick={(event) => {
												event.stopPropagation();
												closeExam(exam.id);
											}}
										>
											<i className="fa-solid fa-lock text-danger bg-surface rounded-full text-center "></i>
										</button>
									)}
									<button
										onClick={(event) => {
											event.stopPropagation();
											navigate("/exams/" + exam.id);
										}}
									>
										<i className="fa-solid fa-info text-foreground bg-surface rounded-full text-center "></i>
									</button>
									<button
										onClick={(event) => {
											event.stopPropagation();
											deleteExam(exam.id);
										}}
									>
										<i className="fa-solid fa-trash text-danger bg-surface rounded-full text-center "></i>
									</button>
								</div>
							</div>
							<div className="flex flex-col gap-2">
								<div className="flex flex-row gap-2">
									<label>date: </label>
									<p>{moment(exam.date).format("DD-MMMM hh:mm")}</p>
								</div>
								<div className="flex flex-row gap-2">
									<label>duration: </label>
									<p>{exam.duration}</p>
								</div>
								<div className="flex flex-row gap-2">
									<label>questions: </label>
									<p>{exam.nb_question}</p>
								</div>
							</div>
							{exam.status !== "closed" && (
								<div className="flex flex-row-reverse">
									<button
										onClick={(event) => {
											event.stopPropagation();
											navigate("/exams/" + exam.id + "/take");
										}}
										className="text-foreground bg-primary hover:bg-primary-hover rounded-lg "
									>
										Take Exam
									</button>
								</div>
							)}
						</div>
					);
				})}
			</div>
		</div>
	);
}
