import { useEffect, useState } from "react";
import { SelectOption } from "@/Components/Dropdowns/SelectOption";
import { fetchCheckouts, fetchStudentOptions } from "@/services/financials.js";
import { fetchAllGroups } from "@/services/groups.js";

export function EmployeeReceiptFilter({
  hide,
  setCheckouts,
  group_id,
  student_id,
  search,
  sortBy,
  sortDirection,
  setPerPage,
  setGroupId,
  setStudentId,
  setSearch,
  setSortBy,
  setSortDirection,
  type,
  end_date,
  start_date,
  setTotalPages,
  setType,
  setEndDate,
  setStartDate,
}) {
  const [groups, setGroups] = useState([]);
  const [students, setStudents] = useState([]);
  const [studentPage, setStudentPage] = useState(1);
  const [groupPage, setGroupPage] = useState(1);
  const [lastStudentPage, setLastStudentPage] = useState(1);
  const [lastGroupPage, setLastGroupPage] = useState(1);

  useEffect(() => {
    fetchStudentOptions({ page: studentPage }).then((data) => {
      setStudents((data?.data ?? []).map((item) => ({ ...item, label: item.user.firstname ?? "" })));
      setLastStudentPage(data?.last_page ?? 1);
    });
    fetchAllGroups({ page: groupPage }).then((data) => {
      setGroups((data?.data ?? []).map((item) => ({
        ...item,
        label: [item.module, item.teacher?.user?.firstname].filter(Boolean).join(" "),
      })));
      setLastGroupPage(data?.last_page ?? 1);
    });
  }, [groupPage, studentPage]);

  const applyFilter = () => {
    fetchCheckouts({ sortBy, sortDirection, search, group_id, student_id, start_date, end_date, type })
      .then(setCheckouts);
    hide();
  };

  return (
    <div className="rounded-lg bg-surface gap-4 shadow-lg h-fit w-full max-w-xl flex flex-col max-h-[calc(100vh-3rem)] overflow-auto scrollbar-hide">
      <div className="rounded-t-lg bg-canvas sticky top-0 align-middle p-3">
        <div className="items-center flex justify-between">
          <h6 className="text-foreground font-bold capitalize">Checkout Filter</h6>
          <button
            className="hover:text-foreground hover:bg-danger-hover text-secondary w-8 h-8 rounded-full hover:shadow-lg outline-none ease-linear transition-all duration-150"
            type="button"
            onClick={(e) => { e.preventDefault(); hide(); }}
          >
            <i className="fa-solid fa-close" />
          </button>
        </div>
      </div>
      <div className="flex w-full justify-between flex-col align-middle items-center gap-4 p-4">
        <div className="grid grid-cols-2 gap-2 w-full">
          <div className="flex flex-col w-full my-2">
            <label>Search</label>
            <div className="flex flex-row flex-nowrap items-center my-2 p-2 justify-between bg-canvas rounded-lg shadow w-full ease-linear transition-all duration-150">
              <input className="focus:outline-none" type="text" value={search} onChange={(e) => setSearch(e.target.value)} />
              <i className="fa-solid fa-search" />
            </div>
          </div>
          <div className="flex flex-col my-2 w-full">
            <label>Group Filter:</label>
            <SelectOption
              onChange={(option) => setGroupId(option.id)}
              data={groups} page={groupPage} setPage={setGroupPage}
              withPagination={true} lastPage={lastGroupPage}
            />
          </div>
          <div className="flex flex-col my-2 w-full">
            <label>Student Filter:</label>
            <SelectOption
              onChange={(option) => setStudentId(option.id)}
              data={students} page={studentPage} setPage={setStudentPage}
              withPagination={true} lastPage={lastStudentPage}
            />
          </div>
          <div className="flex flex-col w-full my-2">
            <label>Per {type}</label>
            <select
              className="bg-canvas rounded-lg my-2 p-2 shadow ease-linear transition-all duration-150"
              value={type}
              onChange={(e) => setPerPage(e.target.value)}
            >
              <option value="all">all</option>
              <option value="year">last year</option>
              <option value="month">last month</option>
              <option value="day">last day</option>
            </select>
          </div>
          <div className="flex flex-col my-2 w-full">
            <label>Start Date</label>
            <div className="flex flex-row flex-nowrap my-2 p-2 justify-between bg-canvas rounded-lg shadow w-full ease-linear transition-all duration-150">
              <input className="focus:outline-none w-full" type="date" value={start_date} onChange={(e) => setStartDate(e.target.value)} />
            </div>
          </div>
          <div className="flex flex-col my-2 w-full">
            <label>End Date</label>
            <div className="flex flex-row flex-nowrap my-2 p-2 justify-between bg-canvas rounded-lg shadow w-full ease-linear transition-all duration-150">
              <input className="focus:outline-none w-full" type="date" value={end_date} onChange={(e) => setEndDate(e.target.value)} />
            </div>
          </div>
        </div>
        <div className="flex justify-center my-4 w-full">
          <button
            className="text-foreground bg-primary bg-primary font-bold uppercase w-full px-4 py-2 rounded-lg shadow hover:shadow-md outline-none focus:outline-none ease-linear transition-all duration-150"
            type="button"
            onClick={applyFilter}
          >
            Save
          </button>
        </div>
      </div>
    </div>
  );
}
