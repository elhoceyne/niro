import { useRef, useState } from "react";
import { toast } from "react-toastify";
import moment from "moment";
import ReactToPrint from "@/Components/ReactToPrint";
import FormModal from "@/Components/Dropdowns/FormModal.jsx";
import { FeesFilter } from "@/Components/Filters/FeesFilter.jsx";
import { useInscriptionFees } from "@/hooks/useFinancials.js";

export function InscriptionFees() {
  const [group_id, setGroupId] = useState("");
  const [student_id, setStudentId] = useState("");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("created_at");
  const [sortDirection, setSortDirection] = useState("desc");
  const [start_date, setStartDate] = useState("");
  const [end_date, setEndDate] = useState("");
  const [type, setType] = useState("all");
  const [filter, openFilter] = useState(false);

  const { fees, setFees: setInscriptionFees } = useInscriptionFees({ sortBy, sortDirection, search, group_id, student_id, start_date, end_date, type });

  const ComponentRef = useRef();

  const toggleSort = () => {
    setSortBy("date");
    setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
  };

  return (
    <>
      {filter && (
        <FormModal hide={() => openFilter(false)} title="Inscription Fees Filter">
          <FeesFilter
            setInscriptionFees={setInscriptionFees}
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

      <div className="bg-white shadow-lg rounded-lg my-8 p-8 border">
        <h4 className="font-bold">Inscription Fees</h4>
        <div className="flex w-full justify-between align-middle items-center gap-2">
          <div />
          <div className="flex flex-row gap-4 items-center">
            <div className="flex flex-row flex-nowrap items-center p-2 justify-between bg-white rounded-lg shadow w-full ease-linear transition-all duration-150">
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
                <button className="border p-2 placeholder-slate-300 text-slate-600 bg-white rounded-lg shadow hover:bg-slate-100 w-fit ease-linear transition-all duration-150">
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
                  <th className="align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500">
                    <button onClick={toggleSort}><i className="fa-solid fa-filter" /></button>
                    date
                  </th>
                  <th className="align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500">pay date</th>
                  <th className="align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500">price</th>
                  <th className="align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500">Student</th>
                </tr>
              </thead>
              <tbody>
                {fees.map((fee, id) => (
                  <tr key={id} className={fee.paid ? "bg-white hover:bg-slate-100" : "bg-rose-100"}>
                    <th className="whitespace-nowrap border border-slate-200 text-left align-middle">
                      <span className="font-bold">{moment(fee.date).format("DD-MMMM hh:mm")}</span>
                    </th>
                    <td className="whitespace-nowrap border border-slate-200 text-left align-middle">{moment(fee.pay_date).format("DD-MMMM hh:mm")}</td>
                    <td className="whitespace-nowrap border border-slate-200 text-left align-middle">{fee.total}.00 DA</td>
                    <td className="whitespace-nowrap border border-slate-200 text-left align-middle">{fee.student.user.firstname}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
}
