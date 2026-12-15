import { useState } from "react";
import { useNavigate } from "react-router-dom";
import moment from "moment";
import { useTranslation } from "react-i18next";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { IconButton, StatusBadge } from "@/Components/UI/Primitives";
import { useTeacherDetail } from "@/hooks/useUsers.js";
import { translateMonth, translateStatus } from "@/utils/i18nDynamic.js";

function formatPhones(raw) {
	if (Array.isArray(raw)) {
		return raw
			.map((p) => (typeof p === "string" ? p : p?.value))
			.filter(Boolean)
			.join(", ");
	}
	return raw || "";
}

function getPresenceTone(status) {
	if (status === "present") return "success";
	if (status === "absent") return "danger";
	return "neutral";
}

export function Teacher({ user }) {
	const [selected_group, setSelectedGroup] = useState(null);
	const [month, setMonth] = useState(moment().month());
	const { t } = useTranslation();
	const navigate = useNavigate();

	const { teacher, isLoading, error, reload } = useTeacherDetail(user?.teacher?.id, month);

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
				csvContent += `${checkout?.notes || t("notAvailable")},\n`;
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

	const groupColumns = [
		{
			key: "module",
			header: t("moduleLabel"),
			cellClassName: "font-semibold",
		},
		{
			key: "type",
			header: t("typeLabel"),
			render: (group) => group.type?.name ?? group.type ?? "—",
		},
		{
			key: "level",
			header: t("level"),
			cellClassName: "text-muted",
			render: (group) =>
				[group.level?.year, group.level?.education, group.level?.specialty]
					.filter(Boolean)
					.join(" ") || "—",
		},
		{
			key: "capacity",
			header: t("capacity"),
			mono: true,
			render: (group) => `${group.students?.length ?? 0} / ${group.capacity ?? 0}`,
		},
	];

	const studentColumns = [
		{
			key: "name",
			header: t("colName"),
			cellClassName: "font-semibold",
			render: (student) => student.user?.firstname || "—",
		},
		{
			key: "phone",
			header: t("contactPhoneNumber"),
			cellClassName: "text-muted",
			mono: true,
			render: (student) => formatPhones(student.user?.phone_numbers) || "—",
		},
		...(selected_group?.id
			? (selected_group.presences ?? []).map((session, index) => ({
					key: `presence-${session.id ?? index}`,
					header: `${translateMonth(session.month ?? 1)} / ${session.session_number}`,
					align: "center",
					render: (student) => {
						const presenceStatus =
							session.students?.find((s) => s.user_id === student.user_id)?.pivot?.status || "";
						return presenceStatus ? (
							<StatusBadge tone={getPresenceTone(presenceStatus)} className="capitalize">
								{translateStatus(presenceStatus)}
							</StatusBadge>
						) : (
							<span className="text-muted">—</span>
						);
					},
				}))
			: []),
	];

	return (
		<SafeBoundary>
			<div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
				<div className="flex w-full justify-end lg:col-span-2">
					<ActionButton
						type="button"
						variant="primary"
						disabled={isLoading || !teacher?.groups?.length}
						onClick={generateCSV}
						className="w-full sm:w-auto"
					>
						<i className="fa-solid fa-file-csv" aria-hidden="true" />
						<span>{t("generateMonthlySalaryCsv")}</span>
					</ActionButton>
				</div>

				<div className="min-w-0">
					<DataTable
						title={t("groupsTitle")}
						headerActions={
							<div className="flex items-center gap-2">
								<IconButton
									tone="neutral"
									size="sm"
									aria-label={t("previousMonth")}
									title={t("previousMonth")}
									onClick={() => setMonth((prev) => (prev - 1 + 12) % 12)}
								>
									<i className="fa-solid fa-chevron-left rtl:rotate-180" aria-hidden="true" />
								</IconButton>
								<span className="font-display min-w-24 text-center text-xs font-semibold text-foreground">
									{translateMonth(month + 1)}
								</span>
								<IconButton
									tone="neutral"
									size="sm"
									aria-label={t("nextMonth")}
									title={t("nextMonth")}
									onClick={() => setMonth((prev) => (prev + 1) % 12)}
								>
									<i className="fa-solid fa-chevron-right rtl:rotate-180" aria-hidden="true" />
								</IconButton>
							</div>
						}
						loading={isLoading}
						skeletonRows={4}
						error={error}
						onRetry={reload}
						retryLabel={t("commonRetry")}
						columns={groupColumns}
						data={teacher?.groups ?? []}
						rowKey={(group, idx) => group.id ?? idx}
						getRowTone={(group) => (selected_group?.id === group.id ? "selected" : "default")}
						onRowClick={(group) =>
							setSelectedGroup((prev) => (prev?.id === group.id ? null : { ...group }))
						}
						emptyMessage={t("noGroupsFound")}
					/>
				</div>

				<div className="min-w-0">
					<DataTable
						title={t("navStudents")}
						columns={studentColumns}
						data={selected_group?.id ? selected_group.students ?? [] : []}
						rowKey={(student, idx) => student.id ?? idx}
						onRowClick={
							selected_group?.id ? (student) => navigate(`/users/${student.user_id}`) : undefined
						}
						emptyMessage={
							selected_group?.id
								? t("noStudentsFound")
								: t("selectGroupToViewStudents")
						}
					/>
				</div>
			</div>
		</SafeBoundary>
	);
}
