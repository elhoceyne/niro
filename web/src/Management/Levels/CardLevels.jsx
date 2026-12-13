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

      <h4 className="font-bold">Levels</h4>

      <div className="flex w-full justify-between align-middle items-center gap-2">
        <div className="flex flex-row flex-nowrap overflow-auto py-4 w-3/4 gap-2 whitespace-nowrap scrollbar-hide">
          <div className="flex flex-col">
            <label>Levels Per Page:</label>
            <select
              className="bg-canvas rounded-lg p-2 shadow ease-linear transition-all duration-150"
              value={perPage}
              onChange={(e) => {
                setPerPage(e.target.value);
                setCurrentPage(1);
              }}
            >
              <option value={totalPages * Number(perPage || 5)}>All</option>
              <option value="5">5</option>
              <option value="10">10</option>
              <option value="20">20</option>
              <option value="50">50</option>
            </select>
          </div>
        </div>
        <div className="flex flex-col py-4">
          <label>Search</label>
          <div className="flex flex-row flex-nowrap p-2 items-center bg-canvas rounded-lg shadow w-full ease-linear transition-all duration-150">
            <input
              className="focus:outline-none"
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
            />
            <i className="fa-solid fa-search" />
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
                    <th key={field} className="align-middle uppercase font-semibold text-left bg-surface text-foreground">
                      <button type="button" onClick={() => toggleSort(field)}>
                        <i className="fa-solid fa-filter" />
                      </button>
                      {label}
                    </th>
                  ))}
                  <th className="uppercase font-semibold flex justify-around transition-all duration-150 bg-primary text-foreground bg-primary">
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
                {displayLevels.map((lvl, i) => {
                  const isDeletingRow = deletingId === lvl.id;
                  return (
                    <tr
                      key={lvl.id ?? i}
                      onClick={() => lvl.id && navigate(`/levels/${lvl.id}`)}
                      className="bg-canvas bg-surface cursor-pointer"
                    >
                      <th className="whitespace-nowrap  border-accent text-left align-middle">
                        <span className="font-bold">{lvl.education}</span>
                      </th>
                      <td className="whitespace-nowrap  border-accent text-left align-middle">{lvl.year}</td>
                      <td className="whitespace-nowrap  border-accent text-left align-middle">{lvl.specialty}</td>
                      <td className="whitespace-nowrap  border-accent text-left items-center flex justify-evenly gap-2">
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
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="flex flex-row justify-center gap-2 my-4">
        <button
          type="button"
          className="px-4 py-2 flex items-center justify-center gap-4 shadow hover:shadow-lg bg-canvas rounded-lg cursor-pointer disabled:cursor-default bg-accent"
          disabled={currentPage <= 1}
          onClick={() => setCurrentPage((p) => p - 1)}
        >
          <i className="fa-solid fa-backward" /> Previous
        </button>
        <button
          type="button"
          className="px-4 py-2 flex items-center justify-center gap-4 shadow hover:shadow-lg bg-canvas rounded-lg cursor-pointer disabled:cursor-default bg-accent"
          disabled={currentPage >= totalPages}
          onClick={() => setCurrentPage((p) => p + 1)}
        >
          Next <i className="fa-solid fa-forward" />
        </button>
      </div>
    </SafeBoundary>
  );
}
