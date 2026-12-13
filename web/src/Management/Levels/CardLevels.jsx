import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAtom } from "jotai";
import { LevelForm } from "./LevelForm";
import { FormModal } from "@/Components/Dropdowns/FormModal";
import {
  ActionButton,
  FormErrorBanner,
  InlineSpinner,
  SafeBoundary,
  TableSkeleton,
} from "@/Components/Resilience";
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

  return (
    <SafeBoundary title="Unable to render levels" onReset={reload}>
      {form && (
        <FormModal hide={hide} title="Level Form">
          <LevelForm action={method} data={level} hide={hide} getLevels={reload} />
        </FormModal>
      )}

      <h4 className="font-bold text-foreground">Levels</h4>

      <div className="flex w-full flex-wrap justify-between items-center gap-3">
        <div className="flex flex-row flex-wrap py-2 gap-2 whitespace-nowrap">
          <div className="flex flex-col">
            <label htmlFor="levels-per-page" className="text-xs font-medium text-muted">
              Levels Per Page:
            </label>
            <select
              id="levels-per-page"
              className="mt-1 bg-canvas text-foreground border border-border rounded-lg p-2 shadow-sm ease-linear transition-all duration-150"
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
        </div>
        <div className="flex flex-col py-2 w-full sm:w-auto">
          <label htmlFor="levels-search" className="text-xs font-medium text-muted">
            Search
          </label>
          <div className="mt-1 flex flex-row flex-nowrap p-2 items-center bg-canvas text-foreground border border-border rounded-lg shadow-sm w-full ease-linear transition-all duration-150">
            <input
              id="levels-search"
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

      {isLoading ? (
        <TableSkeleton rows={5} columns={4} />
      ) : (
        <div className="wrap-break-word w-full shadow-lg overflow-auto border-0">
          <div className="w-full">
            <table className="w-full border-collapse">
              <thead className="sticky top-0 whitespace-nowrap">
                <tr>
                  {[
                    { label: "Education", field: "education" },
                    { label: "Year", field: "year" },
                    { label: "Specialty", field: "specialty" },
                  ].map(({ label, field }) => (
                    <th key={field} className="align-middle uppercase font-semibold text-start bg-surface text-foreground px-3 py-2">
                      <button type="button" onClick={() => toggleSort(field)} aria-label={`Sort by ${label}`} className="me-1.5 text-muted hover:text-foreground">
                        <i className="fa-solid fa-filter" />
                      </button>
                      {label}
                    </th>
                  ))}
                  <th className="uppercase font-semibold flex justify-around transition-all duration-150 bg-primary text-on-primary px-3 py-2">
                    <button
                      type="button"
                      className="w-full ease-linear"
                      onClick={() => showForm("add")}
                    >
                      Add <i className="fa-solid fa-plus" />
                    </button>
                  </th>
                </tr>
              </thead>
              <tbody>
                {displayLevels.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-4 py-8 text-center text-sm text-muted">
                      No levels found.
                    </td>
                  </tr>
                ) : (
                  displayLevels.map((lvl, i) => {
                    const isDeletingRow = deletingId === lvl.id;
                    return (
                      <tr
                        key={lvl.id ?? i}
                        onClick={() => lvl.id && navigate(`/levels/${lvl.id}`)}
                        className="bg-surface hover:bg-surface-elevated cursor-pointer border-t border-border"
                      >
                        <th className="whitespace-nowrap border-accent px-3 py-2 text-start align-middle text-foreground">
                          <span className="font-bold">{lvl.education}</span>
                        </th>
                        <td className="whitespace-nowrap border-accent px-3 py-2 text-start align-middle text-foreground">{lvl.year}</td>
                        <td className="whitespace-nowrap border-accent px-3 py-2 text-start align-middle text-foreground">{lvl.specialty}</td>
                        <td className="whitespace-nowrap border-accent px-3 py-2 text-start items-center flex justify-evenly gap-2">
                        <button
                          type="button"
                          disabled={isDeletingRow}
                          onClick={(e) => {
                            e.stopPropagation();
                            showForm("edit", lvl);
                          }}
                          aria-label="Edit level"
                          className="flex items-center justify-center hover:text-warning transition duration-150 ease-in-out bg-canvas rounded-full shadow-md hover:shadow-lg w-8 h-8 text-center disabled:opacity-50"
                        >
                          <i className="fa-solid fa-pen-to-square" />
                        </button>
                        <button
                          type="button"
                          disabled={deletingId !== null}
                          onClick={(e) => {
                            e.stopPropagation();
                            deleteLevel(lvl.id);
                          }}
                          aria-label="Delete level"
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
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="flex flex-row justify-center gap-2 my-4">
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
