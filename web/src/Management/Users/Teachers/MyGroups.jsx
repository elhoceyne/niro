import { useNavigate } from "react-router-dom";
import { useUserGroups } from "@/hooks/useStudents.js";

export function MyGroups() {
	const groups = useUserGroups();
	const navigate = useNavigate();

	return (
		<>
			<div className="break-words w-full shadow-lg overflow-auto border-0">
				<div className="w-full">
					<table className=" w-full border-collapse ">
						<thead className="sticky top-0 whitespace-nowrap">
							<tr>
								<th className={" align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500 "}>Module</th>
								<th className={" align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500 "}>Capacity</th>
								<th className={" align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500 "}>teacher</th>
								<th className={" align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500 "}>Level</th>
							</tr>
						</thead>
						<tbody>
							{groups.map((group, id) => {
								return (
									<tr
										onClick={(event) => {
											event.preventDefault();
											navigate("/groups/" + group.id);
										}}
										key={id}
										className=" bg-white hover:bg-slate-100 "
									>
										<th className={" whitespace-nowrap border border-slate-200 text-left align-middle"}>
											<span className={"font-bold "}>{group.module}</span>
										</th>
										<th className={" whitespace-nowrap border border-slate-200 text-left align-middle"}>
											<span className={"font-bold "}>{group.capacity}</span>
										</th>
										<td className={" whitespace-nowrap border border-slate-200 text-left align-middle"}>{group.teacher.user.firstname}</td>
										<td className={" whitespace-nowrap border border-slate-200 text-left align-middle"}>
											{group.level.year} {group.level.education} {group.level.specialty}
										</td>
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
