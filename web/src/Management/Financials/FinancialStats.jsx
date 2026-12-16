import { useMemo, useState } from "react";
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
import { SectionHeader, SegmentedTabs } from "@/Components/UI/Primitives";
import { useFinancialStats } from "@/hooks/useFinancials.js";
import { translateStatus } from "@/utils/i18nDynamic.js";

const CHART_TOOLTIP_STYLE = {
	backgroundColor: "var(--md-surface-lowest)",
	borderColor: "var(--md-outline-variant)",
	borderRadius: "1rem",
	color: "var(--foreground)",
	fontSize: "12px",
};

const AXIS_TICK = { fill: "var(--muted)", fontSize: 11 };

function ChartPanel({ title, headerAction, isLoading, height = "h-72", resetKeys = [], children }) {
  const { t } = useTranslation();
  return (
    <div className="flex w-full flex-col gap-4 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-display text-sm font-semibold text-foreground">{title}</h2>
        {headerAction}
      </div>
      <SafeBoundary
        variant="section"
        title={t("unableToRenderSection", { title })}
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

	const periodItems = useMemo(
		() => [
			{ id: "all", label: t("periodAllTime"), dataLabel: "stats-period-all" },
			{ id: "1h", label: t("periodPastHour"), dataLabel: "stats-period-1h" },
			{ id: "day", label: t("periodPastDay"), dataLabel: "stats-period-day" },
			{ id: "week", label: t("periodLastWeek"), dataLabel: "stats-period-week" },
			{ id: "10days", label: t("periodPast10Days"), dataLabel: "stats-period-10days" },
			{ id: "month", label: t("periodLastMonth"), dataLabel: "stats-period-month" },
		],
		[t]
	);

	const groupingItems = useMemo(
		() => [
			{ id: "all", label: t("groupIndividually"), dataLabel: "stats-group-all" },
			{ id: "1h", label: t("groupBy1Hour"), dataLabel: "stats-group-1h" },
			{ id: "day", label: t("groupByDay"), dataLabel: "stats-group-day" },
			{ id: "week", label: t("groupByWeek"), dataLabel: "stats-group-week" },
			{ id: "month", label: t("groupByMonth"), dataLabel: "stats-group-month" },
		],
		[t]
	);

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

	const localizedStudentsCheckouts = useMemo(
		() =>
			studentsCheckouts.map((item) => ({
				...item,
				name:
					item.name?.toLowerCase() === "paid"
						? translateStatus("paid")
						: item.name?.toLowerCase() === "not paid"
							? t("notPaid")
							: item.name,
			})),
		[studentsCheckouts, t]
	);

	const localizedStudentsFees = useMemo(
		() =>
			studentsFees.map((item) => ({
				...item,
				name:
					item.name?.toLowerCase() === "paid"
						? translateStatus("paid")
						: item.name?.toLowerCase() === "not paid"
							? t("notPaid")
							: item.name,
			})),
		[studentsFees, t]
	);

	return (
		<div className="flex w-full flex-col gap-6">
			<SectionHeader
				title={t("navFinancialStats")}
				action={
					<ActionButton
						type="button"
						variant="secondary"
						size="sm"
						dataLabel="stats-chart-toggle"
						onClick={(e) => {
							e.preventDefault();
							setChart((prev) => (prev === "bar" ? "line" : "bar"));
						}}
					>
						<i
							className={`fa-solid ${chart === "bar" ? "fa-chart-line" : "fa-chart-column"} text-xs leading-none`}
							aria-hidden="true"
						/>
						<span>{chart === "bar" ? t("switchToLineChart") : t("switchToBarChart")}</span>
					</ActionButton>
				}
			/>

			{error && !isLoading ? (
				<div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-danger/30 bg-danger/10 px-4 py-3">
					<FormErrorBanner message={error} className="flex-1 border-0 bg-transparent p-0" />
					<ActionButton variant="secondary" size="sm" dataLabel="stats-retry-btn" onClick={reload}>
						{t("retry")}
					</ActionButton>
				</div>
			) : null}

			<div className="flex w-full flex-col gap-4 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5">
				<div className="flex flex-wrap items-end gap-4 border-b border-md-outline-variant/70 pb-3">
					<div className="flex max-w-full flex-col gap-1.5">
						<span className="text-xs font-medium text-muted">{t("timeRange")}</span>
						<SegmentedTabs
							items={periodItems}
							activeId={period}
							onChange={setPeriod}
							className="max-w-full"
						/>
					</div>
					<div className="flex max-w-full flex-col gap-1.5">
						<span className="text-xs font-medium text-muted">{t("groupBy")}</span>
						<SegmentedTabs
							items={groupingItems}
							activeId={grouping}
							onChange={setGrouping}
							className="max-w-full"
						/>
					</div>
				</div>

				<SafeBoundary
					variant="section"
					title={t("unableToRenderTransactionsChart")}
					fallback={<ChartSkeleton height="h-80" />}
					resetKeys={[chart, period, grouping]}
				>
					{isLoading ? (
						<ChartSkeleton height="h-80" />
					) : transactions.length === 0 ? (
						<div className="flex h-80 items-center justify-center text-xs text-muted">
							{t("noSeriesYet")}
						</div>
					) : (
						<div className="aspect-square h-auto w-full md:aspect-3/1 xl:aspect-5/2">
							{chart === "bar" ? (
								<ResponsiveContainer>
									<BarChart data={transactions} margin={{ top: 20, bottom: 20, right: 0, left: 0 }}>
										<CartesianGrid strokeDasharray="3 3" stroke="var(--md-outline-variant)" />
										<XAxis dataKey="date" tick={AXIS_TICK} padding={{ top: 0, bottom: 0, right: 20, left: 20 }} />
										<YAxis domain={domain} tick={AXIS_TICK} />
										<Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
										<ReferenceLine y={0} stroke="var(--border-strong)" />
										<Brush dataKey="name" height={28} stroke="var(--primary)" fill="var(--md-surface-container)" />
										<Bar dataKey="total" name={t("total")} radius={[4, 4, 0, 0]}>
											{transactions.map((tx, i) => (
												<Cell key={`cell-${i}`} fill={tx.total > 0 ? "var(--primary)" : "var(--danger)"} />
											))}
										</Bar>
									</BarChart>
								</ResponsiveContainer>
							) : (
								<ResponsiveContainer>
									<LineChart data={transactions} margin={{ top: 20, bottom: 20, right: 0, left: 0 }}>
										<CartesianGrid strokeDasharray="3 3" stroke="var(--md-outline-variant)" />
										<XAxis dataKey="date" tick={AXIS_TICK} padding={{ top: 0, bottom: 0, right: 20, left: 20 }} />
										<YAxis domain={domain} tick={AXIS_TICK} />
										<Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
										<ReferenceLine y={0} stroke="var(--border-strong)" />
										<Brush dataKey="name" height={28} stroke="var(--primary)" fill="var(--md-surface-container)" />
										<Line
											type="monotone"
											dataKey="total"
											name={t("total")}
											stroke="var(--success)"
											strokeWidth={2.5}
											activeDot={{ r: 6 }}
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
					title={t("chartStudentCheckoutsPaidVsUnpaid")}
					isLoading={isLoading}
					resetKeys={[period, grouping]}
				>
					<div className="aspect-square h-auto w-full">
						<ResponsiveContainer>
							<PieChart>
								<Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
								<Legend />
								<Pie dataKey="value" data={localizedStudentsCheckouts} label />
							</PieChart>
						</ResponsiveContainer>
					</div>
				</ChartPanel>

				<ChartPanel
					title={t("chartStudentFeesPaidVsUnpaid")}
					isLoading={isLoading}
					resetKeys={[period, grouping]}
				>
					<div className="aspect-square h-auto w-full">
						<ResponsiveContainer>
							<PieChart>
								<Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
								<Legend />
								<Pie dataKey="value" data={localizedStudentsFees} label />
							</PieChart>
						</ResponsiveContainer>
					</div>
				</ChartPanel>

				<ChartPanel
					title={t("chartBudgetAllocationPerEmployee")}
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
					title={t("chartEmployeeDailyBudgetExpenditure")}
					isLoading={isLoading}
					height="h-64"
					resetKeys={[period, grouping]}
				>
					<div className="aspect-2/1 h-auto w-full">
						<ResponsiveContainer>
							<BarChart data={employee} stackOffset="sign">
								<CartesianGrid strokeDasharray="3 3" stroke="var(--md-outline-variant)" />
								<XAxis dataKey="name" tick={AXIS_TICK} padding={{ right: 50, left: 50 }} />
								<YAxis tick={AXIS_TICK} padding={{ top: 50, bottom: 50 }} />
								<Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
								<Legend />
								<ReferenceLine y={0} stroke="var(--border-strong)" />
								<Bar dataKey="expenses" name={t("expensesTitle")} fill="var(--danger)" />
								<Bar dataKey="checkouts_paid" name={t("paidCheckouts")} stackId="a" fill="var(--success)" />
								<Bar dataKey="fees_paid" stackId="b" name={t("paidInscriptionFees")} fill="var(--primary)" />
							</BarChart>
						</ResponsiveContainer>
					</div>
				</ChartPanel>

				<ChartPanel
					title={t("chartDailyStudentCheckouts")}
					isLoading={isLoading}
					height="h-64"
					resetKeys={[period, grouping]}
				>
					<div className="aspect-2/1 h-auto w-full">
						<ResponsiveContainer>
							<LineChart data={checkouts}>
								<XAxis dataKey="date" tick={AXIS_TICK} padding={{ left: 50, right: 50 }} />
								<YAxis tick={AXIS_TICK} />
								<CartesianGrid strokeDasharray="3 3" stroke="var(--md-outline-variant)" />
								<Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
								<Legend />
								<Line type="monotone" dataKey="total_price" name={t("total")} stroke="var(--foreground)" />
								<Line type="monotone" dataKey="total_price_paid" name={t("statusPaid")} stroke="var(--success)" />
								<Line type="monotone" dataKey="total_price_not_paid" name={t("notPaid")} stroke="var(--danger)" />
							</LineChart>
						</ResponsiveContainer>
					</div>
				</ChartPanel>

				<ChartPanel
					title={t("chartDailyStudentFees")}
					isLoading={isLoading}
					height="h-64"
					resetKeys={[period, grouping]}
				>
					<div className="aspect-2/1 h-auto w-full">
						<ResponsiveContainer>
							<LineChart data={fees}>
								<XAxis dataKey="date" tick={AXIS_TICK} padding={{ left: 50, right: 50 }} />
								<YAxis tick={AXIS_TICK} />
								<CartesianGrid strokeDasharray="3 3" stroke="var(--md-outline-variant)" />
								<Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
								<Legend />
								<Line type="monotone" dataKey="total_price" name={t("total")} stroke="var(--foreground)" />
								<Line type="monotone" dataKey="total_price_paid" name={t("statusPaid")} stroke="var(--success)" />
								<Line type="monotone" dataKey="total_price_not_paid" name={t("notPaid")} stroke="var(--danger)" />
							</LineChart>
						</ResponsiveContainer>
					</div>
				</ChartPanel>

				<ChartPanel
					title={t("chartDailyExpenses")}
					isLoading={isLoading}
					height="h-64"
					resetKeys={[period, grouping]}
				>
					<div className="aspect-2/1 h-auto w-full">
						<ResponsiveContainer>
							<AreaChart data={expenses}>
								<XAxis dataKey="date" tick={AXIS_TICK} padding={{ left: 50, right: 50 }} />
								<YAxis tick={AXIS_TICK} />
								<CartesianGrid strokeDasharray="3 3" stroke="var(--md-outline-variant)" />
								<Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
								<Legend />
								<Area type="monotone" dataKey="total_price" name={t("total")} stroke="var(--foreground)" fill="var(--primary)" fillOpacity={0.12} />
							</AreaChart>
						</ResponsiveContainer>
					</div>
				</ChartPanel>
			</div>
		</div>
	);
}
