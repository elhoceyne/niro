import { useUserGroups } from "@/hooks/useStudents.js";

export function MyGroups() {
	const groups = useUserGroups();

	return (
		<>
			<div className="grid grid-cols-2 gap-4">
				<div className="p-4 flex flex-col bg-white shadow-lg rounded-lg">
					<h3 className=" font-semibold dark:text-white">Groups</h3>
					<div className="break-words w-full shadow-lg overflow-auto border-0">
						<div className="w-full">
							<table className=" w-full border-collapse ">
								<thead className="sticky top-0 whitespace-nowrap">
									<tr>
										<th className={" align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500 "}>Module</th>
										<th className={" align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500 "}>teacher</th>
									</tr>
								</thead>
								<tbody>
									{groups.map((group, id) => {
										return (
											<tr key={id} className=" bg-white hover:bg-slate-100 ">
												<th className={" whitespace-nowrap border border-slate-200 text-left align-middle"}>
													<span className={"font-bold "}>{group.module}</span>
												</th>
												<td className={" whitespace-nowrap border border-slate-200 text-left align-middle"}>{group.teacher.user.firstname}</td>
											</tr>
										);
									})}
								</tbody>
							</table>
						</div>
					</div>
				</div>
			</div>
		</>
	);
}
