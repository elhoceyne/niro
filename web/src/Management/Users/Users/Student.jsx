import { useState } from "react";
import moment from "moment";
import { SafeBoundary } from "@/Components/Resilience";
import { Checkouts } from "./Checkouts";

export function Student({ student, getUser }) {
	const [groupId, setGroupId] = useState("");

	if (!student) return null;

	return (
		<div className="space-y-4">
			{student.supervisor ? (
				<div className="flex w-full flex-row flex-wrap gap-4">
					<div className="flex w-full flex-col justify-between gap-2 rounded-xl border border-border bg-surface p-4 shadow-sm">
						<h4 className="text-sm font-bold uppercase text-muted">Supervisor</h4>
						<h4 className="font-display font-bold text-foreground">
							{student.supervisor?.user?.firstname} {student.supervisor?.user?.lastname}
						</h4>
						<p className="font-display text-sm text-muted">
							{student.supervisor?.user?.email}
						</p>
					</div>
				</div>
			) : null}

			<div className="rounded-xl border border-border bg-surface p-4 shadow-sm">
				<div className="mb-2 flex items-center justify-between">
					<h6 className="font-semibold text-foreground">Groups</h6>
					{groupId ? (
						<button
							type="button"
							onClick={() => setGroupId("")}
							className="text-xs font-medium text-primary hover:underline"
						>
							Show all checkouts
						</button>
					) : null}
				</div>
				<div className="w-full overflow-auto rounded-lg border border-border">
					<table className="w-full border-collapse">
						<thead className="sticky top-0 whitespace-nowrap bg-surface-elevated">
							<tr>
								<th className="px-3 py-2.5 text-left text-xs font-semibold uppercase text-foreground">
									Group Name
								</th>
								<th className="px-3 py-2.5 text-left text-xs font-semibold uppercase text-foreground">
									Debt
								</th>
								<th className="w-full px-3 py-2.5 text-left text-xs font-semibold uppercase text-foreground">
									Presence (Month / Session)
								</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-border">
							{(student.groups ?? []).length === 0 ? (
								<tr>
									<td colSpan={3} className="px-4 py-6 text-center text-sm text-muted">
										No enrolled groups.
									</td>
								</tr>
							) : (
								student.groups.map((group, idx) => (
									<tr
										onClick={() =>
											setGroupId((prev) => (prev === group.id ? "" : group.id))
										}
										key={group.id ?? idx}
										className={`cursor-pointer transition-colors ${
											group.id === groupId
												? "bg-primary/10"
												: group.pivot?.status === "active"
													? "bg-surface hover:bg-surface-elevated"
													: "bg-accent/40 hover:bg-accent"
										}`}
									>
										<td className="whitespace-nowrap px-3 py-2.5 text-left align-middle">
											<span className="font-bold text-foreground">
												{group.module} {group.type} {group.teacher?.user?.firstname}
											</span>
										</td>
										<td className="whitespace-nowrap px-3 py-2.5 text-left align-middle text-sm text-foreground">
											{group.pivot?.debt ?? 0}
										</td>
										<td className="flex whitespace-nowrap p-0 text-left align-middle">
											{(group.presences ?? []).map((item, pIdx) => (
												<div
													key={item.id ?? pIdx}
													className="flex h-full flex-col items-center border-x border-border p-2 text-xs"
												>
													<span className="font-bold">
														{moment().month((item.month ?? 1) - 1).format("MMMM")} /{" "}
														{item.session_number}
													</span>
													<span className="capitalize text-muted">{item.pivot?.status}</span>
												</div>
											))}
										</td>
									</tr>
								))
							)}
						</tbody>
					</table>
				</div>
			</div>

			<div className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 shadow-sm">
				<h4 className="font-semibold text-foreground">Checkouts</h4>
				<SafeBoundary>
					<Checkouts student={student} groupId={groupId} getUser={getUser} />
				</SafeBoundary>
			</div>
		</div>
	);
}
