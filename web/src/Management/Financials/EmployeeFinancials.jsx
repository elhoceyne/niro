import { useState } from "react";
import { EmployeeData } from "./EmployeeData.jsx";
import { useEmployeeFinancials } from "@/hooks/useFinancials.js";

export function EmployeeFinancials() {
  const [search, setSearch] = useState("");
  const employees = useEmployeeFinancials(search);

  return (
    <>
      <div className="flex flex-row justify-between items-center my-4">
        <h4 className="my-2 font-bold">Financials Per Employee</h4>
        <div className="flex flex-row flex-nowrap items-center p-2 justify-between bg-white rounded-lg shadow ease-linear transition-all duration-150">
          <input
            className="focus:outline-none"
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search"
          />
          <i className="fa-solid fa-search" />
        </div>
      </div>
      <div>
        {employees.map((employee, id) => (
          <EmployeeData key={id} employee={employee} />
        ))}
      </div>
    </>
  );
}
