import { useState } from "react";
import { Link } from "react-router-dom";
import { Loading } from "@/Components/Loaders/Loading";
import { useUnenrolledGroups, useRegisterInGroups } from "@/hooks/useStudents.js";

export function GroupRegister({ student, hide, setStep }) {
	const [groups, setGroups] = useState({});

	const other_groups = useUnenrolledGroups(student?.id);
	const { register, isPending } = useRegisterInGroups(student?.id, hide);

	return (
		<>
			<div className="flex flex-row items-center justify-between ">
				<h6 className="text-foreground font-bold uppercase">Registration Form</h6>
				<div className="flex justify-center my-4 ">
					{Object.keys(groups).length > 0 && (
						<button
							className="px-4 py-2 text-foreground bg-primary bg-primary font-bold uppercase rounded-lg shadow hover:shadow-md outline-none focus:outline-none ease-linear transition-all duration-150"
							type="button"
							onClick={() => register(groups)}
							disabled={isPending}
						>
							{isPending ? <Loading width="20px" height={"20px"} color="white" weight={"2px"}></Loading> : ""}
							Register Group Now
						</button>
					)}
				</div>
				<Link className="text-foreground ease-linear transition-all duration-150 text-foreground font-bold uppercase" role={"button"} onClick={() => setStep("groups")}>
					<>
						<i className="fa-solid fa-close"></i> Cancel
					</>
				</Link>
			</div>
			<div className="overflow-auto max-h-96">
				<table className="items-center w-full bg-transparent border-collapse">
					<thead>
						<tr>
							<th className={"align-middle uppercase whitespace-nowrap font-semibold text-left bg-surface text-foreground border-acccent"}>Name</th>
							<th className={"align-middle uppercase whitespace-nowrap font-semibold text-left bg-surface text-foreground border-acccent"}>Capacity</th>
							<th className={"align-middle uppercase whitespace-nowrap font-semibold text-left bg-surface text-foreground border-acccent"}>Teacher</th>
							<th className={"align-middle uppercase whitespace-nowrap font-semibold text-left bg-surface text-foreground border-acccent"}>Price</th>
							<th className={"align-middle uppercase whitespace-nowrap font-semibold text-left bg-surface text-foreground border-acccent"}>Number of Rest Sessions</th>
							<th className={"align-middle uppercase whitespace-nowrap font-semibold text-left bg-surface text-foreground border-acccent"}>Discount</th>
							<th className={"align-middle uppercase whitespace-nowrap font-semibold text-left bg-surface text-foreground border-acccent"}>Total</th>
						</tr>
					</thead>
					<tbody>
						{other_groups.map((other_group, id) => (
							<tr key={id}>
								<th className="border-t-0 align-middle border-l-0 border-r-0 whitespace-nowrap text-left bg-canvas">
									<input
										type="checkbox"
										className="w-4 h-4 text-foreground-hover bg-surface border-accent rounded-lg focus:ring-primary dark:focus:ring-primary-hover dark:ring-offset-gray-800 focus:ring-2 dark:bg-secondary-hover border-accent"
										onChange={(event) => {
											setGroups((prev) => {
												const newGroups = { ...prev };
												if (event.target.checked) {
													newGroups[other_group.id] = {
														...other_group,
														rest_session: other_group.nb_session - other_group.current_nb_session + 1,
														discount: 0,
													};
												} else {
													delete newGroups[other_group.id];
												}
												return newGroups;
											});
										}}
									/>
									<span className="ml-3 font-bold text-foreground">{other_group.name}</span>
								</th>
								<td className="border-t-0 align-middle border-l-0 border-r-0 whitespace-nowrap text-left bg-canvas">
									{other_group.students?.length} / {other_group.capacity}
								</td>
								<td className="border-t-0 align-middle border-l-0 border-r-0 whitespace-nowrap text-left bg-canvas">{other_group.teacher.user.firstname}</td>
								<td className="border-t-0 align-middle border-l-0 border-r-0 whitespace-nowrap text-left bg-canvas">{other_group.price_per_month}</td>
								<td className="border-t-0 align-middle border-l-0 border-r-0 whitespace-nowrap text-left bg-canvas">{other_group.nb_session - other_group.current_nb_session + 1}</td>
								<td className="border-t-0 align-middle border-l-0 border-r-0 whitespace-nowrap text-left bg-canvas">
									{groups[other_group.id] ? (
										<input
											type="number"
											onWheel={(event) => event.target.blur()}
											className="outline-none border"
											defaultValue={0}
											max={other_group.price_per_month}
											min={0}
											onChange={(event) => {
												const discount = event.target.value;
												setGroups((prev) => {
													const newGroups = { ...prev };
													newGroups[other_group.id].discount = discount;
													return newGroups;
												});
											}}
										/>
									) : (
										"Select the group first"
									)}
								</td>
								<td className="border-t-0 align-middle border-l-0 border-r-0 whitespace-nowrap text-left bg-canvas">
									{groups[other_group.id]
										? (other_group.price_per_month / other_group.nb_session) * groups[other_group.id].rest_session - groups[other_group.id].discount
										: other_group.price_per_month}
								</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>
		</>
	);
}
