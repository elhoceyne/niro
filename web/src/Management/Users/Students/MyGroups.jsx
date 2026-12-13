import { FormErrorBanner, SafeBoundary, TableSkeleton } from "@/Components/Resilience";
import { useUserGroups } from "@/hooks/useStudents.js";

export function MyGroups() {
	const groups = useUserGroups();

	return (
		<SafeBoundary>
			<div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
				<div className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 shadow-sm">
					<h3 className="font-semibold text-foreground">Groups</h3>
					<FormErrorBanner message={groups.error} />
					{groups.isLoading ? (
						<TableSkeleton rows={4} columns={2} />
					) : (
						<div className="w-full overflow-auto rounded-lg border border-border">
							<table className="w-full border-collapse">
								<thead className="sticky top-0 whitespace-nowrap bg-surface-elevated">
									<tr>
										<th className="px-3 py-2.5 text-left text-xs font-semibold uppercase text-foreground">
											Module
										</th>
										<th className="px-3 py-2.5 text-left text-xs font-semibold uppercase text-foreground">
											Teacher
										</th>
									</tr>
								</thead>
								<tbody className="divide-y divide-border">
									{groups.length === 0 ? (
										<tr>
											<td colSpan={2} className="px-4 py-6 text-center text-sm text-muted">
												No groups found.
											</td>
										</tr>
									) : (
										groups.map((group, idx) => (
											<tr key={group.id ?? idx} className="bg-surface hover:bg-surface-elevated">
												<td className="whitespace-nowrap px-3 py-2.5 text-left align-middle font-bold text-foreground">
													{group.module}
												</td>
												<td className="whitespace-nowrap px-3 py-2.5 text-left align-middle text-sm text-foreground">
													{group.teacher?.user?.firstname}
												</td>
											</tr>
										))
									)}
								</tbody>
							</table>
						</div>
					)}
				</div>
			</div>
		</SafeBoundary>
	);
}
