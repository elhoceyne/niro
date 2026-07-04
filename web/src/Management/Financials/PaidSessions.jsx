import { useRef, useState } from "react";
import { toast } from "react-toastify";
import moment from "moment";
import { ReactToPrint } from "@/Components/ReactToPrint";
import { FormModal } from "@/Components/Dropdowns/FormModal";
import { PaidSessionsFilter } from "@/Components/Filters/PaidSessionsFilter";
import { usePaidSessions } from "@/hooks/useFinancials.js";

export function PaidSessions() {
  const [group_id, setGroupId] = useState("");
  const [student_id, setStudentId] = useState("");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("created_at");
  const [sortDirection, setSortDirection] = useState("desc");
  const [start_date, setStartDate] = useState("");
  const [end_date, setEndDate] = useState("");
  const [type, setType] = useState("all");
  const [filter, openFilter] = useState(false);

  const { paidSessions, setPaidSessions } = usePaidSessions({ sortBy, sortDirection, search, group_id, student_id, start_date, end_date, type });

  const ComponentRef = useRef();

  const toggleSort = () => {
    setSortBy("date");
    setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
  };

  return (
    <>
      {filter && (
        <FormModal hide={() => openFilter(false)} title="Paid Sessions Filter">
          <PaidSessionsFilter
            setPaidSessions={setPaidSessions}
            group_id={group_id} student_id={student_id} search={search}
            sortBy={sortBy} sortDirection={sortDirection}
            setGroupId={setGroupId} setStudentId={setStudentId} setSearch={setSearch}
            setSortBy={setSortBy} setSortDirection={setSortDirection}
            type={type} end_date={end_date} start_date={start_date}
            setType={setType} setEndDate={setEndDate} setStartDate={setStartDate}
            hide={() => openFilter(false)}
          />
        </FormModal>
      )}

      <div className="hidden">
        <div className="w-full border-collapse" ref={ComponentRef} />
      </div>

      <h4 className="font-bold">Paid Sessions</h4>
      <div className="flex w-full justify-between align-middle items-center gap-2">
        <div />
        <div className="flex flex-row gap-4 items-center">
          <div className="flex flex-row flex-nowrap items-center p-2 justify-between bg-canvas rounded-lg shadow w-full ease-linear transition-all duration-150">
            <input
              className="focus:outline-none"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search"
            />
            <i className="fa-solid fa-search" />
          </div>
          <ReactToPrint
            trigger={() => (
              <button className=" p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow bg-surface w-fit ease-linear transition-all duration-150">
                <i className="fa-solid fa-print" />
              </button>
            )}
            onAfterPrint={() => toast.success("Printing completed successful", {
              position: "top-center", autoClose: 3000, hideProgressBar: true, closeOnClick: true, theme: "light",
            })}
            content={() => ComponentRef}
          />
        </div>
      </div>

      <div className="break-words w-full my-4 shadow-lg h-fit overflow-auto border-0">
        <div className="w-full">
          <table className="w-full border-collapse">
            <thead className="sticky top-0 whitespace-nowrap">
              <tr>
                <th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">
                  <button onClick={toggleSort}><i className="fa-solid fa-filter" /></button>
                  date
                </th>
                <th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">pay date</th>
                <th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">price</th>
                <th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">Student</th>
              </tr>
            </thead>
            <tbody>
              {paidSessions.map((ps, id) => (
                <tr key={id} className="bg-canvas bg-surface">
                  <th className="whitespace-nowrap  border-accent text-left align-middle">
                    <span className="font-bold">{moment(ps.date).format("DD-MMMM hh:mm")}</span>
                  </th>
                  <td className="whitespace-nowrap  border-accent text-left align-middle">{moment(ps.pay_date).format("DD-MMMM hh:mm")}</td>
                  <td className="whitespace-nowrap  border-accent text-left align-middle">{ps.total}.00 DA</td>
                  <td className="whitespace-nowrap  border-accent text-left align-middle">{ps.student.user.firstname}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
