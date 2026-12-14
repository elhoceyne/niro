import { useState } from "react";
import { BarChart3, LineChart as LineChartIcon } from "lucide-react";
import {
  Bar,
  BarChart,
  Brush,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ActionButton,
  ChartSkeleton,
  FormErrorBanner,
  SafeBoundary,
} from "@/Components/Resilience";
import {
  EmptyState,
  SectionHeader,
  SegmentedTabs,
} from "@/Components/UI/Primitives";
import { useTransactions } from "@/hooks/useFinancials.js";

const PERIOD_ITEMS = [
  { id: "all", label: "All time" },
  { id: "1h", label: "Past 1 hour" },
  { id: "day", label: "Past day" },
  { id: "week", label: "Last week" },
  { id: "10days", label: "Past 10 days" },
  { id: "month", label: "Last month" },
];

const GROUPING_ITEMS = [
  { id: "all", label: "Individually" },
  { id: "1h", label: "By hour" },
  { id: "day", label: "By day" },
  { id: "week", label: "By week" },
  { id: "month", label: "By month" },
];

const CHART_ITEMS = [
  { id: "bar", label: "Bar chart", icon: BarChart3 },
  { id: "line", label: "Line chart", icon: LineChartIcon },
];

const CHART_TOOLTIP_STYLE = {
  backgroundColor: "var(--md-surface-lowest)",
  borderColor: "var(--md-outline-variant)",
  borderRadius: "1rem",
  color: "var(--foreground)",
  fontSize: "12px",
};

const AXIS_TICK = { fill: "var(--muted)", fontSize: 11 };

export function Transactions() {
  const [chart, setChart] = useState("bar");
  const [period, setPeriod] = useState("all");
  const [grouping, setGrouping] = useState("all");

  const { transactions, domain, isLoading, error, reload } = useTransactions(
    period,
    grouping,
  );

  return (
    <SafeBoundary title="Unable to load transactions" onReset={reload}>
      <div className="flex w-full flex-col gap-5">
        <SectionHeader
          title="User transactions"
          subtitle="Track cash flow across selected time ranges and aggregation intervals."
          action={
            <SegmentedTabs
              items={CHART_ITEMS}
              activeId={chart}
              onChange={setChart}
            />
          }
        />

        <div className="flex w-full flex-col gap-4 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-sm font-semibold text-foreground">
                Transaction volume
              </h2>
              <p className="mt-0.5 text-xs text-muted">
                {isLoading
                  ? "Loading transaction entries..."
                  : `${transactions.length} ${
                      transactions.length === 1 ? "entry" : "entries"
                    } in selected range`}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-4 border-y border-md-outline-variant/70 py-3">
            <div className="flex max-w-full flex-col gap-1.5">
              <span className="text-xs font-medium text-muted">Time range</span>
              <SegmentedTabs
                items={PERIOD_ITEMS}
                activeId={period}
                onChange={setPeriod}
                className="max-w-full"
              />
            </div>

            <div className="flex max-w-full flex-col gap-1.5">
              <span className="text-xs font-medium text-muted">Group by</span>
              <SegmentedTabs
                items={GROUPING_ITEMS}
                activeId={grouping}
                onChange={setGrouping}
                className="max-w-full"
              />
            </div>
          </div>

          {error && !isLoading ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-danger/30 bg-danger/10 p-4">
              <FormErrorBanner
                message={error}
                className="flex-1 border-0 bg-transparent p-0"
              />
              <ActionButton variant="secondary" size="sm" onClick={reload}>
                Retry
              </ActionButton>
            </div>
          ) : null}

          <SafeBoundary
            variant="section"
            title="Unable to render transactions chart"
            fallback={<ChartSkeleton height="h-80 sm:h-96" />}
            resetKeys={[chart, period, grouping]}
          >
            {isLoading ? (
              <ChartSkeleton height="h-80 sm:h-96" />
            ) : error && transactions.length === 0 ? null : transactions.length === 0 ? (
              <EmptyState
                title="No transactions recorded"
                description="No transactions match the selected time range and grouping."
                className="flex h-80 flex-col items-center justify-center border-0 bg-transparent sm:h-96"
              />
            ) : (
              <div className="h-80 w-full sm:h-96">
                {chart === "bar" ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={transactions}
                      margin={{ top: 16, bottom: 16, right: 8, left: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="var(--md-outline-variant)"
                        strokeOpacity={0.7}
                      />
                      <XAxis
                        dataKey="date"
                        tick={AXIS_TICK}
                        stroke="var(--md-outline-variant)"
                        tickLine={false}
                        padding={{ left: 16, right: 16 }}
                      />
                      <YAxis
                        domain={domain}
                        tick={AXIS_TICK}
                        stroke="var(--md-outline-variant)"
                        tickLine={false}
                        width={56}
                      />
                      <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                      <ReferenceLine y={0} stroke="var(--border-strong)" />
                      <Brush
                        dataKey="date"
                        height={28}
                        stroke="var(--primary)"
                        fill="var(--md-surface-container)"
                      />
                      <Bar dataKey="total" radius={[4, 4, 0, 0]}>
                        {transactions.map((tx, i) => (
                          <Cell
                            key={`cell-${i}`}
                            fill={
                              Number(tx.total) >= 0
                                ? "var(--primary)"
                                : "var(--danger)"
                            }
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={transactions}
                      margin={{ top: 16, bottom: 16, right: 8, left: 0 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="var(--md-outline-variant)"
                        strokeOpacity={0.7}
                      />
                      <XAxis
                        dataKey="date"
                        tick={AXIS_TICK}
                        stroke="var(--md-outline-variant)"
                        tickLine={false}
                        padding={{ left: 16, right: 16 }}
                      />
                      <YAxis
                        domain={domain}
                        tick={AXIS_TICK}
                        stroke="var(--md-outline-variant)"
                        tickLine={false}
                        width={56}
                      />
                      <Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
                      <ReferenceLine y={0} stroke="var(--border-strong)" />
                      <Brush
                        dataKey="date"
                        height={28}
                        stroke="var(--primary)"
                        fill="var(--md-surface-container)"
                      />
                      <Line
                        type="monotone"
                        dataKey="total"
                        stroke="var(--success)"
                        strokeWidth={2.5}
                        dot={{ r: 3, fill: "var(--success)" }}
                        activeDot={{ r: 6 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                )}
              </div>
            )}
          </SafeBoundary>
        </div>
      </div>
    </SafeBoundary>
  );
}
