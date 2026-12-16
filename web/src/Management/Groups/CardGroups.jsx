import { useCallback, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { useAtom } from "jotai";
import { GroupForm } from "./GroupForm";
import { InfoGroup } from "./InfoGroup";
import { SelectOption } from "@/Components/Dropdowns/SelectOption";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import { IconButton, StatusBadge } from "@/Components/UI/Primitives";
import {
  groupsAtom,
  groupsTotalPagesAtom,
  useGroups,
  useFetchGroup,
  useDeleteGroup,
} from "@/hooks/useGroups.js";
import { useSchoolOptions } from "@/hooks/useSchoolOptions.js";
import { formatCurrency, translateApiMessage } from "@/utils/i18nDynamic.js";

const EDUCATION_KEYS = {
  preschool: "levelEduPreschool",
  "primary school": "levelEduPrimary",
  "middle school": "levelEduMiddle",
  "high school": "levelEduHigh",
  "higher education": "levelEduHigher",
};

const SPECIALTY_KEYS = {
  ccst: "levelSpecCcst",
  es: "levelSpecEs",
  ts: "levelSpecTs",
  mathematics: "levelSpecMath",
  ccl: "levelSpecCcl",
  literature: "levelSpecLit",
  languages: "levelSpecLang",
  philosophy: "levelSpecPhil",
};

const GROUP_TYPE_KEYS = {
  normal: "groupTypeNormal",
  special: "groupTypeSpecial",
  individual: "groupTypeIndividual",
  revision: "groupTypeRevision",
};

function formatPhones(phones) {
  if (Array.isArray(phones)) {
    return phones
      .map((p) => (typeof p === "string" ? p : p?.value))
      .filter(Boolean)
      .join(", ");
  }
  return typeof phones === "string" ? phones : "";
}

export function CardGroups({ minimal }) {
  const { t } = useTranslation();
  const navigate = useNavigate();

  const [form, setForm] = useState(false);
  const [group, setGroup] = useState({});
  const [infoCard, setInfoCard] = useState(false);
  const [method, setMethod] = useState("add");
  const [currentPage, setCurrentPage] = useState(1);
  const perPage = "3";
  const [level, setLevel] = useState({});
  const [teacherId, setTeacherId] = useState("");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("created_at");
  const [sortDirection, setSortDirection] = useState("desc");
  const [editingId, setEditingId] = useState(null);

  const [groups] = useAtom(groupsAtom);
  const [totalPages] = useAtom(groupsTotalPagesAtom);
  const { load: loadGroup } = useFetchGroup();
  const { optimisticGroups, deleteGroup, deletingId } = useDeleteGroup();

  const { levels: rawLevels, teachers: rawTeachers } = useSchoolOptions(
    ["levels", "teachers"],
    { enabled: !minimal },
  );

  const formatLevelText = useCallback(
    (lvl, yearFirst = false) => {
      if (!lvl) return "";
      const eduKey = lvl.education
        ? EDUCATION_KEYS[String(lvl.education).trim().toLowerCase()]
        : null;
      const specKey = lvl.specialty
        ? SPECIALTY_KEYS[String(lvl.specialty).trim().toLowerCase()]
        : null;
      const edu = eduKey ? t(eduKey) : lvl.education;
      const year = lvl.year ? t("levelYearNum", { number: lvl.year }) : null;
      const spec = specKey ? t(specKey) : lvl.specialty;
      const parts = yearFirst ? [year, edu, spec] : [edu, year, spec];
      return parts.filter(Boolean).join(" ");
    },
    [t],
  );

  const levels = useMemo(
    () =>
      (rawLevels ?? []).map((item) => ({
        ...item,
        label: formatLevelText(item, false),
      })),
    [rawLevels, formatLevelText],
  );

  const teachers = useMemo(
    () =>
      (rawTeachers ?? []).map((item) => ({
        ...item,
        label:
          [item.user?.firstname, item.user?.lastname].filter(Boolean).join(" ") ||
          item.user?.firstname ||
          "",
      })),
    [rawTeachers],
  );

  const { isLoading, error, reload } = useGroups({
    page: currentPage,
    sortBy,
    sortDirection,
    perPage,
    search,
    level_id: level?.id || undefined,
    teacher_id: teacherId || undefined,
  });

  const getGroups = () => reload();

  const openEditForm = async (id) => {
    if (editingId !== null || deletingId !== null) return;
    setEditingId(id);
    try {
      const data = await loadGroup(id);
      if (data) {
        setMethod("edit");
        setGroup(data);
        setForm(true);
      }
    } catch {
      // useFetchGroup handles error toast
    } finally {
      setEditingId(null);
    }
  };

  const hide = () => {
    setForm(false);
    setInfoCard(false);
  };

  const displayGroups = deletingId != null ? optimisticGroups : groups;

  const toggleSort = (field) => {
    setSortBy(field);
    setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
  };

  const groupedRows = useMemo(
    () =>
      displayGroups
        .filter((teacher) => teacher.groups?.length > 0)
        .map((teacher, i) => {
          const teacherName = teacher.user?.firstname ?? "";
          const teacherPhones = formatPhones(teacher.user?.phone_numbers);
          return {
            key: teacher.id ?? teacher.user_id ?? i,
            header: [teacherName, teacherPhones].filter(Boolean).join(" / "),
            onHeaderClick: () => navigate("/users/" + teacher.user_id),
            rows: teacher.groups,
          };
        }),
    [displayGroups, navigate],
  );

  const columns = [
    {
      key: "module",
      header: t("groupSingle"),
      sortable: true,
      sortKey: "module",
      cellClassName: "font-semibold",
      render: (grp) => [grp.module, grp.name].filter(Boolean).join(" "),
    },
    {
      key: "capacity",
      header: t("groupCapacity"),
      sortable: true,
      sortKey: "capacity",
      hidden: Boolean(minimal),
      mono: true,
      cellClassName: "font-semibold",
      render: (grp) => `${grp.students_count ?? 0} / ${grp.capacity ?? 0}`,
    },
    {
      key: "type",
      header: t("groupType"),
      sortable: true,
      sortKey: "type",
      hidden: Boolean(minimal),
      cellClassName: "capitalize",
      render: (grp) => {
        const typeKey = grp.type
          ? GROUP_TYPE_KEYS[String(grp.type).trim().toLowerCase()]
          : null;
        return typeKey ? t(typeKey) : grp.type || "—";
      },
    },
    {
      key: "level",
      header: t("level"),
      render: (grp) => formatLevelText(grp.level, true) || "—",
    },
    {
      key: "price_per_month",
      header: t("groupPrice"),
      mono: true,
      render: (grp) => {
        const interval = grp.billing_interval || "monthly";
        const count = Number(grp.billing_interval_count || 1);
        const intervalLabel =
          interval === "custom_weeks"
            ? `${count}w`
            : interval === "custom_months"
              ? `${count}m`
              : t(`interval${interval.charAt(0).toUpperCase()}${interval.slice(1)}`, {
                  defaultValue: interval,
                });
        return (
          <div className="flex flex-wrap items-center gap-1.5">
            <span>
              {grp.price_per_month != null ? formatCurrency(grp.price_per_month, "DZD") : "—"}
            </span>
            <StatusBadge tone="neutral" data-label={`group-interval-badge-${grp.id}`}>
              {intervalLabel}
            </StatusBadge>
          </div>
        );
      },
    },
    {
      key: "teacher_cut",
      header: t("groupCutCol", { defaultValue: "Teacher Cut" }),
      hidden: Boolean(minimal),
      mono: true,
      render: (grp) => {
        const isFixed = grp.teacher_cut_type === "fixed";
        if (isFixed) {
          const scopeLabel = grp.teacher_fixed_scope === "per_session" ? "/sess" : "/mo";
          return (
            <StatusBadge tone="warning" data-label={`group-cut-badge-${grp.id}`}>
              {formatCurrency(grp.teacher_fixed_cut ?? 0, "DZD")} {scopeLabel}
            </StatusBadge>
          );
        }
        return (
          <StatusBadge tone="info" data-label={`group-cut-badge-${grp.id}`}>
            {grp.percentage ?? 0}%
          </StatusBadge>
        );
      },
    },
    {
      key: "actions",
      header: t("commonActions"),
      type: "actions",
      align: "end",
      skeletonActions: 3,
      render: (grp) => {
        const isEditingRow = editingId === grp.id;
        const isDeletingRow = deletingId === grp.id;
        const rowBusy = editingId !== null || deletingId !== null;
        return (
          <>
            <IconButton
              tone="neutral"
              size="md"
              data-label={`info-group-${grp.id}`}
              disabled={rowBusy}
              onClick={(e) => {
                e.stopPropagation();
                setGroup(grp);
                setInfoCard(true);
              }}
              aria-label={t("groupInfo")}
            >
              <i className="fa-solid fa-info" aria-hidden="true" />
            </IconButton>
            <IconButton
              tone="warning"
              size="md"
              data-label={`edit-group-${grp.id}`}
              loading={isEditingRow}
              disabled={rowBusy}
              onClick={(e) => {
                e.stopPropagation();
                openEditForm(grp.id);
              }}
              aria-label={t("groupEdit")}
            >
              <i className="fa-solid fa-pen-to-square" aria-hidden="true" />
            </IconButton>
            <IconButton
              tone="danger"
              size="md"
              data-label={`delete-group-${grp.id}`}
              loading={isDeletingRow}
              disabled={rowBusy}
              onClick={(e) => {
                e.stopPropagation();
                deleteGroup(grp.id);
              }}
              aria-label={t("groupDelete")}
            >
              <i className="fa-solid fa-trash" aria-hidden="true" />
            </IconButton>
          </>
        );
      },
    },
  ];

  return (
    <SafeBoundary title={t("groupsRenderError")} onReset={reload}>
      <Dialog
        open={form}
        onClose={hide}
        dataLabel="group-form-dialog"
        title={t("groupFormTitle")}
        closeLabel={t("close")}
        size="md"
      >
        <GroupForm
          action={method}
          hide={hide}
          data={group}
          getGroups={getGroups}
          levels={!minimal ? levels : undefined}
          teachers={!minimal ? teachers : undefined}
        />
      </Dialog>

      <Dialog
        open={infoCard}
        onClose={hide}
        dataLabel="group-info-dialog"
        title={t("groupInfoTitle")}
        closeLabel={t("close")}
        size="xl"
        fixedHeight
      >
        <InfoGroup id={group.id} hide={hide} />
      </Dialog>

      <DataTable
        dataLabel="groups-table"
        title={
          minimal ? (
            <h6 className="font-display text-base font-semibold text-foreground">
              {t("groupsTitle")}
            </h6>
          ) : (
            <h4 className="font-display text-lg font-semibold text-foreground">
              {t("groupsTitle")}
            </h4>
          )
        }
        headerActions={
          !minimal ? (
            <ActionButton
              variant="primary"
              size="sm"
              data-label="add-group-btn"
              onClick={() => {
                setMethod("add");
                setGroup({});
                setForm(true);
              }}
            >
              <i className="fa-solid fa-plus" aria-hidden="true" />
              <span>{t("groupAdd")}</span>
            </ActionButton>
          ) : null
        }
        toolbar={
          !minimal ? (
            <>
              <div className="flex min-w-[170px] flex-col gap-1">
                <label className="text-xs font-medium text-muted">
                  {t("groupLevelFilter")}
                </label>
                <SelectOption
                  dataLabel="groups-level-filter"
                  placeholder={t("selectPlaceholder")}
                  value={level}
                  onChange={(option) => {
                    setLevel(option);
                    setCurrentPage(1);
                  }}
                  data={levels}
                />
              </div>
              <div className="flex min-w-[170px] flex-col gap-1">
                <label className="text-xs font-medium text-muted">
                  {t("groupTeacherFilter")}
                </label>
                <SelectOption
                  dataLabel="groups-teacher-filter"
                  placeholder={t("selectPlaceholder")}
                  value={teacherId}
                  onChange={(option) => {
                    setTeacherId(option.id ?? "");
                    setCurrentPage(1);
                  }}
                  data={teachers}
                />
              </div>
            </>
          ) : null
        }
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          setCurrentPage(1);
        }}
        searchPlaceholder={t("searchGroupsPlaceholder")}
        searchId={minimal ? "groups-search-minimal" : "groups-search"}
        error={translateApiMessage(error)}
        onRetry={reload}
        retryLabel={t("commonRetry")}
        loading={isLoading}
        skeletonRows={5}
        columns={columns}
        groups={groupedRows}
        rowKey={(grp, idx) => grp.id ?? idx}
        sortBy={sortBy}
        sortDirection={sortDirection}
        onSort={toggleSort}
        emptyMessage={t("groupsEmpty")}
        pagination={{
          currentPage,
          totalPages: totalPages || 1,
          onPageChange: setCurrentPage,
          disabled: isLoading,
        }}
      />
    </SafeBoundary>
  );
}
