import { useState } from "react";
import { Link } from "react-router-dom";
import { useAtom } from "jotai";
import { LevelForm } from "./LevelForm.jsx";
import FormModal from "@/Components/Dropdowns/FormModal.jsx";
import { levelsAtom, levelsTotalPagesAtom, useLevels, useDeleteLevel } from "@/hooks/useLevels.js";

export function CardLevels() {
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
  const { optimisticLevels, deleteLevel } = useDeleteLevel();

  useLevels({ page: currentPage, sortBy, sortDirection, perPage, search });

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

  const displayLevels = optimisticLevels.length ? optimisticLevels : levels;

  return (
    <>
      {form && (
        <FormModal hide={hide} title="Level Form">
          <LevelForm action={method} data={level} hide={hide} getLevels={hide} />
        </FormModal>
      )}

      <h4 className="font-bold">Levels</h4>

      <div className="flex w-full justify-between align-middle items-center gap-2">
        <div className="flex flex-row flex-nowrap overflow-auto py-4 w-3/4 gap-2 whitespace-nowrap scrollbar-hide">
          <div className="flex flex-col">
            <label>Levels Per Page:</label>
            <select
              className="bg-white rounded-lg p-2 shadow ease-linear transition-all duration-150"
              value={perPage}
              onChange={(e) => setPerPage(e.target.value)}
            >
              <option value={totalPages * perPage}>All</option>
              <option value="5">5</option>
              <option value="10">10</option>
              <option value="20">20</option>
              <option value="50">50</option>
            </select>
          </div>
        </div>
        <div className="flex flex-col py-4">
          <label>Search</label>
          <div className="flex flex-row flex-nowrap p-2 items-center bg-white rounded-lg shadow w-full ease-linear transition-all duration-150">
            <input
              className="focus:outline-none"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <i className="fa-solid fa-search" />
          </div>
        </div>
      </div>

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
                  <th key={field} className="align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500">
                    <button onClick={() => toggleSort(field)}>
                      <i className="fa-solid fa-filter" />
                    </button>
                    {label}
                  </th>
                ))}
                <th className="uppercase font-semibold flex justify-around transition-all duration-150 hover:bg-sky-900 text-white bg-blue-500">
                  <Link
                    className="w-full ease-linear"
                    role="button"
                    onClick={(e) => { e.preventDefault(); showForm("add"); }}
                  >
                    Add <i className="fa-solid fa-plus" />
                  </Link>
                </th>
              </tr>
            </thead>
            <tbody>
              {displayLevels.map((lvl, i) => (
                <tr key={i} className="bg-white hover:bg-slate-100">
                  <th className="whitespace-nowrap border border-slate-200 text-left align-middle">
                    <span className="font-bold">{lvl.education}</span>
                  </th>
                  <td className="whitespace-nowrap border border-slate-200 text-left align-middle">{lvl.year}</td>
                  <td className="whitespace-nowrap border border-slate-200 text-left align-middle">{lvl.specialty}</td>
                  <td className="whitespace-nowrap border border-slate-200 text-left items-center flex justify-evenly gap-2">
                    <Link
                      role="button"
                      onClick={(e) => { e.stopPropagation(); showForm("edit", lvl); }}
                      className="hover:text-yellow-400 transition duration-150 ease-in-out bg-white rounded-full shadow-md hover:shadow-lg w-8 h-8 text-center"
                    >
                      <i className="fa-solid fa-pen-to-square" />
                    </Link>
                    <Link
                      role="button"
                      onClick={(e) => { e.stopPropagation(); deleteLevel(lvl.id); }}
                      className="hover:text-red-600 transition duration-150 ease-in-out bg-white rounded-full shadow-md hover:shadow-lg w-8 h-8 text-center"
                    >
                      <i className="fa-solid fa-trash" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex flex-row justify-center gap-2 my-4">
        <button
          className="px-4 py-2 flex items-center justify-center gap-4 shadow hover:shadow-lg bg-white rounded-lg cursor-pointer disabled:cursor-default disabled:bg-slate-100"
          disabled={currentPage === 1}
          onClick={() => setCurrentPage((p) => p - 1)}
        >
          <i className="fa-solid fa-backward" /> Previous
        </button>
        <button
          className="px-4 py-2 flex items-center justify-center gap-4 shadow hover:shadow-lg bg-white rounded-lg cursor-pointer disabled:cursor-default disabled:bg-slate-100"
          disabled={currentPage === totalPages}
          onClick={() => setCurrentPage((p) => p + 1)}
        >
          Next <i className="fa-solid fa-forward" />
        </button>
      </div>
    </>
  );
}
