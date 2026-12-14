import { useState } from "react";
import moment from "moment";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { Checkouts } from "./Checkouts";

export function Student({ student, getUser }) {
	const [groupId, setGroupId] = useState("");

	if (!student) return null;

	const groupColumns = [
		{
			key: "name",
			header: "Group name",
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
			header: "Debt",
			mono: true,
			render: (group) => group.pivot?.debt ?? 0,
		},
		{
			key: "presences",
			header: "Presence (Month / Session)",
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
								className="flex flex-col items-center border-e border-border px-3 py-2 text-xs"
							>
								<span className="font-semibold text-foreground">
									{moment().month((item.month ?? 1) - 1).format("MMMM")} /{" "}
									{item.session_number}
								</span>
								<span className="capitalize text-muted">{item.pivot?.status}</span>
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
				<div className="flex w-full flex-col justify-between gap-1.5 rounded-xl border border-border bg-surface p-4 shadow-sm">
					<h4 className="text-xs font-medium text-muted">Supervisor</h4>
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
				title="Groups"
				headerActions={
					groupId ? (
						<ActionButton
							type="button"
							variant="secondary"
							size="xs"
							onClick={() => setGroupId("")}
						>
							Show all checkouts
						</ActionButton>
					) : null
				}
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
				emptyMessage="No enrolled groups."
			/>

			<div className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 shadow-sm">
				<h4 className="font-display text-sm font-semibold text-foreground">Checkouts</h4>
				<SafeBoundary>
					<Checkouts student={student} groupId={groupId} getUser={getUser} />
				</SafeBoundary>
			</div>
		</div>
	);
}
