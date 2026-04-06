import { useState } from "react";
import { XAxis, YAxis, CartesianGrid, Tooltip, Bar, BarChart, ResponsiveContainer, ReferenceLine, Brush, Cell, Line, LineChart } from "recharts";
import { useTransactions } from "@/hooks/useFinancials.js";

export function Transactions() {
  const [chart, setChart] = useState("bar");
  const [period, setPeriod] = useState("all");
  const [grouping, setGrouping] = useState("all");

  const { transactions, domain } = useTransactions(period, grouping);

  return (
    <>
      <div className="flex gap-4 flex-row">
        <h6>User transactions</h6>
        <button
          onClick={(e) => { e.preventDefault(); setChart(chart === "bar" ? "line" : "bar"); }}
          className="bg-white hover:bg-slate-50 rounded-lg shadow-lg px-4 py-2"
        >
          Change To {chart === "bar" ? "Line" : "Bar"} Chart
        </button>
      </div>

      <div className="overflow-x-auto w-full">
        <div className="flex flex-nowrap h-full w-fit rounded-lg bg-white">
          {[["all", "all the time"], ["1h", "past 1 hour"], ["day", "past day"], ["week", "the last week"], ["10days", "past 10 days"], ["month", "the last month"]].map(([val, label], i, arr) => (
            <button
              key={val}
              onClick={(e) => { e.preventDefault(); setPeriod(val); }}
              className={`w-fit hover:bg-slate-50 border px-4 py-2 capitalize${i === 0 ? " rounded-l-lg" : ""}${i === arr.length - 1 ? " rounded-r-lg" : ""}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-x-auto w-full">
        <div className="flex flex-nowrap whitespace-nowrap h-full w-fit rounded-lg bg-white">
          {[["all", "individually"], ["1h", "by 1 hour"], ["day", "by day"], ["week", "by week"], ["month", "by month"]].map(([val, label], i, arr) => (
            <button
              key={val}
              onClick={(e) => { e.preventDefault(); setGrouping(val); }}
              className={`w-fit hover:bg-slate-50 border px-4 py-2 capitalize${i === 0 ? " rounded-l-lg" : ""}${i === arr.length - 1 ? " rounded-r-lg" : ""}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="w-full h-auto md:aspect-4/2 aspect-square">
        {chart === "bar" ? (
          <ResponsiveContainer>
            <BarChart data={transactions} margin={{ top: 20, bottom: 20, right: 0, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" padding={{ top: 0, bottom: 0, right: 20, left: 20 }} />
              <YAxis domain={domain} />
              <Tooltip />
              <ReferenceLine y={0} stroke="#000" />
              <Brush dataKey="name" height={30} stroke="#3483eb" />
              <Bar dataKey="total">
                {transactions.map((t, i) => (
                  <Cell key={`cell-${i}`} fill={t.total > 0 ? "#3483eb" : "#f71111"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <ResponsiveContainer>
            <LineChart data={transactions} margin={{ top: 20, bottom: 20, right: 0, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" padding={{ top: 0, bottom: 0, right: 20, left: 20 }} />
              <YAxis domain={domain} />
              <Tooltip />
              <ReferenceLine y={0} stroke="#000" />
              <Brush dataKey="name" height={30} stroke="#3483eb" />
              <Line type="monotone" dataKey="total" stroke="#06c416" strokeWidth={3} activeDot={{ r: 8 }} />
            </LineChart>
          </ResponsiveContainer>
        )}
      </div>
    </>
  );
}
