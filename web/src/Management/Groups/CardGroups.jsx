import { Fragment, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAtom } from "jotai";
import { GroupForm } from "./GroupForm";
import { InfoGroup } from "./InfoGroup";
import { FormModal } from "@/Components/Dropdowns/FormModal";
import { SelectOption } from "@/Components/Dropdowns/SelectOption";
import {
  groupsAtom,
  groupsTotalPagesAtom,
  useGroups,
  useFetchGroup,
  useDeleteGroup,
  useLevelOptions,
  useTeacherOptions,
} from "@/hooks/useGroups.js";

export function CardGroups({ minimal }) {
  const role = window.localStorage.getItem("role");
  const navigate = useNavigate();

  const [form, setForm] = useState(false);
  const [group, setGroup] = useState({});
  const [infoCard, setInfoCard] = useState(false);
  const [method, setMethod] = useState("add");
  const [currentPage, setCurrentPage] = useState(1);
  const [perPage, setPerPage] = useState("3");
  const [level, setLevel] = useState({});
  const [teacherId, setTeacherId] = useState("");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("created_at");
  const [sortDirection, setSortDirection] = useState("desc");
  const [levelPage, setLevelPage] = useState(1);
  const [teacherPage, setTeacherPage] = useState(1);
  const [levelSearch, setLevelSearch] = useState("");
  const [teacherSearch, setTeacherSearch] = useState("");

  const [groups] = useAtom(groupsAtom);
  const [totalPages] = useAtom(groupsTotalPagesAtom);
  const { load: loadGroup } = useFetchGroup();
  const { optimisticGroups, deleteGroup } = useDeleteGroup();
  const { levels, lastPage: lastLevelPage } = useLevelOptions({ page: levelPage, search: levelSearch });
  const { teachers, lastPage: lastTeacherPage } = useTeacherOptions({
    page: teacherPage,
    search: teacherSearch,
    level: level.label,
  });

  useGroups({
    page: currentPage,
    sortBy,
    sortDirection,
    perPage,
    search,
    level_id: level.id,
    teacher_id: teacherId,
  });

  const getGroups = () => {
    // triggers re-render by toggling a dependency; handled via useGroups re-running on param changes
  };

  const openEditForm = async (id) => {
    const data = await loadGroup(id);
    setMethod("edit");
    setGroup(data);
    setForm(true);
  };

  const hide = () => {
    setForm(false);
    setInfoCard(false);
  };

  const displayGroups = optimisticGroups.length ? optimisticGroups : groups;

  return (
    <>
      {form && (
        <FormModal hide={hide} title="Group Form">
          <GroupForm action={method} hide={hide} data={group} getGroups={getGroups} />
        </FormModal>
      )}
      {infoCard && (
        <FormModal hide={hide} title="Group Info">
          <InfoGroup id={group.id} hide={hide} />
        </FormModal>
      )}

      {minimal ? <h6 className="font-bold">Groups</h6> : <h4 className="font-bold">Groups</h4>}

      <div className="flex w-full justify-between align-middle items-center gap-2">
        {!minimal && (
          <div className="flex flex-row py-4 flex-nowrap w-3/4 gap-2 whitespace-nowrap scrollbar-hide">
            <div className="flex flex-col">
              <label>Level Filter:</label>
              <SelectOption
                onChange={setLevel}
                data={levels}
                page={levelPage}
                setPage={setLevelPage}
                withPagination={true}
                setSearch={setLevelSearch}
                lastPage={lastLevelPage}
              />
            </div>
            <div className="flex flex-col">
              <label>Teacher Filter:</label>
              <SelectOption
                onChange={(option) => setTeacherId(option.id)}
                data={teachers}
                page={teacherPage}
                setPage={setTeacherPage}
                withPagination={true}
                setSearch={setTeacherSearch}
                lastPage={lastTeacherPage}
              />
            </div>
          </div>
        )}
        <div className="flex flex-col">
          <label>Search</label>
          <div className="flex flex-row flex-nowrap p-2 items-center bg-canvas rounded-lg shadow w-full ease-linear transition-all duration-150">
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

      <div className="my-2">
        <div className="wrap-break-word w-full shadow-lg overflow-auto border-0">
          <div className="w-full">
            <table className="w-full border-collapse">
              <thead className="sticky top-0 whitespace-nowrap">
                <tr>
                  <th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">
                    <button onClick={() => {
                      setSortBy("module");
                      setSortDirection((d) => d === "asc" ? "desc" : "asc");
                    }}>
                      <i className="fa-solid fa-filter" />
                    </button>
                    Group
                  </th>
                  {!minimal && (
                    <th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">
                      <button onClick={() => {
                        setSortBy("capacity");
                        setSortDirection((d) => d === "asc" ? "desc" : "asc");
                      }}>
                        <i className="fa-solid fa-filter" />
                      </button>
                      Capacity
                    </th>
                  )}
                  {!minimal && (
                    <th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">
                      <button onClick={() => {
                        setSortBy("type");
                        setSortDirection((d) => d === "asc" ? "desc" : "asc");
                      }}>
                        <i className="fa-solid fa-filter" />
                      </button>
                      Type
                    </th>
                  )}
                  <th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">Level</th>
                  <th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">Price</th>
                  {minimal ? (
                    <th className="align-middle uppercase font-semibold text-left bg-surface text-foreground" />
                  ) : (
                    <th className="uppercase font-semibold flex justify-around transition-all duration-150 bg-primary text-foreground bg-primary">
                      <Link
                        role="button"
                        className="w-full ease-linear"
                        onClick={(e) => { e.preventDefault(); setMethod("add"); setGroup({}); setForm(true); }}
                      >
                        Add <i className="fa-solid fa-plus" />
                      </Link>
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {displayGroups.map((teacher, i) => (
                  teacher.groups?.length > 0 && (
                    <Fragment key={teacher.id ?? teacher.user_id ?? i}>
                      <tr
                        className="bg-accent-hover hover:bg-placeholder hover:cursor-grab"
                        onClick={() => navigate("/users/" + teacher.user_id)}
                      >
                        <th className="whitespace-nowrap  border-accent text-left align-middle" colSpan={6}>
                          {teacher.user.firstname} / {teacher.user.phone_numbers}
                        </th>
                      </tr>
                      {teacher.groups.map((group) => (
                        <tr key={group.id} className="bg-canvas bg-surface">
                          <th className="whitespace-nowrap  border-accent text-left align-middle">
                            <span className="font-bold">{group.module} {group.name}</span>
                          </th>
                          {!minimal && (
                            <th className="whitespace-nowrap  border-accent text-left align-middle">
                              <span className="font-bold">{group.students_count} / {group.capacity}</span>
                            </th>
                          )}
                          <td className="whitespace-nowrap  border-accent text-left align-middle">{group.type}</td>
                          <td className="whitespace-nowrap  border-accent text-left align-middle">
                            {group.level.year} {group.level.education} {group.level.specialty}
                          </td>
                          <td className="whitespace-nowrap  border-accent text-left align-middle">{group.price_per_month}</td>
                          <td className="whitespace-nowrap  border-accent text-left items-center flex justify-evenly gap-2">
                            <Link
                              role="button"
                              onClick={(e) => { e.stopPropagation(); setGroup(group); setInfoCard(true); }}
                              className="hover:text-foreground transition duration-150 ease-in-out bg-canvas rounded-full shadow-md hover:shadow-lg w-8 h-8 text-center"
                            >
                              <i className="fa-solid fa-info" />
                            </Link>
                            <Link
                              role="button"
                              onClick={(e) => { e.stopPropagation(); openEditForm(group.id); }}
                              className="hover:text-warning transition duration-150 ease-in-out bg-canvas rounded-full shadow-md hover:shadow-lg w-8 h-8 text-center"
                            >
                              <i className="fa-solid fa-pen-to-square" />
                            </Link>
                            <Link
                              role="button"
                              onClick={(e) => { e.stopPropagation(); deleteGroup(group.id); }}
                              className="text-danger transition duration-150 ease-in-out bg-canvas rounded-full shadow-md hover:shadow-lg w-8 h-8 text-center"
                            >
                              <i className="fa-solid fa-trash" />
                            </Link>
                          </td>
                        </tr>
                      ))}
                    </Fragment>
                  )
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <div className="flex flex-row justify-center gap-2 py-4">
        <button
          className="px-4 py-2 flex items-center justify-center gap-4 shadow hover:shadow-lg bg-canvas rounded-lg cursor-pointer disabled:cursor-default bg-accent"
          disabled={currentPage === 1}
          onClick={() => setCurrentPage((p) => p - 1)}
        >
          <i className="fa-solid fa-backward" /> Previous
        </button>
        <button
          className="px-4 py-2 flex items-center justify-center gap-4 shadow hover:shadow-lg bg-canvas rounded-lg cursor-pointer disabled:cursor-default bg-accent"
          disabled={currentPage === totalPages}
          onClick={() => setCurrentPage((p) => p + 1)}
        >
          Next <i className="fa-solid fa-forward" />
        </button>
      </div>
    </>
  );
}
