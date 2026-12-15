import { useMemo } from "react";
import moment from "moment";
import { useTranslation } from "react-i18next";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { IconButton } from "@/Components/UI/Primitives";
import { translateMonth } from "@/utils/i18nDynamic.js";

const WEEKDAY_KEYS = [
  { key: "deskCalSun", fallback: "Su" },
  { key: "deskCalMon", fallback: "Mo" },
  { key: "deskCalTue", fallback: "Tu" },
  { key: "deskCalWed", fallback: "We" },
  { key: "deskCalThu", fallback: "Th" },
  { key: "deskCalFri", fallback: "Fr" },
  { key: "deskCalSat", fallback: "Sa" },
];

export function DeskCalendarCard({
  currentMonth,
  selectedDate,
  calendarDays = {},
  onSelectDate,
  onMonthChange,
}) {
  const { t } = useTranslation();

  const todayIso = moment().format("YYYY-MM-DD");
  const todayMonth = todayIso.slice(0, 7);

  const monthMoment = useMemo(() => {
    const parsed = moment(currentMonth, "YYYY-MM", true);
    return parsed.isValid() ? parsed.startOf("month") : moment().startOf("month");
  }, [currentMonth]);

  const monthTitle = useMemo(() => {
    const monthNum = monthMoment.month() + 1;
    return `${translateMonth(monthNum)} ${monthMoment.format("YYYY")}`;
  }, [monthMoment]);

  const cells = useMemo(() => {
    const startOfGrid = monthMoment.clone().startOf("week");
    const endOfMonth = monthMoment.clone().endOf("month");
    const endOfGrid = endOfMonth.clone().endOf("week");

    const list = [];
    const cursor = startOfGrid.clone();
    while (cursor.isSameOrBefore(endOfGrid, "day") && list.length < 42) {
      list.push({
        iso: cursor.format("YYYY-MM-DD"),
        dayNum: cursor.date(),
        inCurrentMonth: cursor.month() === monthMoment.month(),
      });
      cursor.add(1, "day");
    }
    return list;
  }, [monthMoment]);

  const handlePrevMonth = () => {
    const prev = monthMoment.clone().subtract(1, "month").format("YYYY-MM");
    onMonthChange?.(prev);
  };

  const handleNextMonth = () => {
    const next = monthMoment.clone().add(1, "month").format("YYYY-MM");
    onMonthChange?.(next);
  };

  const handleJumpToday = () => {
    if (currentMonth !== todayMonth) {
      onMonthChange?.(todayMonth);
    }
    onSelectDate?.(todayIso);
  };

  return (
    <section
      data-label="desk-calendar-card"
      className="flex shrink-0 flex-col rounded-[20px] border border-md-outline-variant bg-md-surface-lowest p-2.5"
    >
      {/* Header: < Month Year > */}
      <div className="mb-1.5 flex items-center justify-between gap-1">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-md-primary-container text-md-on-primary-container">
            <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <h3 className="font-display font-mono-num truncate text-xs font-semibold text-foreground">
            {monthTitle}
          </h3>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {selectedDate !== todayIso || currentMonth !== todayMonth ? (
            <button
              type="button"
              data-label="desk-cal-today"
              onClick={handleJumpToday}
              className="rounded-full border border-md-outline-variant bg-md-surface-low px-2 py-0.5 text-[10px] font-medium text-primary transition-colors hover:bg-md-primary-container"
            >
              {t("deskToday", { defaultValue: "Today" })}
            </button>
          ) : null}

          <IconButton
            tone="neutral"
            size="sm"
            onClick={handlePrevMonth}
            dataLabel="desk-cal-prev"
            aria-label={t("previous", { defaultValue: "Previous" })}
            title={t("previous", { defaultValue: "Previous" })}
          >
            <ChevronLeft className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
          </IconButton>
          <IconButton
            tone="neutral"
            size="sm"
            onClick={handleNextMonth}
            dataLabel="desk-cal-next"
            aria-label={t("next", { defaultValue: "Next" })}
            title={t("next", { defaultValue: "Next" })}
          >
            <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
          </IconButton>
        </div>
      </div>

      {/* Weekday Header Row */}
      <div className="mb-0.5 grid grid-cols-7 gap-0.5 text-center">
        {WEEKDAY_KEYS.map((wd) => (
          <div
            key={wd.key}
            className="py-0.5 text-[10px] font-medium text-muted"
          >
            {t(wd.key, { defaultValue: wd.fallback })}
          </div>
        ))}
      </div>

      {/* 7x5/6 Square Day Grid */}
      <div className="grid grid-cols-7 gap-0.5">
        {cells.map((cell) => {
          const isSelected = cell.iso === selectedDate;
          const isToday = cell.iso === todayIso;
          const meta = calendarDays?.[cell.iso];
          const hasSessions = Number(meta?.sessions || 0) > 0;
          const hasDawarats = Number(meta?.dawarats || 0) > 0;
          const hasExceptions = Number(meta?.exceptions || 0) > 0;

          return (
            <button
              key={cell.iso}
              type="button"
              onClick={() => onSelectDate?.(cell.iso)}
              data-label={`desk-cal-day-${cell.iso}`}
              aria-label={cell.iso}
              aria-pressed={isSelected}
              className={`font-mono-num relative flex aspect-square max-h-8 w-full flex-col items-center justify-center rounded-full text-[11px] leading-none transition-colors focus-visible:outline-2 focus-visible:outline-primary ${
                isSelected
                  ? "bg-primary font-semibold text-on-primary"
                  : isToday
                    ? "bg-md-primary-container/50 font-semibold text-primary ring-1 ring-primary"
                    : cell.inCurrentMonth
                      ? "text-foreground hover:bg-md-surface-high"
                      : "text-muted/40 hover:bg-md-surface-low"
              }`}
            >
              <span>{cell.dayNum}</span>
              {hasSessions || hasDawarats || hasExceptions ? (
                <span className="mt-0.5 flex items-center justify-center gap-0.5">
                  {hasSessions ? (
                    <span
                      className={`h-1 w-1 rounded-full ${
                        isSelected ? "bg-on-primary" : "bg-primary"
                      }`}
                    />
                  ) : null}
                  {hasDawarats ? (
                    <span
                      className={`h-1 w-1 rounded-full ${
                        isSelected ? "bg-amber-200" : "bg-warning"
                      }`}
                    />
                  ) : null}
                  {hasExceptions ? (
                    <span
                      className={`h-1 w-1 rounded-full ${
                        isSelected ? "bg-red-200" : "bg-danger"
                      }`}
                    />
                  ) : null}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Tiny Legend */}
      <div className="mt-1.5 flex items-center justify-between border-t border-md-outline-variant/60 pt-1 text-[10px] text-muted">
        <span className="inline-flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-primary" />
          <span>{t("deskLegendSessions", { defaultValue: "Sessions" })}</span>
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-warning" />
          <span>{t("dawarat", { defaultValue: "Dawarat" })}</span>
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-1.5 w-1.5 rounded-full bg-danger" />
          <span>{t("deskLegendExceptions", { defaultValue: "Exceptions" })}</span>
        </span>
      </div>
    </section>
  );
}

export default DeskCalendarCard;
