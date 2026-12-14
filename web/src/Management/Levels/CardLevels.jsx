import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAtom } from "jotai";
import { LevelForm } from "./LevelForm";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import { IconButton } from "@/Components/UI/Primitives";
import { levelsAtom, levelsTotalPagesAtom, useLevels, useDeleteLevel } from "@/hooks/useLevels.js";

export function CardLevels() {
  const navigate = useNavigate();
  const [form, setForm] = useState(false);
  const [level, setLevel] = useState({});
  const [method, setMethod] = useState("add");
  const [currentPage, setCurrentPage] = useState(1);
  const [perPage, setPerPage] = useState("5");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("created_at");
  const [sortDirection, setSortDirection] = useState("desc");

  const [levels] = useAtom(levelsAtom);
  const [totalPages] = useAtom(levelsTotalPagesAtom);
  const { optimisticLevels, deleteLevel, deletingId } = useDeleteLevel();

  const { isLoading, error, reload } = useLevels({
    page: currentPage,
    sortBy,
    sortDirection,
    perPage,
    search,
  });

  const showForm = (action, data = {}) => {
    setMethod(action);
    setLevel(data);
    setForm(true);
  };

  const hide = () => setForm(false);

  const toggleSort = (field) => {
    setSortBy(field);
    setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
  };

  const displayLevels = deletingId != null ? optimisticLevels : levels;

  const columns = [
    {
      key: "education",
      header: "Education",
      sortable: true,
      sortKey: "education",
      cellClassName: "font-semibold capitalize",
      accessor: "education",
    },
    {
      key: "year",
      header: "Year",
      sortable: true,
      sortKey: "year",
      mono: true,
      accessor: "year",
    },
    {
      key: "specialty",
      header: "Specialty",
      sortable: true,
      sortKey: "specialty",
      render: (lvl) => lvl.specialty || "—",
    },
    {
      key: "actions",
      header: "Actions",
      type: "actions",
      align: "end",
      skeletonActions: 2,
      render: (lvl) => {
        const isDeletingRow = deletingId === lvl.id;
        return (
          <>
            <IconButton
              tone="warning"
              size="md"
              disabled={isDeletingRow}
              onClick={(e) => {
                e.stopPropagation();
                showForm("edit", lvl);
              }}
              aria-label="Edit level"
              title="Edit level"
            >
              <i className="fa-solid fa-pen-to-square" aria-hidden="true" />
            </IconButton>
            <IconButton
              tone="danger"
              size="md"
              loading={isDeletingRow}
              disabled={deletingId !== null}
              onClick={(e) => {
                e.stopPropagation();
                deleteLevel(lvl.id);
              }}
              aria-label="Delete level"
              title="Delete level"
            >
              <i className="fa-solid fa-trash" aria-hidden="true" />
            </IconButton>
          </>
        );
      },
    },
  ];

  return (
    <SafeBoundary title="Unable to render levels" onReset={reload}>
      <Dialog open={form} onClose={hide} title="Level Form" size="md">
        <LevelForm action={method} data={level} hide={hide} getLevels={reload} />
      </Dialog>

      <DataTable
        title={<h4 className="font-display text-lg font-semibold text-foreground">Levels</h4>}
        headerActions={
          <ActionButton
            variant="primary"
            size="sm"
            onClick={() => showForm("add")}
          >
            <i className="fa-solid fa-plus" aria-hidden="true" />
            <span>Add Level</span>
          </ActionButton>
        }
        toolbar={
          <div className="flex flex-col gap-1">
            <label htmlFor="levels-per-page" className="text-xs font-medium text-muted">
              Levels per page
            </label>
            <select
              id="levels-per-page"
              className="h-9 rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3.5 text-sm text-foreground transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              value={perPage}
              onChange={(e) => {
                setPerPage(e.target.value);
                setCurrentPage(1);
              }}
            >
              <option value={Math.max(1, (totalPages || 1) * Number(perPage || 5))}>All</option>
              <option value="5">5</option>
              <option value="10">10</option>
              <option value="20">20</option>
              <option value="50">50</option>
            </select>
          </div>
        }
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          setCurrentPage(1);
        }}
        searchPlaceholder="Search levels..."
        searchId="levels-search"
        error={error}
        onRetry={reload}
        loading={isLoading}
        skeletonRows={5}
        columns={columns}
        data={displayLevels}
        rowKey={(lvl, i) => lvl.id ?? i}
        onRowClick={(lvl) => lvl.id && navigate(`/levels/${lvl.id}`)}
        sortBy={sortBy}
        sortDirection={sortDirection}
        onSort={toggleSort}
        emptyMessage="No levels found."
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
