import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";
import { Plus, Search, Users, X } from "lucide-react";
import { activeDepartmentIdAtom, activeSchoolIdAtom } from "@/config/tenantAtoms.js";
import { extractApiErrors } from "@/config/axios.js";
import { fetchStudents } from "@/services/students.js";
import { StudentForm } from "@/Management/Users/Students/StudentForm";
import { ActionButton, FormErrorBanner, InlineSpinner } from "@/Components/Resilience";
import { ActionTooltip } from "@/Components/UI/ActionTooltip";
import { Dialog } from "@/Components/UI/Dialog";
import { IconButton } from "@/Components/UI/Primitives";
import { formatCurrency, translateRole, translateStatus } from "@/utils/i18nDynamic.js";

function extractPhone(user) {
  if (!user) return "";
  if (Array.isArray(user.phone_numbers) && user.phone_numbers.length > 0) {
    const first = user.phone_numbers[0];
    return typeof first === "string" ? first : first?.value || "";
  }
  if (typeof user.phone_numbers === "string" && user.phone_numbers.trim()) {
    return user.phone_numbers.trim();
  }
  return user.phone_number ? String(user.phone_number) : "";
}

function formatLevel(level) {
  if (!level) return "";
  return [level.education, level.year, level.specialty].filter(Boolean).join(" ").trim();
}

function resolveStudentDebt(student) {
  if (!student) return 0;
  if (student.debt !== undefined && student.debt !== null) {
    return Math.max(0, Number(student.debt) || 0);
  }
  if (student.total_debt !== undefined && student.total_debt !== null) {
    return Math.max(0, Number(student.total_debt) || 0);
  }
  if (Array.isArray(student.groups)) {
    const groupDebt = student.groups.reduce(
      (sum, g) => sum + Math.max(0, Number(g?.pivot?.debt ?? g?.debt ?? 0) || 0),
      0
    );
    if (groupDebt > 0) return groupDebt;
  }
  if (Array.isArray(student.checkouts)) {
    return student.checkouts.reduce((sum, c) => {
      const due = Math.max(
        0,
        (Number(c?.price ?? 0) || 0) -
          (Number(c?.discount ?? 0) || 0) -
          (Number(c?.paid_price ?? 0) || 0)
      );
      return sum + due;
    }, 0);
  }
  return 0;
}

function resolveGroupsCount(student) {
  if (Array.isArray(student?.groups)) return student.groups.length;
  if (student?.groups_count !== undefined && student?.groups_count !== null) {
    return Number(student.groups_count) || 0;
  }
  return null;
}

