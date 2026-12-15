import React from "react";
import { useTranslation } from "react-i18next";
import { ActionButton } from "@/Components/Resilience/ActionButton";
import { FormErrorBanner } from "@/Components/Resilience/FormFieldError";
import {
  EmptyState,
  SearchInput,
  TablePagination,
} from "@/Components/UI/Primitives";

const ROW_TONES = {
  default: "bg-md-surface-lowest hover:bg-md-surface-low",
  selected: "bg-md-primary-container/50 hover:bg-md-primary-container/75",
  danger: "bg-danger/10 hover:bg-danger/15",
  warning: "bg-warning/10 hover:bg-warning/15",
  success: "bg-success/10 hover:bg-success/15",
  group: "bg-md-surface-container font-semibold hover:bg-md-surface-high",
};

const SKELETON_WIDTHS = ["w-3/4", "w-5/6", "w-2/3", "w-4/5", "w-1/2"];

function resolveAlignClass(col) {
  if (col.type === "actions") return col.align === "start" ? "text-start" : "text-end";
  if (col.align === "end") return "text-end";
  if (col.align === "center") return "text-center";
  return "text-start";
}

function getCellValue(col, row, rowIdx, group) {
  if (typeof col.render === "function") {
    return col.render(row, rowIdx, group);
  }
  if (typeof col.accessor === "function") {
    return col.accessor(row, rowIdx, group);
  }
  if (typeof col.accessor === "string" && row) {
    return row[col.accessor];
  }
  if (row && col.key && col.key in row) {
    return row[col.key];
  }
  return null;
}

