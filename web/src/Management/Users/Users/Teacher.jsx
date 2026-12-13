import { useState } from "react";
import { useNavigate } from "react-router-dom";
import moment from "moment";
import { useTranslation } from "react-i18next";
import {
	ActionButton,
	FormErrorBanner,
	SafeBoundary,
	TableSkeleton,
} from "@/Components/Resilience";
import { useTeacherDetail } from "@/hooks/useUsers.js";

function formatPhones(raw) {
	if (Array.isArray(raw)) {
		return raw
			.map((p) => (typeof p === "string" ? p : p?.value))
			.filter(Boolean)
			.join(", ");
	}
	return raw || "";
}

export function Teacher({ user }) {
	const [selected_group, setSelectedGroup] = useState(null);
	const [month, setMonth] = useState(moment().month());
	const { t } = useTranslation();
	const navigate = useNavigate();

	const { teacher, isLoading, error } = useTeacherDetail(user?.teacher?.id, month);

	const generateCSV = () => {
		const groups = teacher?.groups ?? [];
		let csvContent = `${t("teacher_data")}: ${teacher?.user?.firstname ?? ""}\n`;
		csvContent += `${t("salary_statement_teacher_month")}: ${parseInt(month, 10) + 1}\n\n`;

		groups.forEach((group, index) => {
			const presences = group?.presences ?? [];
			const students = group?.students ?? [];
			csvContent += "\n";
			csvContent += `${t("number")}: ${index + 1} ,,${t("subject")}: ${teacher?.modules ?? ""}\n`;
			csvContent += `,,${t("level")}: ${teacher?.levels ?? ""}\n`;
			csvContent += `,,${t("salary")}: ${group?.price_per_month ?? 0}\n`;
			csvContent += `,,${t("print_time")}: ${moment().format("HH:mm DD-MM-YYYY")}\n\n`;
			csvContent += `${t("number")},${t("student_name")},`;

			presences.forEach((_, idx) => {
				csvContent += `${idx + 1},`;
			});

			csvContent += `${t("amount")},${t("paid_price")},${t("discount")},${t("teacher_amount")},${t("school")},${t("notes")}\n,,`;
			presences.forEach((session) => {
				csvContent += `${moment(session.starts_at).format("DD-MM-YYYY HH:mm")},`;
			});
			csvContent += "\n";

			students.forEach((student, idx) => {
				csvContent += `${idx + 1},${student?.user?.firstname ?? ""},`;
				presences.forEach((session) => {
					const presenceStatus =
						session.students?.find((s) => s.user_id === student.user_id)?.pivot?.status || "";
					csvContent += `${presenceStatus},`;
				});

				const checkout = student.checkouts?.[0];
				const price = checkout?.price ?? 0;
				const paidPrice = checkout?.paid_price ?? 0;
				const discount = checkout?.discount ?? 0;
				const teacherPct = checkout?.teacher_percentage ?? 0;

				csvContent += `${price},${paidPrice},${discount},`;
				csvContent += `${((price - discount) * teacherPct) / 100 || 0},`;
				csvContent += `${((price - discount) * (100 - teacherPct)) / 100 || 0},`;
				csvContent += `${checkout?.notes || "N/A"},\n`;
			});

			csvContent += `${t("total_students_count")},`;
			csvContent += ",";
			presences.forEach((session) => {
				csvContent += `${(session.students ?? []).filter((s) => s.pivot?.status === "present").length},`;
			});

			csvContent += ",,,,,,\n";
			csvContent += `${t("total")},,`;
			presences.forEach(() => {
				csvContent += ",";
			});

			csvContent += `${students.reduce((acc, s) => acc + (s.checkouts?.[0]?.price ?? 0), 0)},`;
			csvContent += `${students.reduce((acc, s) => acc + (s.checkouts?.[0]?.paid_price ?? 0), 0)},`;
			csvContent += `${students.reduce((acc, s) => acc + (s.checkouts?.[0]?.discount ?? 0), 0)},`;
			csvContent += `${students.reduce(
				(acc, s) =>
					acc +
					(((s.checkouts?.[0]?.price ?? 0) - (s.checkouts?.[0]?.discount ?? 0)) *
						(teacher?.percentage ?? 0)) /
						100,
				0
			)},`;
			csvContent += `${students.reduce(
				(acc, s) =>
					acc +
					(((s.checkouts?.[0]?.price ?? 0) - (s.checkouts?.[0]?.discount ?? 0)) *
						(100 - (teacher?.percentage ?? 0))) /
						100,
				0
			)},\n`;
			csvContent += `${t("debt")},,`;
			presences.forEach(() => {
				csvContent += ",";
			});
			const debt =
				students.reduce(
					(acc, s) =>
						acc +
						((s.checkouts?.[0]?.price ?? 0) -
							(s.checkouts?.[0]?.discount ?? 0) -
							(s.checkouts?.[0]?.paid_price ?? 0)),
					0
				) || 0;
			csvContent += `,,,,${debt},\n`;
		});

		const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
		const url = window.URL.createObjectURL(blob);
		const link = document.createElement("a");
		link.setAttribute("href", url);
		link.setAttribute("download", "monthly_report.csv");
		document.body.appendChild(link);
		link.click();
		document.body.removeChild(link);
		window.URL.revokeObjectURL(url);
	};

	return (
		<SafeBoundary>
			<div className="grid grid-cols-1 gap-4 rounded-xl border border-border bg-surface p-4 shadow-sm lg:grid-cols-2">
				<div className="flex w-full justify-center lg:col-span-2">
					<ActionButton
						type="button"
						disabled={isLoading || !teacher?.groups?.length}
						onClick={generateCSV}
						className="w-full font-bold uppercase"
					>
						Generate Monthly Teacher Salary (CSV)
					</ActionButton>
				</div>

				<FormErrorBanner message={error} className="lg:col-span-2" />

				<div className="flex flex-col gap-3">
					<div className="flex items-center justify-between">
						<h6 className="font-semibold text-foreground">Groups</h6>
						<div className="flex items-center space-x-4 px-2">
							<button
								type="button"
								onClick={() => setMonth((prev) => (prev - 1 + 12) % 12)}
								className="rounded p-1 text-foreground hover:bg-surface-elevated"
							>
								<i className="fa-solid fa-chevron-left text-base" />
							</button>
							<div className="font-display text-base font-semibold text-foreground">
								{moment().month(month).format("MMMM")}
							</div>
							<button
								type="button"
								onClick={() => setMonth((prev) => (prev + 1) % 12)}
								className="rounded p-1 text-foreground hover:bg-surface-elevated"
							>
								<i className="fa-solid fa-chevron-right text-base" />
							</button>
						</div>
					</div>

					{isLoading ? (
						<TableSkeleton rows={4} columns={4} />
					) : (
						<div className="w-full overflow-auto rounded-lg border border-border">
							<table className="w-full border-collapse">
								<thead className="sticky top-0 whitespace-nowrap bg-surface-elevated">
									<tr>
										<th className="px-3 py-2.5 text-left text-xs font-semibold uppercase text-foreground">
											Module
										</th>
										<th className="px-3 py-2.5 text-left text-xs font-semibold uppercase text-foreground">
											Type
										</th>
										<th className="px-3 py-2.5 text-left text-xs font-semibold uppercase text-foreground">
											Level
										</th>
										<th className="px-3 py-2.5 text-left text-xs font-semibold uppercase text-foreground">
											Capacity
										</th>
									</tr>
								</thead>
								<tbody className="divide-y divide-border">
									{(teacher?.groups ?? []).map((group, idx) => (
										<tr
											onClick={() =>
												setSelectedGroup((prev) => (prev?.id === group.id ? null : { ...group }))
											}
											key={group.id ?? idx}
											className={`cursor-pointer transition-colors ${
												selected_group?.id === group.id
													? "bg-primary/10"
													: "bg-surface hover:bg-surface-elevated"
											}`}
										>
											<td className="whitespace-nowrap px-3 py-2.5 text-left align-middle font-bold text-foreground">
												{group.module}
											</td>
											<td className="whitespace-nowrap px-3 py-2.5 text-left align-middle text-sm text-foreground">
												{group.type?.name ?? group.type}
											</td>
											<td className="whitespace-nowrap px-3 py-2.5 text-left align-middle text-sm text-muted">
												{group.level?.year} {group.level?.education} {group.level?.specialty}
											</td>
											<td className="whitespace-nowrap px-3 py-2.5 text-left align-middle text-sm text-foreground">
												{group.students?.length ?? 0} / {group.capacity}
											</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
					)}
				</div>

				<div className="flex flex-col gap-3">
					<h6 className="font-semibold text-foreground">Students</h6>
					{selected_group?.id ? (
						<div className="w-full overflow-auto rounded-lg border border-border">
							<table className="w-full border-collapse">
								<thead className="sticky top-0 whitespace-nowrap bg-surface-elevated">
									<tr>
										<th className="px-3 py-2.5 text-left text-xs font-semibold uppercase text-foreground">
											Name
										</th>
										<th className="px-3 py-2.5 text-left text-xs font-semibold uppercase text-foreground">
											Phone Number
										</th>
										{(selected_group.presences ?? []).map((p, index) => (
											<th
												key={p.id ?? index}
												className="px-3 py-2.5 text-left text-xs font-semibold uppercase text-foreground"
											>
												{moment().month((p.month ?? 1) - 1).format("MMMM")} / {p.session_number}
											</th>
										))}
									</tr>
								</thead>
								<tbody className="divide-y divide-border">
									{(selected_group.students ?? []).map((student, idx) => (
										<tr
											onClick={() => navigate(`/users/${student.user_id}`)}
											key={student.id ?? idx}
											className="cursor-pointer bg-surface hover:bg-surface-elevated"
										>
											<td className="whitespace-nowrap px-3 py-2.5 text-left align-middle font-bold text-foreground">
												{student.user?.firstname}
											</td>
											<td className="whitespace-nowrap px-3 py-2.5 text-left align-middle text-sm text-muted">
												{formatPhones(student.user?.phone_numbers)}
											</td>
											{(selected_group.presences ?? []).map((session, i) => {
												const presenceStatus =
													session.students?.find((s) => s.user_id === student.user_id)?.pivot?.status ||
													"";
												return (
													<td
														key={session.id ?? i}
														className="whitespace-nowrap px-3 py-2.5 text-left align-middle text-sm text-foreground"
													>
														{presenceStatus}
													</td>
												);
											})}
										</tr>
									))}
								</tbody>
							</table>
						</div>
					) : (
						<p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted">
							Select a group to view its students.
						</p>
					)}
				</div>
			</div>
		</SafeBoundary>
	);
}
