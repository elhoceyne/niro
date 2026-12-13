import { useState } from "react";
import moment from "moment";
import { FormModal } from "@/Components/Dropdowns/FormModal";
import { FormErrorBanner, SafeBoundary, TableSkeleton } from "@/Components/Resilience";
import { useUserExams } from "@/hooks/useStudents.js";
import { StudentAnswers } from "@/Management/Exams/StudentAnswers";

export function MyExams() {
	const exams = useUserExams();
	const [answers, setAnswers] = useState([]);
	const [info, setInfo] = useState(false);

	const showInfo = (examAnswers) => {
		setAnswers(examAnswers ?? []);
		setInfo(true);
	};

	return (
		<SafeBoundary>
			{info ? (
				<FormModal hide={() => setInfo(false)} title="Exam Info">
					<StudentAnswers answers={answers} />
				</FormModal>
			) : null}

			<FormErrorBanner message={exams.error} className="mb-4" />

			{exams.isLoading ? (
				<TableSkeleton rows={5} columns={4} />
			) : (
				<div className="w-full overflow-auto rounded-xl border border-border bg-surface shadow-sm">
					<table className="w-full border-collapse">
						<thead className="sticky top-0 whitespace-nowrap bg-surface-elevated">
							<tr>
								<th className="px-3 py-2.5 text-left text-xs font-semibold uppercase text-foreground">
									Exam
								</th>
								<th className="px-3 py-2.5 text-left text-xs font-semibold uppercase text-foreground">
									Date
								</th>
								<th className="px-3 py-2.5 text-left text-xs font-semibold uppercase text-foreground">
									Questions
								</th>
								<th className="px-3 py-2.5 text-left text-xs font-semibold uppercase text-foreground">
									Score
								</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-border">
							{exams.length === 0 ? (
								<tr>
									<td colSpan={4} className="px-4 py-6 text-center text-sm text-muted">
										No exams found.
									</td>
								</tr>
							) : (
								exams.map((exam, idx) => {
									const totalScore = (exam.answers ?? []).reduce(
										(total, answer) => total + (answer.score ?? 0),
										0
									);
									const pct = exam.nb_question
										? Math.min(100, Math.round(((totalScore / exam.nb_question) * 100) * 10) / 10)
										: 0;

									return (
										<tr key={exam.id ?? idx} className="bg-surface hover:bg-surface-elevated">
											<td className="flex items-center gap-2 whitespace-nowrap px-3 py-2.5 text-left align-middle">
												<button
													type="button"
													title="View answers"
													onClick={() => showInfo(exam.answers)}
													className="flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-canvas text-foreground shadow-sm hover:bg-accent"
												>
													<i className="fa-solid fa-info" />
												</button>
												<span className="font-bold text-foreground">{exam.title}</span>
											</td>
											<td className="whitespace-nowrap px-3 py-2.5 text-left align-middle text-sm text-foreground">
												{moment(exam.date).format("DD-MMMM hh:mm")}
											</td>
											<td className="whitespace-nowrap px-3 py-2.5 text-left align-middle text-sm text-foreground">
												{exam.nb_question}
											</td>
											<td className="whitespace-nowrap px-3 py-2.5 text-left align-middle text-sm font-bold text-foreground">
												{pct} %
											</td>
										</tr>
									);
								})
							)}
						</tbody>
					</table>
				</div>
			)}
		</SafeBoundary>
	);
}
