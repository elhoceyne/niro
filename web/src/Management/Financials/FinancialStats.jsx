import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
	LineChart,
	Line,
	XAxis,
	YAxis,
	CartesianGrid,
	Tooltip,
	Legend,
	PieChart,
	Pie,
	Bar,
	BarChart,
	AreaChart,
	Area,
	ResponsiveContainer,
	ReferenceLine,
	Brush,
	Cell,
} from "recharts";
import {
	ActionButton,
	ChartSkeleton,
	FormErrorBanner,
	SafeBoundary,
} from "@/Components/Resilience";
import { useFinancialStats } from "@/hooks/useFinancials.js";

const PERIOD_OPTIONS = [
	["all", "all the time"],
	["1h", "past 1 hour"],
	["day", "past day"],
	["week", "the last week"],
	["10days", "past 10 days"],
	["month", "the last month"],
];

const GROUPING_OPTIONS = [
	["all", "individually"],
	["1h", "by 1 hour"],
	["day", "by day"],
	["week", "by week"],
	["month", "by month"],
];

const CHART_TOOLTIP_STYLE = {
	backgroundColor: "var(--surface)",
	borderColor: "var(--border)",
	borderRadius: "0.5rem",
	color: "var(--foreground)",
	fontSize: "12px",
};

const AXIS_TICK = { fill: "var(--muted)", fontSize: 11 };

function ChartPanel({ title, headerAction, isLoading, height = "h-72", resetKeys = [], children }) {
  return (
    <div className="flex w-full flex-col gap-4 rounded-lg border border-border bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h6 className="text-sm font-semibold text-foreground">{title}</h6>
        {headerAction}
      </div>
      <SafeBoundary
        variant="section"
        title={`Unable to render ${title}`}
        fallback={<ChartSkeleton height={height} />}
        resetKeys={resetKeys}
      >
        {isLoading ? <ChartSkeleton height={height} /> : children}
      </SafeBoundary>
    </div>
  );
}

