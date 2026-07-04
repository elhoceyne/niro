import { useEffect, useState } from "react";
import moment from "moment";
import { Loading } from "@/Components/Loaders/Loading";
import { useExpenseMutation } from "@/hooks/useFinancials.js";

export function ExpenseForm({ action, data, hide }) {
  const [type, setType] = useState("");
  const [description, setDescription] = useState("");
  const [total, setTotal] = useState();

  const { dispatch, isPending } = useExpenseMutation(action, hide);

  useEffect(() => {
    if (action === "edit") {
      setType(data.type);
      setTotal(data.total);
      setDescription(data.description);
    }
  }, []);

  const submit = () => {
    dispatch({ type, total, description, date: moment().format("YYYY-MM-DD") });
  };

  return (
    <div className="flex-auto p-4">
      <form>
        <div className="flex flex-wrap">
          <div className="w-full my-2">
            <label className="block uppercase text-foreground font-bold">Amount</label>
            <input
              type="number"
              onWheel={(e) => e.target.blur()}
              className="my-2 p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
              placeholder="Amount"
              onChange={(e) => setTotal(e.target.value)}
              value={total}
            />
          </div>
          <div className="w-full my-2">
            <label className="block uppercase text-foreground font-bold">Type</label>
            <input
              type="text"
              className="my-2 p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
              placeholder="Type"
              onChange={(e) => setType(e.target.value)}
              value={type}
            />
          </div>
          <div className="w-full my-2">
            <label className="block uppercase text-foreground font-bold">description</label>
            <textarea
              className="my-2 p-2 placeholder-primaryGray-300 text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
        </div>
        <div className="flex justify-center w-full my-4">
          <button
            className="w-full px-4 py-2 items-center text-foreground bg-primary bg-primary font-bold uppercase rounded-lg shadow hover:shadow-md outline-none focus:outline-none ease-linear transition-all duration-150"
            type="button"
            onClick={submit}
            disabled={isPending}
          >
            {isPending && <Loading width="20px" height="20px" color="white" weight="2px" />}
            Save
          </button>
        </div>
      </form>
    </div>
  );
}