export function DeskStudentsListCard({
  schoolId,
  selectedStudentId,
  onSelectStudent,
  onRefreshParent,
}) {
  const { t } = useTranslation();
  const activeSchoolId = useAtomValue(activeSchoolIdAtom);
  const activeDepartmentId = useAtomValue(activeDepartmentIdAtom);
  const effectiveSchoolId = schoolId || activeSchoolId || null;

  const [students, setStudents] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [filterMode, setFilterMode] = useState("all");
  const [addDialogOpen, setAddDialogOpen] = useState(false);

  const requestIdRef = useRef(0);
  const selectedIdRef = useRef(selectedStudentId);
  selectedIdRef.current = selectedStudentId;
  const onSelectRef = useRef(onSelectStudent);
  onSelectRef.current = onSelectStudent;

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(search.trim());
    }, 220);
    return () => window.clearTimeout(timer);
  }, [search]);

  const loadStudents = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    if (!effectiveSchoolId) {
      setStudents([]);
      setIsLoading(false);
      return [];
    }
    setIsLoading(true);
    setError("");
    try {
      const res = await fetchStudents({
        perPage: 30,
        school_id: effectiveSchoolId,
        search: debouncedSearch || undefined,
        sortBy: "created_at",
        sortDirection: "desc",
      });
      if (reqId !== requestIdRef.current) return [];
      const rows = Array.isArray(res) ? res : res?.data ?? [];
      setStudents(rows);
      if (!debouncedSearch) {
        if (rows.length === 0) {
          onSelectRef.current?.(null);
        } else if (
          !selectedIdRef.current ||
          !rows.some((s) => String(s.id) === String(selectedIdRef.current))
        ) {
          onSelectRef.current?.(rows[0].id);
        }
      }
      return rows;
    } catch (err) {
      if (reqId !== requestIdRef.current) return [];
      setError(extractApiErrors(err).message);
      return [];
    } finally {
      if (reqId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, [debouncedSearch, effectiveSchoolId]);

  useEffect(() => {
    void effectiveSchoolId;
    void activeDepartmentId;
    loadStudents();
    return () => {
      requestIdRef.current += 1;
    };
  }, [loadStudents, effectiveSchoolId, activeDepartmentId]);

  const filteredStudents = useMemo(() => {
    if (filterMode === "debt") {
      return students.filter((s) => resolveStudentDebt(s) > 0);
    }
    return students;
  }, [students, filterMode]);

  const debtCount = useMemo(
    () => students.filter((s) => resolveStudentDebt(s) > 0).length,
    [students]
  );

  const handleStudentCreated = async (createdUserId) => {
    setAddDialogOpen(false);
    const rows = await loadStudents();
    if (createdUserId) {
      const match = rows.find(
        (s) =>
          String(s.user_id ?? "") === String(createdUserId) ||
          String(s.user?.id ?? "") === String(createdUserId) ||
          String(s.id ?? "") === String(createdUserId)
      );
      onSelectRef.current?.(match?.id ?? createdUserId);
    }
    onRefreshParent?.();
  };

  return (
    <section
      data-label="desk-students-card"
      className="min-h-0 flex flex-1 flex-col overflow-hidden rounded-[20px] border border-md-outline-variant bg-md-surface-lowest"
    >
      <Dialog
        open={addDialogOpen}
        size="md"
        title={t("studentForm")}
        subtitle={t("studentFormAddSub")}
        closeLabel={t("close")}
        dataLabel="desk-quick-add-student-dialog"
        onClose={() => setAddDialogOpen(false)}
      >
        <StudentForm action="add" hide={handleStudentCreated} />
      </Dialog>

      {/* Compact Header */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-md-outline-variant bg-md-surface-low/65 px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-md-primary-container text-md-on-primary-container">
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <h2 className="font-display truncate text-xs font-semibold text-foreground">
            {t("studentsLabel")}
          </h2>
          <span
            data-label="desk-students-count"
            className="font-mono-num inline-flex h-5 shrink-0 items-center justify-center rounded-full border border-md-outline-variant bg-md-surface-container px-2 text-[11px] font-medium text-muted"
          >
            {filteredStudents.length}
          </span>
        </div>

        <IconButton
          tone="primary"
          size="sm"
          aria-label={t("deskQuickAddStudent")}
          dataLabel="desk-students-add"
          onClick={() => setAddDialogOpen(true)}
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
        </IconButton>
      </div>

      {/* Compact Filter Strip */}
      <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-md-outline-variant/80 bg-md-surface-low/35 px-2.5 py-2">
        <div className="flex h-7 min-w-0 flex-1 items-center gap-1.5 rounded-full border border-md-outline-variant bg-md-surface-lowest px-2.5 text-xs text-foreground focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/15">
          <Search className="h-3 w-3 shrink-0 text-muted" aria-hidden="true" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("deskSearchStudentsPlaceholder")}
            aria-label={t("deskSearchStudentsPlaceholder")}
            data-label="desk-students-search"
            className="w-full min-w-0 bg-transparent text-xs text-foreground placeholder:text-placeholder focus:outline-none"
          />
          {search ? (
            <ActionTooltip label={t("clearSearchAria", { defaultValue: "Clear search" })}>
              <button
                type="button"
                onClick={() => setSearch("")}
                aria-label={t("clearSearchAria", { defaultValue: "Clear search" })}
                data-label="desk-students-search-clear"
                className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-muted hover:bg-md-surface-high hover:text-foreground"
              >
                <X className="h-2.5 w-2.5" aria-hidden="true" />
              </button>
            </ActionTooltip>
          ) : null}
        </div>

        <div className="inline-flex shrink-0 items-center gap-1 rounded-full border border-md-outline-variant bg-md-surface-container p-0.5">
          <button
            type="button"
            data-label="desk-students-filter-all"
            onClick={() => setFilterMode("all")}
            className={`rounded-full px-2 py-0.5 text-[11px] font-medium whitespace-nowrap transition-colors ${
              filterMode === "all"
                ? "bg-md-secondary-container text-md-on-secondary-container"
                : "text-muted hover:text-foreground"
            }`}
          >
            {t("all")}
          </button>
          <button
            type="button"
            data-label="desk-students-filter-debt"
            onClick={() => setFilterMode("debt")}
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium whitespace-nowrap transition-colors ${
              filterMode === "debt"
                ? "bg-danger/15 text-danger"
                : "text-muted hover:text-foreground"
            }`}
          >
            <span>{t("deskFilterInDebt")}</span>
            {debtCount > 0 ? (
              <span className="font-mono-num text-[10px] opacity-85">({debtCount})</span>
            ) : null}
          </button>
        </div>
      </div>

      {/* Scrollable Table Body */}
      <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden">
        {error ? (
          <div className="space-y-2 p-3">
            <FormErrorBanner message={error} />
            <ActionButton
              type="button"
              variant="secondary"
              size="xs"
              dataLabel="desk-students-retry"
              onClick={loadStudents}
            >
              {t("commonRetry")}
            </ActionButton>
          </div>
        ) : isLoading && students.length === 0 ? (
          <div className="flex h-full min-h-[96px] items-center justify-center gap-2 px-3 py-6 text-xs text-muted">
            <InlineSpinner className="h-4 w-4 text-primary" />
            <span>{t("loadingStudents")}</span>
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className="flex h-full min-h-[88px] flex-col items-center justify-center px-3 py-6 text-center">
            <p className="text-xs font-medium text-foreground">
              {t("deskNoStudentsFound")}
            </p>
            <p className="mt-0.5 text-[11px] text-muted">
              {filterMode === "debt"
                ? t("deskNoStudentsInDebtHint")
                : t("deskNoStudentsHint")}
            </p>
          </div>
        ) : (
          <table
            data-label="desk-students-table"
            className="w-full table-fixed border-collapse text-start text-xs"
          >
            <colgroup>
              <col className="w-[52%]" />
              <col className="w-[20%]" />
              <col className="w-[28%]" />
            </colgroup>
            <thead className="sticky top-0 z-10 border-b border-md-outline-variant bg-md-surface-container/95 text-[11px] font-medium text-muted backdrop-blur-xs">
              <tr>
                <th scope="col" className="truncate px-3 py-1.5 text-start font-medium">
                  {t("deskColStudent")}
                </th>
                <th scope="col" className="truncate px-1.5 py-1.5 text-center font-medium">
                  {t("groupsLabel")}
                </th>
                <th scope="col" className="truncate px-2.5 py-1.5 text-end font-medium">
                  {t("status")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-md-outline-variant/60">
              {filteredStudents.map((student) => {
                const isSelected =
                  selectedStudentId !== null &&
                  selectedStudentId !== undefined &&
                  String(student.id) === String(selectedStudentId);
                const fullName =
                  [student.user?.firstname, student.user?.lastname]
                    .filter(Boolean)
                    .join(" ")
                    .trim() ||
                  student.name ||
                  translateRole("student");
                const levelLabel = formatLevel(student.level);
                const phone = extractPhone(student.user) || student.phone || "";
                const subMeta = [levelLabel, phone].filter(Boolean).join(" / ");
                const groupsCount = resolveGroupsCount(student);
                const debt = resolveStudentDebt(student);
                const hasDebt = debt > 0;

                return (
                  <tr
                    key={student.id}
                    tabIndex={0}
                    aria-selected={isSelected}
                    data-label="desk-student-row"
                    onClick={() => onSelectStudent?.(student.id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        onSelectStudent?.(student.id);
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
                          {fullName}
                        </div>
                        {subMeta ? (
                          <div className="truncate text-[11px] text-muted">{subMeta}</div>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-1.5 py-2 text-center align-middle">
                      {groupsCount !== null ? (
                        <span className="font-mono-num inline-flex max-w-full items-center justify-center truncate rounded-full border border-md-outline-variant bg-md-surface-container px-2 py-0.5 text-[11px] font-medium text-muted">
                          {t("deskGrpCount", { count: groupsCount })}
                        </span>
                      ) : (
                        <span className="text-[11px] text-muted">—</span>
                      )}
                    </td>
                    <td className="px-2.5 py-2 text-end align-middle">
                      {hasDebt ? (
                        <span
                          title={formatCurrency(debt)}
                          className="font-mono-num inline-flex max-w-full items-center justify-end truncate rounded-full border border-danger/30 bg-danger/10 px-2 py-0.5 text-[11px] font-medium text-danger"
                        >
                          {formatCurrency(debt)}
                        </span>
                      ) : (
                        <span className="inline-flex max-w-full items-center justify-end truncate rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                          {translateStatus("paid")}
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

export default DeskStudentsListCard;
