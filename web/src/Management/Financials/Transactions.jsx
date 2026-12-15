import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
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

const CHART_TOOLTIP_STYLE = {
  backgroundColor: "var(--md-surface-lowest)",
  borderColor: "var(--md-outline-variant)",
  borderRadius: "1rem",
  color: "var(--foreground)",
  fontSize: "12px",
};

const AXIS_TICK = { fill: "var(--muted)", fontSize: 11 };

export function Transactions() {
  const { t } = useTranslation();
  const [chart, setChart] = useState("bar");
  const [period, setPeriod] = useState("all");
  const [grouping, setGrouping] = useState("all");

  const periodItems = useMemo(
    () => [
      { id: "all", label: t("periodAllTime") },
      { id: "1h", label: t("periodPastHour") },
      { id: "day", label: t("periodPastDay") },
      { id: "week", label: t("periodLastWeek") },
      { id: "10days", label: t("periodPast10Days") },
      { id: "month", label: t("periodLastMonth") },
    ],
    [t],
  );

  const groupingItems = useMemo(
    () => [
      { id: "all", label: t("groupIndividually") },
      { id: "1h", label: t("groupByHour") },
      { id: "day", label: t("groupByDay") },
      { id: "week", label: t("groupByWeek") },
      { id: "month", label: t("groupByMonth") },
    ],
    [t],
  );

  const chartItems = useMemo(
    () => [
      { id: "bar", label: t("barChart"), icon: BarChart3 },
      { id: "line", label: t("lineChart"), icon: LineChartIcon },
    ],
    [t],
  );

  const { transactions, domain, isLoading, error, reload } = useTransactions(
    period,
    grouping,
  );

  return (
    <SafeBoundary title={t("unableToLoadTransactions")} onReset={reload}>
      <div className="flex w-full flex-col gap-5">
        <SectionHeader
          title={t("userTransactionsTitle")}
          subtitle={t("userTransactionsSubtitle")}
          action={
            <SegmentedTabs
              items={chartItems}
              activeId={chart}
              onChange={setChart}
            />
          }
        />

        <div className="flex w-full flex-col gap-4 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-sm font-semibold text-foreground">
                {t("transactionVolume")}
              </h2>
              <p className="mt-0.5 text-xs text-muted">
                {isLoading
                  ? t("loadingTransactionEntries")
                  : transactions.length === 1
                    ? t("entriesInRangeOne", { count: transactions.length })
                    : t("entriesInRangeMany", { count: transactions.length })}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-end gap-4 border-y border-md-outline-variant/70 py-3">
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

          {error && !isLoading ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-danger/30 bg-danger/10 p-4">
              <FormErrorBanner
                message={error}
                className="flex-1 border-0 bg-transparent p-0"
              />
              <ActionButton variant="secondary" size="sm" onClick={reload}>
                {t("retry")}
              </ActionButton>
            </div>
          ) : null}

          <SafeBoundary
            variant="section"
            title={t("unableToRenderTransactionsChart")}
            fallback={<ChartSkeleton height="h-80 sm:h-96" />}
            resetKeys={[chart, period, grouping]}
          >
            {isLoading ? (
              <ChartSkeleton height="h-80 sm:h-96" />
            ) : error && transactions.length === 0 ? null : transactions.length === 0 ? (
              <EmptyState
                title={t("noTransactionsRecorded")}
                description={t("noTransactionsMatch")}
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
                      <Bar dataKey="total" name={t("total")} radius={[4, 4, 0, 0]}>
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
                        name={t("total")}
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
