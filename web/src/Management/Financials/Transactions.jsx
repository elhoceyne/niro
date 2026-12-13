import { useState } from "react";
import {
	XAxis,
	YAxis,
	CartesianGrid,
	Tooltip,
	Bar,
	BarChart,
	ResponsiveContainer,
	ReferenceLine,
	Brush,
	Cell,
	Line,
	LineChart,
} from "recharts";
import {
	ActionButton,
	ChartSkeleton,
	FormErrorBanner,
	SafeBoundary,
} from "@/Components/Resilience";
import { useTransactions } from "@/hooks/useFinancials.js";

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

export function Transactions() {
	const [chart, setChart] = useState("bar");
	const [period, setPeriod] = useState("all");
	const [grouping, setGrouping] = useState("all");

	const { transactions, domain, isLoading, error, reload } = useTransactions(period, grouping);

	return (
		<div className="flex w-full flex-col gap-4 rounded-xl border border-border bg-surface p-5 shadow-sm">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<h6 className="text-base font-semibold text-foreground">User transactions</h6>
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

			{error && !isLoading ? (
				<div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger/30 bg-danger/10 p-4">
					<FormErrorBanner message={error} className="border-0 bg-transparent p-0" />
					<ActionButton variant="secondary" onClick={reload}>
						Retry
					</ActionButton>
				</div>
			) : null}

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
				) : (
					<div className="aspect-square h-auto w-full md:aspect-4/2">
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
	);
}
