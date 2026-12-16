import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { GraduationCap, Search, X } from "lucide-react";
import { ActionTooltip } from "@/Components/UI/ActionTooltip";
import { formatCurrency, translateRole } from "@/utils/i18nDynamic.js";

function formatModules(raw) {
  if (!raw) return "";
  if (Array.isArray(raw)) return raw.filter(Boolean).join(", ");
  return String(raw)
    .split(/[|,]/)
    .map((item) => item.trim())
    .filter(Boolean)
    .join(", ");
}

export function DeskTeachersListCard({
  teachers = [],
  selectedTeacherId,
  onSelectTeacher,
}) {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");

  const filteredTeachers = useMemo(() => {
    const list = Array.isArray(teachers) ? teachers : [];
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter((teacher) => {
      const name = String(teacher?.name || "").toLowerCase();
      const modules = formatModules(teacher?.modules).toLowerCase();
      const phone = String(teacher?.phone || "").toLowerCase();
      return name.includes(q) || modules.includes(q) || phone.includes(q);
    });
  }, [teachers, search]);

  return (
    <section
      data-label="desk-teachers-card"
      className="min-h-0 flex flex-1 flex-col overflow-hidden rounded-[20px] border border-md-outline-variant bg-md-surface-lowest"
    >
      {/* Compact Header with Tiny Search Input */}
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-md-outline-variant bg-md-surface-low/65 px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-md-tertiary-container text-md-on-tertiary-container">
            <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <h2 className="font-display truncate text-xs font-semibold text-foreground">
            {t("teachers")}
          </h2>
          <span
            data-label="desk-teachers-count"
            className="font-mono-num inline-flex h-5 shrink-0 items-center justify-center rounded-full border border-md-outline-variant bg-md-surface-container px-2 text-[11px] font-medium text-muted"
          >
            {filteredTeachers.length}
          </span>
        </div>

        <div className="flex h-7 w-full sm:w-[136px] min-w-0 shrink-0 items-center gap-1.5 rounded-full border border-md-outline-variant bg-md-surface-lowest px-2.5 text-xs text-foreground focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15">
          <Search className="h-3 w-3 shrink-0 text-muted" aria-hidden="true" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("deskSearchTeachersPlaceholder")}
            aria-label={t("deskSearchTeachersPlaceholder")}
            data-label="desk-teachers-search"
            className="w-full min-w-0 bg-transparent text-xs text-foreground placeholder:text-placeholder focus:outline-none"
          />
          {search ? (
            <ActionTooltip label={t("clearSearchAria", { defaultValue: "Clear search" })}>
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label={t("clearSearchAria", { defaultValue: "Clear search" })}
                data-label="desk-teachers-search-clear"
                className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-muted hover:bg-md-surface-high hover:text-foreground"
              >
                <X className="h-2.5 w-2.5" aria-hidden="true" />
              </button>
            </ActionTooltip>
          ) : null}
        </div>
      </div>

      {/* Scrollable Table */}
      <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
        {filteredTeachers.length === 0 ? (
          <div className="flex h-full min-h-[84px] flex-col items-center justify-center px-3 py-6 text-center">
            <p className="text-xs font-medium text-foreground">
              {t("deskNoTeachersFound")}
            </p>
            <p className="mt-0.5 text-[11px] text-muted">
              {t("deskNoTeachersHint")}
            </p>
          </div>
        ) : (
          <table
            data-label="desk-teachers-table"
            className="w-full table-fixed border-collapse text-start text-xs"
          >
            <colgroup>
              <col className="w-[46%]" />
              <col className="w-[26%]" />
              <col className="w-[28%]" />
            </colgroup>
            <thead className="sticky top-0 z-10 border-b border-md-outline-variant bg-md-surface-container/95 text-[11px] font-medium text-muted backdrop-blur-xs">
              <tr>
                <th scope="col" className="truncate px-3 py-1.5 text-start font-medium">
                  {t("deskColTeacher")}
                </th>
                <th scope="col" className="truncate px-1.5 py-1.5 text-center font-medium">
                  {t("deskColLoad")}
                </th>
                <th scope="col" className="truncate px-2.5 py-1.5 text-end font-medium">
                  {t("deskColNextPayout")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-md-outline-variant/60">
              {filteredTeachers.map((teacher) => {
                const isSelected =
                  selectedTeacherId !== null &&
                  selectedTeacherId !== undefined &&
                  String(teacher.id) === String(selectedTeacherId);
                const teacherName = teacher.name || translateRole("teacher");
                const modulesText = formatModules(teacher.modules);
                const groupsCount = Number(teacher.groups_count ?? 0);
                const sessionsConducted = Number(teacher.sessions_conducted ?? 0);
                const plannedPayout = Number(teacher.planned_next_payout ?? 0);
                const hasPayout = plannedPayout > 0;

                return (
                  <tr
                    key={teacher.id}
                    tabIndex={0}
                    aria-selected={isSelected}
                    data-label="desk-teacher-row"
                    onClick={() => onSelectTeacher?.(teacher.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelectTeacher?.(teacher.id);
                      }
                    }}
                    className={`cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-primary ${
                      isSelected
                        ? "bg-md-primary-container/60 hover:bg-md-primary-container/75"
                        : "bg-md-surface-lowest hover:bg-md-surface-low"
                    }`}
                  >
                    <td className="px-3 py-2 align-middle">
                      <div className="min-w-0">
                        <div className="truncate text-xs font-medium text-foreground">
                          {teacherName}
                        </div>
                        {modulesText ? (
                          <div className="truncate text-[11px] text-muted">
                            {modulesText}
                          </div>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-1.5 py-2 text-center align-middle">
                      <span className="font-mono-num inline-block max-w-full truncate text-[11px] text-muted">
                        {t("deskTeacherLoad", {
                          groups: groupsCount,
                          sessions: sessionsConducted,
                        })}
                      </span>
                    </td>
                    <td className="px-2.5 py-2 text-end align-middle">
                      {hasPayout ? (
                        <span
                          title={formatCurrency(plannedPayout)}
                          className="font-mono-num inline-flex max-w-full items-center justify-end truncate rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 text-[11px] font-medium text-amber-700 dark:text-amber-400"
                        >
                          {formatCurrency(plannedPayout)}
                        </span>
                      ) : (
                        <span className="font-mono-num inline-block max-w-full truncate text-[11px] text-muted">
                          {formatCurrency(0)}
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );
}

export default DeskTeachersListCard;
