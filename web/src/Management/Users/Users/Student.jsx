import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { translateMonth, translateStatus } from "@/utils/i18nDynamic.js";
import { Checkouts } from "./Checkouts";

export function Student({ student, getUser }) {
	const { t } = useTranslation();
	const [groupId, setGroupId] = useState("");

	if (!student) return null;

	const groupColumns = [
		{
			key: "name",
			header: t("groupName"),
			cellClassName: "font-semibold",
			render: (group) =>
				[
					group.module,
					typeof group.type === "object" ? group.type?.name : group.type,
					group.teacher?.user?.firstname,
				]
					.filter(Boolean)
					.join(" ") || "—",
		},
		{
			key: "debt",
			header: t("debt"),
			mono: true,
			render: (group) => group.pivot?.debt ?? 0,
		},
		{
			key: "presences",
			header: t("presenceMonthSession"),
			nowrap: false,
			headerClassName: "w-full",
			cellClassName: "!p-0 w-full",
			render: (group) => {
				const presences = group.presences ?? [];
				if (presences.length === 0) {
					return <span className="inline-block px-4 py-3 text-muted">—</span>;
				}
				return (
					<div className="flex flex-wrap items-stretch">
						{presences.map((item, pIdx) => (
							<div
								key={item.id ?? pIdx}
								className="flex flex-col items-center border-e border-md-outline-variant px-3 py-2 text-xs"
							>
								<span className="font-semibold text-foreground">
									{translateMonth(item.month ?? 1)} /{" "}
									{item.session_number}
								</span>
								<span className="capitalize text-muted">
									{item.pivot?.status ? translateStatus(item.pivot.status) : "—"}
								</span>
							</div>
						))}
					</div>
				);
			},
		},
	];

	return (
		<div className="space-y-4">
			{student.supervisor ? (
				<div className="flex w-full flex-col justify-between gap-1.5 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5">
					<h4 className="text-xs font-medium text-muted">{t("supervisor")}</h4>
					<p className="font-display text-base font-semibold text-foreground">
						{[student.supervisor?.user?.firstname, student.supervisor?.user?.lastname]
							.filter(Boolean)
							.join(" ") || "—"}
					</p>
					{student.supervisor?.user?.email ? (
						<p className="text-sm text-muted">{student.supervisor.user.email}</p>
					) : null}
				</div>
			) : null}

			<DataTable
				title={t("groupsTitle")}
				headerActions={
					groupId ? (
						<ActionButton
							type="button"
							variant="secondary"
							size="xs"
							onClick={() => setGroupId("")}
						>
							{t("showAllCheckouts")}
						</ActionButton>
					) : null
				}
				retryLabel={t("commonRetry")}
				columns={groupColumns}
				data={student.groups ?? []}
				rowKey={(group, idx) => group.id ?? idx}
				getRowTone={(group) =>
					group.id === groupId
						? "selected"
						: group.pivot?.status === "active"
							? "default"
							: "group"
				}
				onRowClick={(group) =>
					setGroupId((prev) => (prev === group.id ? "" : group.id))
				}
				emptyMessage={t("noEnrolledGroups")}
			/>

			<SafeBoundary>
				<Checkouts title={t("checkoutsTitle")} student={student} groupId={groupId} getUser={getUser} />
			</SafeBoundary>
		</div>
	);
}
