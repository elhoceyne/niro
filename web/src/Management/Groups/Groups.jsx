import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { useAtomValue } from "jotai";
import { SafeBoundary } from "@/Components/Resilience";
import { StatusBadge } from "@/Components/UI/Primitives";
import { groupsAtom } from "@/hooks/useGroups.js";
import { formatCurrency } from "@/utils/i18nDynamic.js";
import { MyGroups as StudentGroups } from "@/Management/Users/Students/MyGroups";
import { MyGroups as TeacherGroups } from "@/Management/Users/Teachers/MyGroups";
import { CardGroups } from "./CardGroups";

export function Groups() {
	const { t } = useTranslation();
	const role = localStorage.getItem("role");
	const teachersWithGroups = useAtomValue(groupsAtom);

	const { flatGroups, fixedCount, percentageCount } = useMemo(() => {
		const list = [];
		let fixed = 0;
		let pct = 0;
		for (const teacher of teachersWithGroups ?? []) {
			for (const grp of teacher?.groups ?? []) {
				list.push(grp);
				if (grp?.teacher_cut_type === "fixed") fixed += 1;
				else pct += 1;
			}
		}
		return { flatGroups: list, fixedCount: fixed, percentageCount: pct };
	}, [teachersWithGroups]);

	const formatGroupCutBadge = (grp) => {
		if (grp?.teacher_cut_type === "fixed") {
			const scopeLabel =
				grp?.teacher_fixed_scope === "per_session"
					? t("groupFixedScopePerSession", { defaultValue: "Per Session" })
					: t("groupFixedScopePerMonth", { defaultValue: "Per Month" });
			return t("groupCutBadgeFixed", {
				defaultValue: "Fixed {{amount}} ({{scope}})",
				amount: formatCurrency(grp?.teacher_fixed_cut ?? 0, "DZD"),
				scope: scopeLabel,
			});
		}
		return t("groupCutBadgePercentage", {
			defaultValue: "{{percentage}}% teacher cut",
			percentage: grp?.percentage ?? 0,
		});
	};

	return (
		<SafeBoundary title={t("groupsLoadError")}>
			{role === "student" ? (
				<StudentGroups />
			) : role === "teacher" ? (
				<TeacherGroups />
			) : (
				<div className="flex w-full flex-col gap-4">
					{flatGroups.length > 0 ? (
						<div
							data-label="groups-cut-overview"
							className="flex flex-col gap-3 rounded-[24px] border border-md-outline-variant bg-md-surface-low p-4"
						>
							<div className="flex flex-wrap items-center justify-between gap-2">
								<span className="font-display text-xs font-semibold text-foreground">
									{t("groupCutOverviewTitle", { defaultValue: "Teacher Cut Models" })}
								</span>
								<div className="flex flex-wrap items-center gap-2">
									<StatusBadge tone="neutral">
										{t("groupCutSummaryPercentageCount", {
											defaultValue: "{{count}} percentage",
											count: percentageCount,
										})}
									</StatusBadge>
									<StatusBadge tone="primary">
										{t("groupCutSummaryFixedCount", {
											defaultValue: "{{count}} fixed",
											count: fixedCount,
										})}
									</StatusBadge>
								</div>
							</div>
							<div className="flex flex-wrap items-center gap-2">
								{flatGroups.map((grp) => (
									<StatusBadge
										key={grp.id}
										tone={grp.teacher_cut_type === "fixed" ? "primary" : "neutral"}
									>
										<span>{[grp.module, grp.name].filter(Boolean).join(" ")}</span>
										<span className="opacity-70">—</span>
										<span className="font-mono-num">{formatGroupCutBadge(grp)}</span>
									</StatusBadge>
								))}
							</div>
						</div>
					) : null}
					<CardGroups data-title={t("allGroups")} />
				</div>
			)}
		</SafeBoundary>
	);
}
