import { Fragment, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAtom } from "jotai";
import { GroupForm } from "./GroupForm";
import { InfoGroup } from "./InfoGroup";
import { FormModal } from "@/Components/Dropdowns/FormModal";
import { SelectOption } from "@/Components/Dropdowns/SelectOption";
import {
  ActionButton,
  FormErrorBanner,
  InlineSpinner,
  SafeBoundary,
  TableSkeleton,
} from "@/Components/Resilience";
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

  return (
    <SafeBoundary title="Unable to render groups" onReset={reload}>
      {form && (
        <FormModal hide={hide} title="Group Form">
          <GroupForm
            action={method}
            hide={hide}
            data={group}
            getGroups={getGroups}
            levels={!minimal ? levels : undefined}
            teachers={!minimal ? teachers : undefined}
          />
        </FormModal>
      )}
      {infoCard && (
        <FormModal hide={hide} title="Group Info">
          <InfoGroup id={group.id} hide={hide} />
        </FormModal>
      )}

      {minimal ? <h6 className="font-bold text-foreground">Groups</h6> : <h4 className="font-bold text-foreground">Groups</h4>}

      <div className="flex w-full flex-wrap justify-between items-center gap-3">
        {!minimal && (
          <div className="flex flex-row flex-wrap py-2 gap-2 whitespace-nowrap">
            <div className="flex flex-col min-w-[160px]">
              <label className="text-xs font-medium text-muted">Level Filter:</label>
              <SelectOption
                value={level}
                onChange={(option) => {
                  setLevel(option);
                  setCurrentPage(1);
                }}
                data={levels}
              />
            </div>
            <div className="flex flex-col min-w-[160px]">
              <label className="text-xs font-medium text-muted">Teacher Filter:</label>
              <SelectOption
                value={teacherId}
                onChange={(option) => {
                  setTeacherId(option.id ?? "");
                  setCurrentPage(1);
                }}
                data={teachers}
              />
            </div>
          </div>
        )}
        <div className="flex flex-col w-full sm:w-auto">
          <label htmlFor={minimal ? "groups-search-minimal" : "groups-search"} className="text-xs font-medium text-muted">
            Search
          </label>
          <div className="mt-1 flex flex-row flex-nowrap p-2 items-center bg-canvas text-foreground border border-border rounded-lg shadow-sm w-full ease-linear transition-all duration-150">
            <input
              id={minimal ? "groups-search-minimal" : "groups-search"}
              className="w-full bg-transparent text-foreground focus:outline-none"
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
            />
            <i className="fa-solid fa-search text-muted" />
          </div>
        </div>
      </div>

      {error && (
        <div className="my-2 flex flex-col gap-2">
          <FormErrorBanner message={error} />
          <div>
            <ActionButton variant="secondary" onClick={reload}>
              Retry
            </ActionButton>
          </div>
        </div>
      )}

      <div className="my-2">
        {isLoading ? (
          <TableSkeleton rows={5} columns={minimal ? 4 : 6} />
        ) : (
          <div className="wrap-break-word w-full shadow-lg overflow-auto border-0">
            <div className="w-full">
              <table className="w-full border-collapse">
                <thead className="sticky top-0 whitespace-nowrap">
                  <tr>
                    <th className="align-middle uppercase font-semibold text-start bg-surface text-foreground px-3 py-2">
                      <button
                        type="button"
                        aria-label="Sort by group"
                        className="me-1.5 text-muted hover:text-foreground"
                        onClick={() => {
                          setSortBy("module");
                          setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
                        }}
                      >
                        <i className="fa-solid fa-filter" />
                      </button>
                      Group
                    </th>
                    {!minimal && (
                      <th className="align-middle uppercase font-semibold text-start bg-surface text-foreground px-3 py-2">
                        <button
                          type="button"
                          aria-label="Sort by capacity"
                          className="me-1.5 text-muted hover:text-foreground"
                          onClick={() => {
                            setSortBy("capacity");
                            setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
                          }}
                        >
                          <i className="fa-solid fa-filter" />
                        </button>
                        Capacity
                      </th>
                    )}
                    {!minimal && (
                      <th className="align-middle uppercase font-semibold text-start bg-surface text-foreground px-3 py-2">
                        <button
                          type="button"
                          aria-label="Sort by type"
                          className="me-1.5 text-muted hover:text-foreground"
                          onClick={() => {
                            setSortBy("type");
                            setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
                          }}
                        >
                          <i className="fa-solid fa-filter" />
                        </button>
                        Type
                      </th>
                    )}
                    <th className="align-middle uppercase font-semibold text-start bg-surface text-foreground px-3 py-2">
                      Level
                    </th>
                    <th className="align-middle uppercase font-semibold text-start bg-surface text-foreground px-3 py-2">
                      Price
                    </th>
                    {minimal ? (
                      <th className="align-middle uppercase font-semibold text-start bg-surface text-foreground px-3 py-2" />
                    ) : (
                      <th className="uppercase font-semibold flex justify-around transition-all duration-150 bg-primary text-on-primary px-3 py-2">
                        <button
                          type="button"
                          className="w-full ease-linear"
                          onClick={() => {
                            setMethod("add");
                            setGroup({});
                            setForm(true);
                          }}
                        >
                          Add <i className="fa-solid fa-plus" />
                        </button>
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {!displayGroups.some((t) => t.groups?.length > 0) ? (
                    <tr>
                      <td colSpan={minimal ? 4 : 6} className="px-4 py-8 text-center text-sm text-muted">
                        No groups found.
                      </td>
                    </tr>
                  ) : (
                    displayGroups.map((teacher, i) =>
                      teacher.groups?.length > 0 ? (
                        <Fragment key={teacher.id ?? teacher.user_id ?? i}>
                          <tr
                            className="bg-surface-elevated hover:bg-accent-hover cursor-pointer"
                            onClick={() => navigate("/users/" + teacher.user_id)}
                          >
                            <th
                              className="whitespace-nowrap border-accent px-3 py-2 text-start align-middle text-foreground"
                              colSpan={minimal ? 4 : 6}
                            >
                              {teacher.user?.firstname} / {teacher.user?.phone_numbers}
                            </th>
                          </tr>
                          {teacher.groups.map((grp) => {
                            const isEditingRow = editingId === grp.id;
                            const isDeletingRow = deletingId === grp.id;
                            const rowBusy = editingId !== null || deletingId !== null;
                            return (
                              <tr key={grp.id} className="bg-surface hover:bg-surface-elevated border-t border-border">
                                <th className="whitespace-nowrap border-accent px-3 py-2 text-start align-middle text-foreground">
                                  <span className="font-bold">
                                    {grp.module} {grp.name}
                                  </span>
                                </th>
                                {!minimal && (
                                  <th className="whitespace-nowrap border-accent px-3 py-2 text-start align-middle text-foreground">
                                    <span className="font-bold">
                                      {grp.students_count} / {grp.capacity}
                                    </span>
                                  </th>
                                )}
                                {!minimal && (
                                  <td className="whitespace-nowrap border-accent px-3 py-2 text-start align-middle text-foreground">
                                    {grp.type}
                                  </td>
                                )}
                                <td className="whitespace-nowrap border-accent px-3 py-2 text-start align-middle text-foreground">
                                  {grp.level?.year} {grp.level?.education} {grp.level?.specialty}
                                </td>
                                <td className="whitespace-nowrap border-accent px-3 py-2 text-start align-middle text-foreground">
                                  {grp.price_per_month}
                                </td>
                                <td className="whitespace-nowrap border-accent px-3 py-2 text-start items-center flex justify-evenly gap-2">
                                <button
                                  type="button"
                                  disabled={rowBusy}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setGroup(grp);
                                    setInfoCard(true);
                                  }}
                                  aria-label="Group info"
                                  className="flex items-center justify-center hover:text-foreground transition duration-150 ease-in-out bg-canvas rounded-full shadow-md hover:shadow-lg w-8 h-8 text-center disabled:opacity-50"
                                >
                                  <i className="fa-solid fa-info" />
                                </button>
                                <button
                                  type="button"
                                  disabled={rowBusy}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    openEditForm(grp.id);
                                  }}
                                  aria-label="Edit group"
                                  className="flex items-center justify-center hover:text-warning transition duration-150 ease-in-out bg-canvas rounded-full shadow-md hover:shadow-lg w-8 h-8 text-center disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                  {isEditingRow ? (
                                    <InlineSpinner className="h-3.5 w-3.5" />
                                  ) : (
                                    <i className="fa-solid fa-pen-to-square" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  disabled={rowBusy}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    deleteGroup(grp.id);
                                  }}
                                  aria-label="Delete group"
                                  className="flex items-center justify-center text-danger transition duration-150 ease-in-out bg-canvas rounded-full shadow-md hover:shadow-lg w-8 h-8 text-center disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                  {isDeletingRow ? (
                                    <InlineSpinner className="h-3.5 w-3.5" />
                                  ) : (
                                    <i className="fa-solid fa-trash" />
                                  )}
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </Fragment>
                    ) : null,
                  )
                )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-row justify-center gap-2 py-4">
        <ActionButton
          type="button"
          variant="secondary"
          disabled={currentPage <= 1 || isLoading}
          onClick={() => setCurrentPage((p) => p - 1)}
        >
          <i className="fa-solid fa-backward rtl:rotate-180" />
          <span>Previous</span>
        </ActionButton>
        <ActionButton
          type="button"
          variant="secondary"
          disabled={currentPage >= (totalPages || 1) || isLoading}
          onClick={() => setCurrentPage((p) => p + 1)}
        >
          <span>Next</span>
          <i className="fa-solid fa-forward rtl:rotate-180" />
        </ActionButton>
      </div>
    </SafeBoundary>
  );
}
