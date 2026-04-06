import { Link, useNavigate } from "react-router-dom";
import { useTeacherStudents } from "@/hooks/useTeachers.js";

export function MyStudents() {
	const students = useTeacherStudents();
	const navigate = useNavigate();

	return (
		<>
			<div className="break-words w-full shadow-lg overflow-auto border-0">
				<div className="w-full">
					<table className=" w-full border-collapse ">
						<thead className="sticky top-0 whitespace-nowrap">
							<tr>
								<th className={" align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500 "}>Name</th>
								<th className={" align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500 "}>Email</th>
								<th className={" align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500 "}>Level</th>
								<th className={" align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500 "}>Phone Number</th>
							</tr>
						</thead>
						<tbody>
							{students.map((student, id) => {
								return (
									<tr
										onClick={(event) => {
											event.preventDefault();
											navigate("/users/" + student.user_id);
										}}
										key={id}
										className={student.active ? " bg-white hover:bg-slate-100 cursor-grab " : "bg-rose-100 cursor-grab "}
									>
										<th className={" whitespace-nowrap border border-slate-200 text-left align-middle"}>
											<span className={"font-bold "}>{student.user.firstname}</span>
										</th>
										<td className={" whitespace-nowrap border border-slate-200 text-left align-middle"}>{student.user.email}</td>
										<td className={" whitespace-nowrap border border-slate-200 text-left align-middle"}>
											{student.level.year} {student.level.education} {student.level.specialty}
										</td>
										<td className={" whitespace-nowrap border border-slate-200 text-left align-middle"}>{student.user.phone_number}</td>
									</tr>
								);
							})}
						</tbody>
					</table>
				</div>
			</div>
		</>
	);
}
