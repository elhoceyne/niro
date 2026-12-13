import { useNavigate } from "react-router-dom";
import { FormErrorBanner, SafeBoundary, TableSkeleton } from "@/Components/Resilience";
import { useUserGroups } from "@/hooks/useStudents.js";

export function MyGroups() {
	const groups = useUserGroups();
	const navigate = useNavigate();

	return (
		<SafeBoundary>
			<div className="space-y-3">
				<FormErrorBanner message={groups.error} />
				{groups.isLoading ? (
					<TableSkeleton rows={5} columns={4} />
				) : (
					<div className="w-full overflow-auto rounded-xl border border-border bg-surface shadow-sm">
						<table className="w-full border-collapse">
							<thead className="sticky top-0 whitespace-nowrap bg-surface-elevated">
								<tr>
									<th className="px-3 py-2.5 text-left text-xs font-semibold uppercase text-foreground">
										Module
									</th>
									<th className="px-3 py-2.5 text-left text-xs font-semibold uppercase text-foreground">
										Capacity
									</th>
									<th className="px-3 py-2.5 text-left text-xs font-semibold uppercase text-foreground">
										Teacher
									</th>
									<th className="px-3 py-2.5 text-left text-xs font-semibold uppercase text-foreground">
										Level
									</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-border">
								{groups.length === 0 ? (
									<tr>
										<td colSpan={4} className="px-4 py-6 text-center text-sm text-muted">
											No groups found.
										</td>
									</tr>
								) : (
									groups.map((group, idx) => (
										<tr
											onClick={() => navigate(`/groups/${group.id}`)}
											key={group.id ?? idx}
											className="cursor-pointer bg-surface hover:bg-surface-elevated"
										>
											<td className="whitespace-nowrap px-3 py-2.5 text-left align-middle font-bold text-foreground">
												{group.module}
											</td>
											<td className="whitespace-nowrap px-3 py-2.5 text-left align-middle font-bold text-foreground">
												{group.capacity}
											</td>
											<td className="whitespace-nowrap px-3 py-2.5 text-left align-middle text-sm text-foreground">
												{group.teacher?.user?.firstname}
											</td>
											<td className="whitespace-nowrap px-3 py-2.5 text-left align-middle text-sm text-muted">
												{group.level?.year} {group.level?.education} {group.level?.specialty}
											</td>
										</tr>
									))
								)}
							</tbody>
						</table>
					</div>
				)}
			</div>
		</SafeBoundary>
	);
}