export function FinancialStats() {
	const { t } = useTranslation();
	const [chart, setChart] = useState("bar");
	const [period, setPeriod] = useState("all");
	const [grouping, setGrouping] = useState("all");

	const {
		transactions,
		domain,
		checkouts,
		studentsCheckouts,
		studentsFees,
		employee,
		employeesRegister,
		expenses,
		fees,
		isLoading,
		error,
		reload,
	} = useFinancialStats(period, grouping);

	return (
		<div className="flex w-full flex-col gap-8 capitalize">
			{error && !isLoading ? (
				<div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-danger/30 bg-danger/10 p-4">
					<FormErrorBanner message={error} className="border-0 bg-transparent p-0" />
					<ActionButton variant="secondary" onClick={reload}>
						{t("retry")}
					</ActionButton>
				</div>
			) : null}

			<div className="flex w-full flex-col gap-4 rounded-lg border border-border bg-surface p-5">
				<div className="flex flex-wrap items-center justify-between gap-3">
					<h6 className="text-base font-semibold text-foreground">{t("navFinancialStats")}</h6>
					<ActionButton
						type="button"
						variant="secondary"
						onClick={(e) => {
							e.preventDefault();
							setChart((prev) => (prev === "bar" ? "line" : "bar"));
						}}
					>
						Change To {chart === "bar" ? "Line" : "Bar"} Chart
					</ActionButton>
				</div>

				<div className="w-full overflow-x-auto">
					<div className="inline-flex flex-nowrap overflow-hidden rounded-lg border border-border bg-canvas">
						{PERIOD_OPTIONS.map(([val, label]) => (
							<button
								key={val}
								type="button"
								onClick={(e) => {
									e.preventDefault();
									setPeriod(val);
								}}
								className={`whitespace-nowrap px-4 py-2 text-xs font-medium capitalize transition-colors ${
									period === val
										? "bg-primary text-on-primary"
										: "text-foreground hover:bg-surface-elevated"
								}`}
							>
								{label}
							</button>
						))}
					</div>
				</div>

				<div className="w-full overflow-x-auto">
					<div className="inline-flex flex-nowrap overflow-hidden rounded-lg border border-border bg-canvas">
						{GROUPING_OPTIONS.map(([val, label]) => (
							<button
								key={val}
								type="button"
								onClick={(e) => {
									e.preventDefault();
									setGrouping(val);
								}}
								className={`whitespace-nowrap px-4 py-2 text-xs font-medium capitalize transition-colors ${
									grouping === val
										? "bg-primary text-on-primary"
										: "text-foreground hover:bg-surface-elevated"
								}`}
							>
								{label}
							</button>
						))}
					</div>
				</div>

				<SafeBoundary
					variant="section"
					title="Unable to render transactions chart"
					fallback={<ChartSkeleton height="h-80" />}
					resetKeys={[chart, period, grouping]}
				>
					{isLoading ? (
						<ChartSkeleton height="h-80" />
					) : transactions.length === 0 ? (
						<div className="flex h-64 items-center justify-center rounded-lg border border-dashed border-border bg-canvas/50 text-xs text-muted">
							{t("noSeriesYet")}
						</div>
					) : (
						<div className="aspect-square h-auto w-full md:aspect-3/1 xl:aspect-5/2">
							{chart === "bar" ? (
								<ResponsiveContainer>
									<BarChart data={transactions} margin={{ top: 20, bottom: 20, right: 0, left: 0 }}>
										<CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
										<XAxis dataKey="date" tick={AXIS_TICK} padding={{ top: 0, bottom: 0, right: 20, left: 20 }} />
										<YAxis domain={domain} tick={AXIS_TICK} />
										<Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
										<ReferenceLine y={0} stroke="var(--muted)" />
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
										<CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
										<XAxis dataKey="date" tick={AXIS_TICK} padding={{ top: 0, bottom: 0, right: 20, left: 20 }} />
										<YAxis domain={domain} tick={AXIS_TICK} />
										<Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
										<ReferenceLine y={0} stroke="var(--muted)" />
										<Brush dataKey="name" height={30} stroke="#3483eb" />
										<Line
											type="monotone"
											dataKey="total"
											stroke="#06c416"
											strokeWidth={3}
											activeDot={{ r: 8 }}
										/>
									</LineChart>
								</ResponsiveContainer>
							)}
						</div>
					)}
				</SafeBoundary>
			</div>

			<div className="grid w-full grid-cols-1 gap-6 md:grid-cols-3">
				<ChartPanel
					title="Number of Student's Checkouts Paid and Not Paid"
					isLoading={isLoading}
					resetKeys={[period, grouping]}
				>
					<div className="aspect-square h-auto w-full">
						<ResponsiveContainer>
							<PieChart>
								<Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
								<Legend />
								<Pie dataKey="value" data={studentsCheckouts} label />
							</PieChart>
						</ResponsiveContainer>
					</div>
				</ChartPanel>

				<ChartPanel
					title="Number of Student's Fees Paid and Not Paid"
					isLoading={isLoading}
					resetKeys={[period, grouping]}
				>
					<div className="aspect-square h-auto w-full">
						<ResponsiveContainer>
							<PieChart>
								<Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
								<Legend />
								<Pie dataKey="value" data={studentsFees} label />
							</PieChart>
						</ResponsiveContainer>
					</div>
				</ChartPanel>

				<ChartPanel
					title="Budget Allocation for Each Employee"
					isLoading={isLoading}
					resetKeys={[period, grouping]}
				>
					<div className="aspect-square h-auto w-full">
						<ResponsiveContainer>
							<PieChart>
								<Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
								<Legend />
								<Pie dataKey="value" data={employeesRegister} label />
							</PieChart>
						</ResponsiveContainer>
					</div>
				</ChartPanel>
			</div>

			<div className="grid w-full grid-cols-1 gap-6 md:grid-cols-2">
				<ChartPanel
					title="Employee's Daily Budget Expenditure"
					isLoading={isLoading}
					resetKeys={[period, grouping]}
				>
					<div className="aspect-2/1 h-auto w-full">
						<ResponsiveContainer>
							<BarChart data={employee} stackOffset="sign">
								<CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
								<XAxis dataKey="name" tick={AXIS_TICK} padding={{ right: 50, left: 50 }} />
								<YAxis tick={AXIS_TICK} padding={{ top: 50, bottom: 50 }} />
								<Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
								<Legend />
								<ReferenceLine y={0} stroke="var(--muted)" />
								<Bar dataKey="expenses" fill="#f71111" />
								<Bar dataKey="checkouts_paid" name="paid checkouts" stackId="a" fill="#71da00" />
								<Bar dataKey="fees_paid" stackId="b" name="paid inscription fees" fill="#0077ff" />
							</BarChart>
						</ResponsiveContainer>
					</div>
				</ChartPanel>

				<ChartPanel
					title="Daily Student's Checkouts"
					isLoading={isLoading}
					resetKeys={[period, grouping]}
				>
					<div className="aspect-2/1 h-auto w-full">
						<ResponsiveContainer>
							<LineChart data={checkouts}>
								<XAxis dataKey="date" tick={AXIS_TICK} padding={{ left: 50, right: 50 }} />
								<YAxis tick={AXIS_TICK} />
								<CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
								<Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
								<Legend />
								<Line type="monotone" dataKey="total_price" name="Total" stroke="var(--foreground)" />
								<Line type="monotone" dataKey="total_price_paid" name="Paid" stroke="#10b981" />
								<Line type="monotone" dataKey="total_price_not_paid" name="Not Paid" stroke="#ef4444" />
							</LineChart>
						</ResponsiveContainer>
					</div>
				</ChartPanel>

				<ChartPanel
					title="Daily Student's Fees"
					isLoading={isLoading}
					resetKeys={[period, grouping]}
				>
					<div className="aspect-2/1 h-auto w-full">
						<ResponsiveContainer>
							<LineChart data={fees}>
								<XAxis dataKey="date" tick={AXIS_TICK} padding={{ left: 50, right: 50 }} />
								<YAxis tick={AXIS_TICK} />
								<CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
								<Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
								<Legend />
								<Line type="monotone" dataKey="total_price" name="Total" stroke="var(--foreground)" />
								<Line type="monotone" dataKey="total_price_paid" name="Paid" stroke="#10b981" />
								<Line type="monotone" dataKey="total_price_not_paid" name="Not Paid" stroke="#ef4444" />
							</LineChart>
						</ResponsiveContainer>
					</div>
				</ChartPanel>

				<ChartPanel
					title="Daily Expenses"
					isLoading={isLoading}
					resetKeys={[period, grouping]}
				>
					<div className="aspect-2/1 h-auto w-full">
						<ResponsiveContainer>
							<AreaChart data={expenses}>
								<XAxis dataKey="date" tick={AXIS_TICK} padding={{ left: 50, right: 50 }} />
								<YAxis tick={AXIS_TICK} />
								<CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
								<Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
								<Legend />
								<Area type="monotone" dataKey="total_price" name="Total" stroke="var(--foreground)" fill="var(--primary)" fillOpacity={0.12} />
							</AreaChart>
						</ResponsiveContainer>
					</div>
				</ChartPanel>
			</div>
		</div>
	);
}
