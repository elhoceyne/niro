import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAtom } from "jotai";
import { GroupForm } from "./GroupForm";
import { InfoGroup } from "./InfoGroup";
import { SelectOption } from "@/Components/Dropdowns/SelectOption";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import { IconButton } from "@/Components/UI/Primitives";
import {
  groupsAtom,
  groupsTotalPagesAtom,
  useGroups,
  useFetchGroup,
  useDeleteGroup,
} from "@/hooks/useGroups.js";
import { useSchoolOptions } from "@/hooks/useSchoolOptions.js";

export function CardGroups({ minimal }) {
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

  const levels = useMemo(
    () =>
      (rawLevels ?? []).map((item) => ({
        ...item,
        label: [item.education, item.year, item.specialty].filter(Boolean).join(" "),
      })),
    [rawLevels],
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
        .map((teacher, i) => ({
          key: teacher.id ?? teacher.user_id ?? i,
          header: `${teacher.user?.firstname ?? ""} / ${teacher.user?.phone_numbers ?? ""}`.trim(),
          onHeaderClick: () => navigate("/users/" + teacher.user_id),
          rows: teacher.groups,
        })),
    [displayGroups, navigate],
  );

  const columns = [
    {
      key: "module",
      header: "Group",
      sortable: true,
      sortKey: "module",
      cellClassName: "font-semibold",
      render: (grp) => [grp.module, grp.name].filter(Boolean).join(" "),
    },
    {
      key: "capacity",
      header: "Capacity",
      sortable: true,
      sortKey: "capacity",
      hidden: Boolean(minimal),
      mono: true,
      cellClassName: "font-semibold",
      render: (grp) => `${grp.students_count ?? 0} / ${grp.capacity ?? 0}`,
    },
    {
      key: "type",
      header: "Type",
      sortable: true,
      sortKey: "type",
      hidden: Boolean(minimal),
      cellClassName: "capitalize",
      accessor: "type",
    },
    {
      key: "level",
      header: "Level",
      render: (grp) =>
        [grp.level?.year, grp.level?.education, grp.level?.specialty]
          .filter(Boolean)
          .join(" ") || "—",
    },
    {
      key: "price_per_month",
      header: "Price",
      mono: true,
      accessor: "price_per_month",
    },
    {
      key: "actions",
      header: "Actions",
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
              disabled={rowBusy}
              onClick={(e) => {
                e.stopPropagation();
                setGroup(grp);
                setInfoCard(true);
              }}
              aria-label="Group info"
              title="Group info"
            >
              <i className="fa-solid fa-info" aria-hidden="true" />
            </IconButton>
            <IconButton
              tone="warning"
              size="md"
              loading={isEditingRow}
              disabled={rowBusy}
              onClick={(e) => {
                e.stopPropagation();
                openEditForm(grp.id);
              }}
              aria-label="Edit group"
              title="Edit group"
            >
              <i className="fa-solid fa-pen-to-square" aria-hidden="true" />
            </IconButton>
            <IconButton
              tone="danger"
              size="md"
              loading={isDeletingRow}
              disabled={rowBusy}
              onClick={(e) => {
                e.stopPropagation();
                deleteGroup(grp.id);
              }}
              aria-label="Delete group"
              title="Delete group"
            >
              <i className="fa-solid fa-trash" aria-hidden="true" />
            </IconButton>
          </>
        );
      },
    },
  ];

  return (
    <SafeBoundary title="Unable to render groups" onReset={reload}>
      <Dialog open={form} onClose={hide} title="Group Form" size="md">
        <GroupForm
          action={method}
          hide={hide}
          data={group}
          getGroups={getGroups}
          levels={!minimal ? levels : undefined}
          teachers={!minimal ? teachers : undefined}
        />
      </Dialog>

      <Dialog open={infoCard} onClose={hide} title="Group Info" size="xl" fixedHeight>
        <InfoGroup id={group.id} hide={hide} />
      </Dialog>

      <DataTable
        title={
          minimal ? (
            <h6 className="font-display text-base font-semibold text-foreground">Groups</h6>
          ) : (
            <h4 className="font-display text-lg font-semibold text-foreground">Groups</h4>
          )
        }
        headerActions={
          !minimal ? (
            <ActionButton
              variant="primary"
              size="sm"
              onClick={() => {
                setMethod("add");
                setGroup({});
                setForm(true);
              }}
            >
              <i className="fa-solid fa-plus" aria-hidden="true" />
              <span>Add Group</span>
            </ActionButton>
          ) : null
        }
        toolbar={
          !minimal ? (
            <>
              <div className="flex min-w-[170px] flex-col gap-1">
                <label className="text-xs font-medium text-muted">Level filter</label>
                <SelectOption
                  value={level}
                  onChange={(option) => {
                    setLevel(option);
                    setCurrentPage(1);
                  }}
                  data={levels}
                />
              </div>
              <div className="flex min-w-[170px] flex-col gap-1">
                <label className="text-xs font-medium text-muted">Teacher filter</label>
                <SelectOption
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
        searchPlaceholder="Search groups..."
        searchId={minimal ? "groups-search-minimal" : "groups-search"}
        error={error}
        onRetry={reload}
        loading={isLoading}
        skeletonRows={5}
        columns={columns}
        groups={groupedRows}
        rowKey={(grp, idx) => grp.id ?? idx}
        sortBy={sortBy}
        sortDirection={sortDirection}
        onSort={toggleSort}
        emptyMessage="No groups found."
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
