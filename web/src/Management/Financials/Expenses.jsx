import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAtom } from "jotai";
import { toast } from "react-toastify";
import moment from "moment";
import { ReactToPrint } from "@/Components/ReactToPrint";
import { FormModal } from "@/Components/Dropdowns/FormModal";
import { ExpenseForm } from "./ExpenseForm";
import { expensesAtom, useExpenses, useDeleteExpense } from "@/hooks/useFinancials.js";

export function Expenses() {
  const [expense, setExpense] = useState({});
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("created_at");
  const [sortDirection, setSortDirection] = useState("desc");
  const [method, setMethod] = useState("add");
  const [form, setForm] = useState(false);

  const [expenses] = useAtom(expensesAtom);
  const { optimisticExpenses, deleteExpense } = useDeleteExpense();

  useExpenses({ sortBy, sortDirection, search });

  const displayExpenses = optimisticExpenses.length ? optimisticExpenses : expenses;

  const ComponentRef = useRef();

  const showForm = (action, data = {}) => {
    setMethod(action);
    setExpense(data);
    setForm(true);
  };

  const hide = () => setForm(false);

  const toggleSort = () => {
    setSortBy("date");
    setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
  };

  return (
    <>
      {form && (
        <FormModal hide={hide} title="Expense Form">
          <ExpenseForm action={method} data={expense} hide={hide} />
        </FormModal>
      )}

      <h4 className="font-bold">Expenses</h4>
      <div className="flex w-full justify-between align-middle items-center gap-2">
        <div />
        <div className="flex flex-row gap-4 items-center">
          <div className="flex flex-row flex-nowrap items-center justify-between p-2 bg-canvas rounded-lg shadow w-full ease-linear transition-all duration-150">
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

      <div className="hidden">
        <table className="w-full border-collapse" ref={ComponentRef}>
          <thead className="sticky top-0 whitespace-nowrap">
            <tr>
              <th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">date</th>
              <th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">type</th>
              <th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">description</th>
              <th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">Amount</th>
              <th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">User</th>
            </tr>
          </thead>
          <tbody>
            {displayExpenses.map((exp, id) => (
              <tr key={id} className="bg-canvas bg-surface">
                <th className="whitespace-nowrap  border-accent text-left align-middle">
                  <span className="font-bold">{moment(exp.date).format("DD-MMMM hh:mm")}</span>
                </th>
                <td className="whitespace-nowrap  border-accent text-left align-middle">{exp.type}</td>
                <td className="whitespace-nowrap  border-accent text-left align-middle">{exp.description}</td>
                <td className="whitespace-nowrap  border-accent text-left align-middle">{exp.total}.00 DA</td>
                <td className="whitespace-nowrap  border-accent text-left align-middle">{exp.user.firstname}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="break-words my-4 w-full shadow-lg h-fit overflow-auto border-0">
        <div className="w-full">
          <table className="w-full border-collapse">
            <thead className="sticky top-0 whitespace-nowrap">
              <tr>
                <th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">
                  <button onClick={toggleSort}><i className="fa-solid fa-filter" /></button>
                  date
                </th>
                <th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">type</th>
                <th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">description</th>
                <th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">Amount</th>
                <th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">User</th>
                <th className="uppercase font-semibold flex justify-around transition-all duration-150 bg-primary text-foreground bg-primary">
                  <Link className="w-full ease-linear" role="button" onClick={(e) => { e.preventDefault(); showForm("add"); }}>
                    Add <i className="fa-solid fa-plus" />
                  </Link>
                </th>
              </tr>
            </thead>
            <tbody>
              {displayExpenses.map((exp, id) => (
                <tr key={id} className="bg-canvas bg-surface">
                  <th className="whitespace-nowrap  border-accent text-left align-middle">
                    <span className="font-bold">{moment(exp.date).format("DD-MMMM hh:mm")}</span>
                  </th>
                  <td className="whitespace-nowrap  border-accent text-left align-middle">{exp.type}</td>
                  <td className="whitespace-nowrap  border-accent text-left align-middle">{exp.description}</td>
                  <td className="whitespace-nowrap  border-accent text-left align-middle">{exp.total}.00 DA</td>
                  <td className="whitespace-nowrap  border-accent text-left align-middle">{exp.user.firstname}</td>
                  <td className="whitespace-nowrap  border-accent text-left items-center flex justify-evenly gap-2">
                    <Link
                      role="button"
                      onClick={(e) => { e.preventDefault(); showForm("edit", exp); }}
                      className="hover:text-warning transition duration-150 ease-in-out bg-canvas rounded-lg shadow-md hover:shadow-lg w-8 h-8 text-center"
                    >
                      <i className="fa-solid fa-pen-to-square" />
                    </Link>
                    <Link
                      role="button"
                      onClick={() => deleteExpense(exp.id)}
                      className="text-danger transition duration-150 ease-in-out bg-canvas rounded-lg shadow-md hover:shadow-lg w-8 h-8 text-center"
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
    </>
  );
}
