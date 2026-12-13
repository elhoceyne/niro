import { useNavigate } from "react-router-dom";
import { FormErrorBanner, SafeBoundary, TableSkeleton } from "@/Components/Resilience";
import { useTeacherStudents } from "@/hooks/useTeachers.js";

function formatPhones(raw) {
	if (Array.isArray(raw)) {
		return raw
			.map((p) => (typeof p === "string" ? p : p?.value))
			.filter(Boolean)
			.join(", ");
	}
	return raw || "";
}

export function MyStudents() {
	const students = useTeacherStudents();
	const navigate = useNavigate();

	return (
		<SafeBoundary>
			<div className="space-y-3">
				<FormErrorBanner message={students.error} />
				{students.isLoading ? (
					<TableSkeleton rows={5} columns={4} />
				) : (
					<div className="w-full overflow-auto rounded-xl border border-border bg-surface shadow-sm">
						<table className="w-full border-collapse">
							<thead className="sticky top-0 whitespace-nowrap bg-surface-elevated">
								<tr>
									<th className="px-3 py-2.5 text-left text-xs font-semibold uppercase text-foreground">
										Name
									</th>
									<th className="px-3 py-2.5 text-left text-xs font-semibold uppercase text-foreground">
										Email
									</th>
									<th className="px-3 py-2.5 text-left text-xs font-semibold uppercase text-foreground">
										Level
									</th>
									<th className="px-3 py-2.5 text-left text-xs font-semibold uppercase text-foreground">
										Phone Number
									</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-border">
								{students.length === 0 ? (
									<tr>
										<td colSpan={4} className="px-4 py-6 text-center text-sm text-muted">
											No students found.
										</td>
									</tr>
								) : (
									students.map((student, idx) => (
										<tr
											onClick={() => navigate(`/users/${student.user_id}`)}
											key={student.id ?? idx}
											className={`cursor-pointer ${
												student.active
													? "bg-surface hover:bg-surface-elevated"
													: "bg-danger/10 hover:bg-danger/20"
											}`}
										>
											<td className="whitespace-nowrap px-3 py-2.5 text-left align-middle font-bold text-foreground">
												{student.user?.firstname}
											</td>
											<td className="whitespace-nowrap px-3 py-2.5 text-left align-middle text-sm text-foreground">
												{student.user?.email}
											</td>
											<td className="whitespace-nowrap px-3 py-2.5 text-left align-middle text-sm text-muted">
												{student.level?.year} {student.level?.education} {student.level?.specialty}
											</td>
											<td className="whitespace-nowrap px-3 py-2.5 text-left align-middle text-sm text-muted">
												{formatPhones(student.user?.phone_numbers)}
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
