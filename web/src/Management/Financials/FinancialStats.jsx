import { useState } from "react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, PieChart, Pie, Bar, BarChart, AreaChart, Area, ResponsiveContainer, ReferenceLine, Brush, Cell } from "recharts";
import { useFinancialStats } from "@/hooks/useFinancials.js";

export function FinancialStats() {
  const [chart, setChart] = useState("bar");
  const [period, setPeriod] = useState("all");
  const [grouping, setGrouping] = useState("all");

  const { transactions, domain, checkouts, studentsCheckouts, studentsFees, employee, employeesRegister, expenses, fees } = useFinancialStats(period, grouping);

  return (
    <div className="w-full flex flex-col capitalize gap-12">
      <div className="flex p-4 flex-col bg-canvas shadow-lg rounded-lg gap-4 w-full justify-between h-auto">
        <div className="flex gap-4 flex-row">
          <h6>User transactions</h6>
          <button
            onClick={(e) => { e.preventDefault(); setChart(chart === "bar" ? "line" : "bar"); }}
            className="bg-canvas hover:bg-canvas rounded-lg shadow-lg px-4 py-2"
          >
            Change To {chart === "bar" ? "Line" : "Bar"} Chart
          </button>
        </div>

        <div className="overflow-x-auto w-full">
          <div className="flex flex-nowrap h-full w-fit rounded-lg bg-canvas">
            {[["all", "all the time"], ["1h", "past 1 hour"], ["day", "past day"], ["week", "the last week"], ["10days", "past 10 days"], ["month", "the last month"]].map(([val, label], i, arr) => (
              <button key={val} onClick={(e) => { e.preventDefault(); setPeriod(val); }}
                className={`w-fit hover:bg-canvas  px-4 py-2 capitalize${i === 0 ? " rounded-l-lg" : ""}${i === arr.length - 1 ? " rounded-r-lg" : ""}`}>
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto w-full">
          <div className="flex flex-nowrap whitespace-nowrap h-full w-fit rounded-lg bg-canvas">
            {[["all", "individually"], ["1h", "by 1 hour"], ["day", "by day"], ["week", "by week"], ["month", "by month"]].map(([val, label], i, arr) => (
              <button key={val} onClick={(e) => { e.preventDefault(); setGrouping(val); }}
                className={`w-fit hover:bg-canvas  px-4 py-2 capitalize${i === 0 ? " rounded-l-lg" : ""}${i === arr.length - 1 ? " rounded-r-lg" : ""}`}>
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="w-full h-auto xl:aspect-5/2 md:aspect-3/1 aspect-square">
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
                  {transactions.map((t, i) => <Cell key={`cell-${i}`} fill={t.total > 0 ? "#3483eb" : "#f71111"} />)}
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
      </div>

      <div className="w-full flex gap-12 md:flex-row flex-col justify-center items-center">
        <div className="flex w-full gap-4 flex-col h-auto aspect-square bg-canvas shadow-lg rounded-lg p-4">
          <h6>Number of Student's Checkouts Paid and Not Paid</h6>
          <ResponsiveContainer><PieChart><Tooltip /><Legend /><Pie dataKey="value" data={studentsCheckouts} label /></PieChart></ResponsiveContainer>
        </div>
        <div className="flex w-full gap-4 flex-col h-auto aspect-square bg-canvas shadow-lg rounded-lg p-4">
          <h6>Number of Student's Fees Paid and Not Paid</h6>
          <ResponsiveContainer><PieChart><Tooltip /><Legend /><Pie dataKey="value" data={studentsFees} label /></PieChart></ResponsiveContainer>
        </div>
        <div className="flex w-full gap-4 flex-col h-auto aspect-square bg-canvas shadow-lg rounded-lg p-4">
          <h6>Budget Allocation for Each Employee</h6>
          <ResponsiveContainer><PieChart><Tooltip /><Legend /><Pie dataKey="value" data={employeesRegister} label /></PieChart></ResponsiveContainer>
        </div>
      </div>

      <div className="w-full grid md:grid-cols-2 gap-12 grid-cols-1 justify-center items-center">
        <div className="flex w-full gap-4 flex-col h-auto aspect-2/1 bg-canvas shadow-lg rounded-lg p-4">
          <h6>Employee's Daily Budget Expenditure</h6>
          <ResponsiveContainer>
            <BarChart data={employee} stackOffset="sign">
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="name" padding={{ right: 50, left: 50 }} />
              <YAxis padding={{ top: 50, bottom: 50 }} />
              <Tooltip /><Legend />
              <ReferenceLine y={0} stroke="#000" />
              <Bar dataKey="expenses" fill="#f71111" />
              <Bar dataKey="checkouts_paid" name="paid checkouts" stackId="a" fill="#71da00" />
              <Bar dataKey="fees_paid" stackId="b" name="paid inscription fees" fill="#0077ff" />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="flex w-full gap-4 flex-col h-auto aspect-2/1 bg-canvas shadow-lg rounded-lg p-4">
          <h6>Daily Student's Checkouts</h6>
          <ResponsiveContainer>
            <LineChart data={checkouts}>
              <XAxis dataKey="date" padding={{ left: 50, right: 50 }} /><YAxis />
              <CartesianGrid strokeDasharray="3 3" /><Tooltip /><Legend />
              <Line type="monotone" dataKey="total_price" name="Total" stroke="black" />
              <Line type="monotone" dataKey="total_price_paid" name="Paid" stroke="green" />
              <Line type="monotone" dataKey="total_price_not_paid" name="Not Paid" stroke="red" />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div className="flex w-full gap-4 flex-col h-auto aspect-2/1 bg-canvas shadow-lg rounded-lg p-4">
          <h6>Daily Student's Fees</h6>
          <ResponsiveContainer>
            <LineChart data={fees}>
              <XAxis dataKey="date" padding={{ left: 50, right: 50 }} /><YAxis />
              <CartesianGrid strokeDasharray="3 3" /><Tooltip /><Legend />
              <Line type="monotone" dataKey="total_price" name="Total" stroke="black" />
              <Line type="monotone" dataKey="total_price_paid" name="Paid" stroke="green" />
              <Line type="monotone" dataKey="total_price_not_paid" name="Not Paid" stroke="red" />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div className="flex w-full gap-4 flex-col h-auto aspect-2/1 bg-canvas shadow-lg rounded-lg p-4">
          <h6>Daily Expenses</h6>
          <ResponsiveContainer>
            <AreaChart data={expenses}>
              <XAxis dataKey="date" padding={{ left: 50, right: 50 }} /><YAxis />
              <CartesianGrid strokeDasharray="3 3" /><Tooltip /><Legend />
              <Area type="monotone" dataKey="total_price" name="Total" stroke="black" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