export function DataTable({
  title,
  subtitle,
  headerActions,
  toolbar,
  footer,
  search,
  onSearchChange,
  searchPlaceholder,
  searchId,
  error,
  onRetry,
  retryLabel,
  columns = [],
  data = [],
  groups,
  rowKey,
  getRowTone,
  getRowClassName,
  onRowClick,
  sortBy,
  sortDirection = "asc",
  onSort,
  loading = false,
  skeletonRows = 5,
  emptyMessage,
  emptyTitle,
  emptyDescription,
  emptyActionLabel,
  onEmptyAction,
  pagination,
  compact = false,
  bare = false,
  stickyHeader = false,
  className = "",
  tableClassName = "",
  tableWrapperClassName = "",
  dataLabel,
  "data-label": dataLabelAttr,
}) {
  const { t } = useTranslation();
  const resolvedSearchPlaceholder = searchPlaceholder ?? t("searchPlaceholder");
  const resolvedRetryLabel = retryLabel ?? t("retry");
  const resolvedEmptyMessage =
    emptyMessage ?? t("tableEmptyMessage", { defaultValue: "No records found." });
  const resolvedTableLabel =
    dataLabelAttr || dataLabel || (typeof title === "string" && title.trim() ? title : "data-table");
  const visibleColumns = columns.filter((col) => !col.hidden);
  const colSpan = Math.max(1, visibleColumns.length);
  const cellPad = compact ? "px-3.5 py-2.5" : "px-4 py-3";
  const actionPad = compact ? "px-3.5 py-2" : "px-4 py-2.5";

  const hasHeader = Boolean(title || subtitle || headerActions);
  const hasSearch = typeof onSearchChange === "function";
  const hasToolbar = Boolean(hasSearch || toolbar);
  const hasFooter = Boolean(footer || pagination);

  const hasGroupedRows = Array.isArray(groups);
  const totalRowCount = hasGroupedRows
    ? groups.reduce((acc, g) => acc + (g?.rows?.length || 0), 0)
    : data.length;

  const renderDataRow = (row, idx, group) => {
    const key =
      typeof rowKey === "function"
        ? rowKey(row, idx, group)
        : row?.id ?? `${group?.key ?? "row"}-${idx}`;
    const tone =
      typeof getRowTone === "function"
        ? getRowTone(row, idx, group) || "default"
        : "default";
    const toneCls = ROW_TONES[tone] || ROW_TONES.default;
    const extraCls =
      typeof getRowClassName === "function" ? getRowClassName(row, idx, group) : "";
    const clickable = typeof onRowClick === "function";

    return (
      <tr
        key={key}
        data-row-key={String(key)}
        onClick={clickable ? () => onRowClick(row, idx, group) : undefined}
        className={`transition-colors ${toneCls} ${
          clickable ? "cursor-pointer" : ""
        } ${extraCls}`}
      >
        {visibleColumns.map((col) => {
          const alignCls = resolveAlignClass(col);
          const colDataLabel = typeof col.header === "string" ? col.header : col.key;
          if (col.type === "actions") {
            const justifyCls =
              col.align === "start" ? "justify-start" : "justify-end";
            return (
              <td
                key={col.key}
                data-label={colDataLabel}
                className={`${actionPad} align-middle whitespace-nowrap ${alignCls} ${
                  col.cellClassName || ""
                }`}
              >
                <div className={`inline-flex items-center gap-1.5 ${justifyCls}`}>
                  {getCellValue(col, row, idx, group)}
                </div>
              </td>
            );
          }

          const nowrap = col.nowrap !== false;
          return (
            <td
              key={col.key}
              data-label={colDataLabel}
              className={`${cellPad} align-middle text-sm text-foreground ${
                nowrap ? "whitespace-nowrap" : ""
              } ${col.mono ? "font-mono-num" : ""} ${alignCls} ${
                col.cellClassName || ""
              }`}
            >
              {getCellValue(col, row, idx, group)}
            </td>
          );
        })}
      </tr>
    );
  };

  const renderSkeletonRows = () =>
    Array.from({ length: Math.max(1, Number(skeletonRows) || 5) }).map(
      (_, rowIdx) => (
        <tr key={`skeleton-${rowIdx}`} className="animate-pulse bg-surface">
          {visibleColumns.map((col, colIdx) => {
            const alignCls = resolveAlignClass(col);
            if (col.type === "actions") {
              const count = Math.max(1, Number(col.skeletonActions) || 2);
              const justifyCls =
                col.align === "start" ? "justify-start" : "justify-end";
              return (
                <td
                  key={col.key}
                  className={`${actionPad} align-middle whitespace-nowrap ${alignCls}`}
                >
                  <div className={`inline-flex items-center gap-1.5 ${justifyCls}`}>
                    {Array.from({ length: count }).map((__, i) => (
                      <div key={i} className="h-7 w-7 rounded-full bg-skeleton" />
                    ))}
                  </div>
                </td>
              );
            }

            const widthCls =
              col.skeletonWidth ||
              SKELETON_WIDTHS[(rowIdx + colIdx) % SKELETON_WIDTHS.length];
            const barAlign =
              col.align === "end"
                ? "ms-auto"
                : col.align === "center"
                  ? "mx-auto"
                  : "";
            return (
              <td key={col.key} className={`${cellPad} align-middle ${alignCls}`}>
                <div className={`h-4 rounded-full bg-skeleton ${widthCls} ${barAlign}`} />
              </td>
            );
          })}
        </tr>
      )
    );

  const tableElement = (
    <table
      className={`w-full border-collapse text-start text-sm ${tableClassName}`}
    >
      <thead
        className={`border-b border-md-outline-variant text-xs font-semibold text-muted whitespace-nowrap ${
          stickyHeader ? "sticky top-0 z-10 bg-md-surface-container" : "bg-md-surface-container/85"
        }`}
      >
        <tr>
          {visibleColumns.map((col) => {
            const alignCls = resolveAlignClass(col);
            const sortKey = col.sortKey || col.key;
            const isActiveSort = Boolean(col.sortable && sortBy === sortKey);

            return (
              <th
                key={col.key}
                data-label={typeof col.header === "string" ? col.header : col.key}
                className={`px-4 py-3 align-middle font-semibold ${alignCls} ${
                  col.headerClassName || ""
                }`}
              >
                {col.sortable && onSort ? (
                  <button
                    type="button"
                    onClick={() => onSort(sortKey)}
                    className="inline-flex items-center gap-1.5 font-semibold text-muted transition-colors hover:text-foreground"
                  >
                    <span>{col.header}</span>
                    <i
                      className={
                        isActiveSort
                          ? sortDirection === "asc"
                            ? "fa-solid fa-arrow-up-short-wide text-primary"
                            : "fa-solid fa-arrow-down-wide-short text-primary"
                          : "fa-solid fa-sort text-xs opacity-60"
                      }
                      aria-hidden="true"
                    />
                  </button>
                ) : (
                  col.header
                )}
              </th>
            );
          })}
        </tr>
      </thead>
      <tbody className="divide-y divide-border">
        {loading ? (
          renderSkeletonRows()
        ) : totalRowCount === 0 ? (
          <tr>
            <td colSpan={colSpan} className="px-4 py-10 text-center text-sm text-muted">
              {emptyTitle ? (
                <EmptyState
                  title={emptyTitle}
                  description={emptyDescription}
                  actionLabel={emptyActionLabel}
                  onAction={onEmptyAction}
                  className="border-0 bg-transparent py-4"
                />
              ) : (
                resolvedEmptyMessage
              )}
            </td>
          </tr>
        ) : hasGroupedRows ? (
          groups.map((group, gIdx) => {
            const groupRows = group?.rows ?? [];
            if (groupRows.length === 0) return null;
            const groupClick = typeof group.onHeaderClick === "function";
            return (
              <React.Fragment key={group.key ?? gIdx}>
                {group.header ? (
                  <tr
                    onClick={groupClick ? () => group.onHeaderClick(group) : undefined}
                    className={`bg-surface-elevated/80 font-semibold text-foreground transition-colors ${
                      groupClick ? "cursor-pointer hover:bg-accent/70" : ""
                    } ${group.className || ""}`}
                  >
                    <th
                      colSpan={colSpan}
                      className="px-4 py-2.5 text-start align-middle text-xs font-semibold text-foreground whitespace-nowrap"
                    >
                      {group.header}
                    </th>
                  </tr>
                ) : null}
                {groupRows.map((row, rIdx) => renderDataRow(row, rIdx, group))}
              </React.Fragment>
            );
          })
        ) : (
          data.map((row, idx) => renderDataRow(row, idx, null))
        )}
      </tbody>
    </table>
  );

  const shellContent = (
    <>
      {hasHeader ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-md-outline-variant bg-md-surface-low/60 px-5 py-4">
          <div className="min-w-0">
            {typeof title === "string" ? (
              <h3 className="font-display text-sm font-semibold text-foreground">
                {title}
              </h3>
            ) : (
              title
            )}
            {subtitle ? (
              <p className="mt-0.5 text-xs text-muted">{subtitle}</p>
            ) : null}
          </div>
          {headerActions ? (
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {headerActions}
            </div>
          ) : null}
        </div>
      ) : null}

      {hasToolbar ? (
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-md-outline-variant bg-md-surface-low/40 px-5 py-3.5">
          {toolbar ? (
            <div className="flex flex-wrap items-end gap-3">{toolbar}</div>
          ) : (
            <div />
          )}
          {hasSearch ? (
            <div className="w-full sm:w-64">
              <SearchInput
                id={searchId}
                value={search || ""}
                onChange={onSearchChange}
                placeholder={resolvedSearchPlaceholder}
                dataLabel={
                  dataLabelAttr || dataLabel
                    ? `${dataLabelAttr || dataLabel}-search`
                    : "table-search"
                }
              />
            </div>
          ) : null}
        </div>
      ) : null}

      {error && !loading ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-danger/25 bg-danger/10 px-4 py-3 sm:px-5">
          <FormErrorBanner
            message={error}
            className="flex-1 border-0 bg-transparent p-0"
          />
          {onRetry ? (
            <ActionButton variant="secondary" size="sm" onClick={onRetry}>
              {resolvedRetryLabel}
            </ActionButton>
          ) : null}
        </div>
      ) : null}

      <div className={`w-full overflow-x-auto ${tableWrapperClassName}`}>
        {tableElement}
      </div>

      {hasFooter ? (
        <div className="border-t border-md-outline-variant bg-md-surface-low/50 px-5 py-3.5">
          {footer || (pagination ? <TablePagination {...pagination} /> : null)}
        </div>
      ) : null}
    </>
  );

  if (bare) {
    return (
      <div data-label={resolvedTableLabel} className={`w-full ${className}`}>
        {shellContent}
      </div>
    );
  }

  return (
    <div
      data-label={resolvedTableLabel}
      className={`w-full overflow-hidden rounded-[24px] border border-md-outline-variant bg-md-surface-lowest ${className}`}
    >
      {shellContent}
    </div>
  );
}

export default DataTable;
