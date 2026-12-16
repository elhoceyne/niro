import { useMemo, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";
import QRCode from "react-qr-code";
import moment from "moment";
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
  BarChart3,
  Bell,
  LineChart as LineChartIcon,
  Mail,
  Maximize2,
  Monitor,
  Phone,
  RefreshCw,
  Settings,
  Smartphone,
  Tablet,
  User,
  Wallet,
} from "lucide-react";
import { UAParser } from "ua-parser-js";
import { userAtom } from "@/Components/Atoms/AuthAtoms";
import {
  ActionButton,
  DetailSkeleton,
  FormErrorBanner,
  SafeBoundary,
} from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { ActionTooltip } from "@/Components/UI/ActionTooltip";
import { Dialog } from "@/Components/UI/Dialog";
import {
  EmptyState,
  SectionHeader,
  SegmentedTabs,
  StatusBadge,
} from "@/Components/UI/Primitives";
import { useActivities, useProfile } from "@/hooks/useProfile.js";
import { getFileUrl } from "@/services/files.js";
import { formatCurrency, translateRole, translateStatus } from "@/utils/i18nDynamic.js";
import { Inbox } from "./Inbox";

function formatPhones(raw) {
  if (Array.isArray(raw)) {
    return raw
      .map((p) => (typeof p === "string" ? p : p?.value))
      .filter(Boolean)
      .join(", ");
  }
  return raw || "";
}

function aggregateTransactions(rawTransactions, period, grouping) {
  const now = moment();
  const filtered = (rawTransactions ?? []).filter((tx) => {
    if (!tx?.created_at || period === "all") return true;
    const created = moment(tx.created_at);
    if (period === "1h") return created.isSameOrAfter(now.clone().subtract(1, "hour"));
    if (period === "day") return created.isSame(now, "day");
    if (period === "week") return created.isSame(now, "week");
    if (period === "10days") return created.isSameOrAfter(now.clone().subtract(10, "days").startOf("day"));
    if (period === "month") return created.isSame(now, "month");
    return true;
  });

  const grouped = new Map();
  for (const tx of filtered) {
    const created = moment(tx.created_at);
    let key = tx.created_at;
    if (grouping === "1h") key = created.format("YYYY-MM-DD HH:00:00");
    else if (grouping === "day") key = created.format("YYYY-MM-DD");
    else if (grouping === "week") key = `${created.format("YYYY-MM")}-week:${created.isoWeek()}`;
    else if (grouping === "month") key = created.format("YYYY-MM");

    const prev = grouped.get(key) ?? 0;
    grouped.set(key, prev + Number(tx.amount ?? 0));
  }

  const list = Array.from(grouped, ([date, total]) => ({ date, total }));
  const totals = list.map((t) => Number(t.total)).filter(Number.isFinite);
  const domain =
    totals.length > 0 ? [Math.min(...totals) - 100, Math.max(...totals) + 100] : [];

  return { transactions: list, domain };
}

function DeviceIcon({ type }) {
  if (type === "mobile") {
    return <Smartphone className="h-4 w-4" aria-hidden="true" />;
  }
  if (type === "tablet") {
    return <Tablet className="h-4 w-4" aria-hidden="true" />;
  }
  return <Monitor className="h-4 w-4" aria-hidden="true" />;
}

export function Profile() {
  const token = window.localStorage.getItem("token");
  if (!token || token === "null" || token === "undefined") {
    return <Navigate to="/login" replace />;
  }
  return <ProfileContent />;
}

function ProfileContent() {
  const { t, i18n } = useTranslation();
  const locale = i18n.language === "ar" ? "ar-DZ" : i18n.language === "fr" ? "fr-FR" : "en-US";
  const navigate = useNavigate();
  const token_id = window.localStorage.getItem("access_token_id");
  const [chart, setChart] = useState("bar");
  const [period, setPeriod] = useState("all");
  const [grouping, setGrouping] = useState("all");
  const [avatarError, setAvatarError] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [activitySearch, setActivitySearch] = useState("");
  const [activitySortBy, setActivitySortBy] = useState("date");
  const [activitySortDirection, setActivitySortDirection] = useState("desc");

  const authUser = useAtomValue(userAtom);
  const { user: remoteUser, isLoading, error, reload } = useProfile({ include: "full" });
  const user = remoteUser?.id ? remoteUser : authUser?.id ? authUser : remoteUser;
  const { clearActivities, revokeSession, isClearing, revokingId } = useActivities(reload);

  const { transactions, domain } = useMemo(
    () => aggregateTransactions(user?.transactions, period, grouping),
    [user?.transactions, period, grouping]
  );

  const activityRows = useMemo(() => {
    const list = user?.activities ?? [];
    return list.map((activity, idx) => {
      const parser = new UAParser();
      const userAgent = parser.setUA(activity.user_agent || "");
      const deviceType = userAgent.getDevice()?.type || "desktop";
      const osName = userAgent.getOS()?.name || t("unknownOs");
      const browserName = userAgent.getBrowser()?.name || t("unknownBrowser");
      const deviceLabel = `${osName} / ${browserName}`;
      const locationText = [activity.location, activity.ip_address].filter(Boolean).join(" / ");
      const isCurrent =
        token_id != null &&
        activity.access_token_id != null &&
        String(activity.access_token_id) === String(token_id);

      return {
        ...activity,
        _rowKey: activity.id ?? activity.access_token_id ?? idx,
        _deviceType: deviceType,
        _deviceLabel: deviceLabel,
        _locationText: locationText,
        _isCurrent: isCurrent,
      };
    });
  }, [user?.activities, token_id, t]);

  const filteredActivities = useMemo(() => {
    const query = activitySearch.trim().toLowerCase();
    const matched = query
      ? activityRows.filter((row) =>
          [row._deviceLabel, row._locationText, row.status, row.date]
            .filter(Boolean)
            .some((val) => String(val).toLowerCase().includes(query))
        )
      : activityRows;

    const sorted = [...matched];
    sorted.sort((a, b) => {
      let aVal = "";
      let bVal = "";
      if (activitySortBy === "date") {
        aVal = a.date ? moment(a.date).valueOf() || 0 : 0;
        bVal = b.date ? moment(b.date).valueOf() || 0 : 0;
        return activitySortDirection === "asc" ? aVal - bVal : bVal - aVal;
      }
      if (activitySortBy === "_deviceLabel") {
        aVal = a._deviceLabel;
        bVal = b._deviceLabel;
      } else if (activitySortBy === "_locationText") {
        aVal = a._locationText;
        bVal = b._locationText;
      } else {
        aVal = String(a[activitySortBy] ?? "");
        bVal = String(b[activitySortBy] ?? "");
      }
      const cmp = String(aVal).localeCompare(String(bVal));
      return activitySortDirection === "asc" ? cmp : -cmp;
    });
    return sorted;
  }, [activityRows, activitySearch, activitySortBy, activitySortDirection]);

  const handleSortActivities = (colKey) => {
    if (activitySortBy === colKey) {
      setActivitySortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setActivitySortBy(colKey);
      setActivitySortDirection("asc");
    }
  };

  if (isLoading && !user?.id) {
    return <DetailSkeleton variant="page" />;
  }

  const avatarUrl =
    getFileUrl(user?.profile_picture?.url) ||
    window.localStorage.getItem("profile_picture_url") ||
    "";
  const phoneDisplay = formatPhones(user?.phone_numbers);
  const fullName = [user?.firstname, user?.lastname].filter(Boolean).join(" ").trim() || t("profile");

  const activityColumns = [
    {
      key: "device",
      header: t("deviceLabel"),
      sortable: true,
      sortKey: "_deviceLabel",
      render: (row) => (
        <div className="flex items-center gap-3">
          <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-2xl border border-md-outline-variant bg-md-surface-container text-muted leading-none">
            <DeviceIcon type={row._deviceType} />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="truncate font-medium text-foreground">{row._deviceLabel}</span>
              {row._isCurrent ? <StatusBadge tone="primary">{t("currentSession")}</StatusBadge> : null}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: "status",
      header: t("statusLabel"),
      sortable: true,
      render: (row) => {
        const isActive = row.status === "active";
        return (
          <StatusBadge tone={isActive ? "success" : "neutral"} className="capitalize">
            {row.status ? translateStatus(row.status) : t("inactive")}
          </StatusBadge>
        );
      },
    },
    {
      key: "date",
      header: t("dateLabel"),
      sortable: true,
      mono: true,
      render: (row) =>
        row.date && moment(row.date).isValid()
          ? moment(row.date).toDate().toLocaleString(locale, {
              month: "short",
              day: "numeric",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
              hour12: false,
            })
          : row.date || "—",
    },
    {
      key: "location",
      header: t("locationAndIp"),
      sortable: true,
      sortKey: "_locationText",
      nowrap: false,
      render: (row) => (
        <span className="text-muted">{row._locationText || "—"}</span>
      ),
    },
    {
      key: "actions",
      header: t("commonActions"),
      type: "actions",
      align: "end",
      skeletonActions: 1,
      render: (row) => {
        const isRevoking = revokingId === row.access_token_id;
        if (!row._isCurrent && row.status === "active" && row.access_token_id) {
          return (
            <ActionButton
              type="button"
              variant="danger-subtle"
              size="xs"
              data-label={`revoke-session-${row._rowKey}`}
              loading={isRevoking}
              disabled={isRevoking || isClearing}
              onClick={() => revokeSession(row.access_token_id)}
            >
              {t("revokeAction")}
            </ActionButton>
          );
        }
        return (
          <span className="text-xs text-muted">
            {row._isCurrent ? t("activeDevice") : "—"}
          </span>
        );
      },
    },
  ];

  return (
    <div className="flex w-full flex-col gap-6">
      <SectionHeader
        title={t("navProfile")}
        subtitle={t("profileSubtitle")}
        action={
          <>
            <ActionButton
              type="button"
              variant="secondary"
              size="sm"
              data-label="profile-refresh-btn"
              loading={isLoading}
              onClick={reload}
            >
              <RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t("refresh")}</span>
            </ActionButton>
            <ActionButton
              type="button"
              variant="outline"
              size="sm"
              data-label="profile-settings-btn"
              onClick={() => navigate("/settings")}
            >
              <Settings className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t("navSettings")}</span>
            </ActionButton>
          </>
        }
      />

      {error ? (
        <div className="flex flex-col gap-3 rounded-[20px] border border-danger/30 bg-danger/10 p-3.5 sm:flex-row sm:items-center sm:justify-between">
          <FormErrorBanner message={error} className="flex-1 border-0 bg-transparent p-0" />
          <ActionButton type="button" variant="secondary" size="sm" onClick={reload} className="shrink-0">
            {t("commonRetry")}
          </ActionButton>
        </div>
      ) : null}

      <div className="flex w-full flex-col justify-between gap-5 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5 lg:flex-row lg:items-center">
        <div className="flex min-w-0 flex-col gap-4 sm:flex-row sm:items-center">
          <div className="aspect-square w-24 shrink-0 overflow-hidden rounded-[24px] border border-md-outline-variant bg-md-surface-low sm:w-28">
            {avatarUrl && !avatarError ? (
              <img
                className="h-full w-full object-cover"
                src={avatarUrl}
                alt={user?.firstname || t("profilePictureAlt")}
                onError={() => setAvatarError(true)}
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-muted">
                <User className="h-9 w-9" aria-hidden="true" />
              </div>
            )}
          </div>

          <div className="flex min-w-0 flex-1 flex-col gap-2 text-start">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-display truncate text-xl font-semibold tracking-tight capitalize text-foreground">
                {fullName}
              </h2>
              {user?.role ? (
                <StatusBadge tone="primary" className="capitalize">
                  {translateRole(user.role)}
                </StatusBadge>
              ) : null}
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
              {user?.email ? (
                <span className="inline-flex items-center gap-1.5 break-all">
                  <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{user.email}</span>
                </span>
              ) : null}
              {phoneDisplay ? (
                <span className="inline-flex items-center gap-1.5 break-all">
                  <Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{phoneDisplay}</span>
                </span>
              ) : null}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 lg:justify-end">
          <div className="flex items-center gap-3 text-start lg:border-s lg:border-md-outline-variant lg:ps-5">
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-md-primary-container text-md-on-primary-container leading-none">
              <Wallet className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-xs font-medium text-muted">{t("walletBalance")}</p>
              <p className="font-mono-num text-lg font-bold text-foreground">
                {formatCurrency(user?.wallet?.balance ?? 0, "DZD")}
              </p>
            </div>
          </div>

          {user?.id ? (
            <SafeBoundary variant="inline" fallback={null}>
              <ActionTooltip label={t("enlargeQrCode")}>
                <button
                  type="button"
                  data-label="profile-enlarge-qr-btn"
                  onClick={() => setShowQrModal(true)}
                  aria-label={t("enlargeQrCode")}
                  className="group relative aspect-square w-24 shrink-0 overflow-hidden rounded-[20px] border border-md-outline-variant bg-white p-2 transition-colors hover:border-primary/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <QRCode value={String(user.id)} style={{ height: "100%", width: "100%" }} />
                  <span className="pointer-events-none absolute inset-e-1.5 bottom-1.5 inline-flex h-6 w-6 items-center justify-center rounded-full border border-slate-300 bg-white/95 text-slate-700 opacity-0 transition-opacity group-hover:opacity-100 leading-none">
                    <Maximize2 className="h-3 w-3" aria-hidden="true" />
                  </span>
                </button>
              </ActionTooltip>
            </SafeBoundary>
          ) : null}
        </div>
      </div>

      <Dialog
        open={showQrModal}
        onClose={() => setShowQrModal(false)}
        title={t("memberQrCode")}
        subtitle={fullName}
        size="sm"
        closeLabel={t("close")}
        footer={
          <ActionButton
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => setShowQrModal(false)}
          >
            {t("close")}
          </ActionButton>
        }
      >
        <div className="flex w-full flex-col items-center gap-4 py-2">
          <div className="aspect-square w-56 rounded-[24px] border border-md-outline-variant bg-white p-3.5">
            {user?.id ? (
              <QRCode value={String(user.id)} style={{ height: "100%", width: "100%" }} />
            ) : null}
          </div>
          {user?.id ? (
            <p className="font-mono-num text-xs text-muted">{t("idNumber", { id: user.id })}</p>
          ) : null}
        </div>
      </Dialog>

      <div className="flex h-auto w-full flex-col gap-4 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-sm font-semibold text-foreground">
              {t("userTransactions")}
            </h3>
            <p className="text-xs text-muted">
              {t(transactions.length === 1 ? "entryInRange" : "entriesInRange", {
                count: transactions.length,
              })}
            </p>
          </div>
          <SegmentedTabs
            activeId={chart}
            onChange={setChart}
            items={[
              { id: "bar", label: t("barChart"), icon: BarChart3, dataLabel: "chart-bar" },
              { id: "line", label: t("lineChart"), icon: LineChartIcon, dataLabel: "chart-line" },
            ]}
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <SegmentedTabs
            activeId={period}
            onChange={setPeriod}
            items={[
              { id: "all", label: t("allTime"), dataLabel: "period-all" },
              { id: "1h", label: t("pastHour"), dataLabel: "period-1h" },
              { id: "day", label: t("pastDay"), dataLabel: "period-day" },
              { id: "week", label: t("lastWeek"), dataLabel: "period-week" },
              { id: "10days", label: t("past10Days"), dataLabel: "period-10days" },
              { id: "month", label: t("lastMonth"), dataLabel: "period-month" },
            ]}
          />
          <SegmentedTabs
            activeId={grouping}
            onChange={setGrouping}
            items={[
              { id: "all", label: t("individual"), dataLabel: "grouping-all" },
              { id: "1h", label: t("hourly"), dataLabel: "grouping-1h" },
              { id: "day", label: t("daily"), dataLabel: "grouping-day" },
              { id: "week", label: t("weekly"), dataLabel: "grouping-week" },
              { id: "month", label: t("monthly"), dataLabel: "grouping-month" },
            ]}
          />
        </div>

        <SafeBoundary>
          <div className="h-72 w-full sm:h-80">
            {transactions.length === 0 ? (
              <EmptyState
                title={t("noTransactionsTitle")}
                description={t("noTransactionsDesc")}
                className="flex h-full flex-col items-center justify-center py-8"
              />
            ) : chart === "bar" ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={transactions} margin={{ top: 16, bottom: 16, right: 8, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" strokeOpacity={0.7} />
                  <XAxis
                    dataKey="date"
                    padding={{ left: 16, right: 16 }}
                    tick={{ fill: "var(--muted)", fontSize: 11 }}
                    stroke="var(--border)"
                    tickLine={false}
                  />
                  <YAxis
                    domain={domain}
                    tick={{ fill: "var(--muted)", fontSize: 11 }}
                    stroke="var(--border)"
                    tickLine={false}
                    width={56}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--surface)",
                      borderColor: "var(--border)",
                      color: "var(--foreground)",
                      borderRadius: "1rem",
                      fontSize: "12px",
                    }}
                  />
                  <ReferenceLine y={0} stroke="var(--border-strong)" />
                  <Brush
                    dataKey="date"
                    height={26}
                    stroke="var(--primary)"
                    fill="var(--surface-elevated)"
                  />
                  <Bar dataKey="total" radius={[6, 6, 0, 0]}>
                    {transactions.map((transaction, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={transaction.total >= 0 ? "var(--primary)" : "var(--danger)"}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={transactions} margin={{ top: 16, bottom: 16, right: 8, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" strokeOpacity={0.7} />
                  <XAxis
                    dataKey="date"
                    padding={{ left: 16, right: 16 }}
                    tick={{ fill: "var(--muted)", fontSize: 11 }}
                    stroke="var(--border)"
                    tickLine={false}
                  />
                  <YAxis
                    domain={domain}
                    tick={{ fill: "var(--muted)", fontSize: 11 }}
                    stroke="var(--border)"
                    tickLine={false}
                    width={56}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--surface)",
                      borderColor: "var(--border)",
                      color: "var(--foreground)",
                      borderRadius: "1rem",
                      fontSize: "12px",
                    }}
                  />
                  <ReferenceLine y={0} stroke="var(--border-strong)" />
                  <Brush
                    dataKey="date"
                    height={26}
                    stroke="var(--primary)"
                    fill="var(--surface-elevated)"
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
        </SafeBoundary>
      </div>

      <SafeBoundary>
        <DataTable
          title={t("activitiesAndSessions")}
          subtitle={t("activitiesAndSessionsSub")}
          headerActions={
            <ActionButton
              type="button"
              variant="secondary"
              size="sm"
              data-label="profile-clear-sessions-btn"
              loading={isClearing}
              disabled={isClearing || activityRows.length === 0}
              onClick={() => clearActivities()}
            >
              {t("clearAllSessions")}
            </ActionButton>
          }
          search={activitySearch}
          onSearchChange={setActivitySearch}
          searchPlaceholder={t("searchActivitiesPlaceholder")}
          searchId="profile-activities-search"
          retryLabel={t("commonRetry")}
          columns={activityColumns}
          data={filteredActivities}
          rowKey={(row) => row._rowKey}
          getRowTone={(row) => (row._isCurrent ? "selected" : "default")}
          sortBy={activitySortBy}
          sortDirection={activitySortDirection}
          onSort={handleSortActivities}
          loading={isLoading && activityRows.length === 0}
          skeletonRows={4}
          emptyTitle={t("noActivitiesTitle")}
          emptyDescription={t("noActivitiesDesc")}
        />
      </SafeBoundary>

      <SafeBoundary>
        <div className="flex flex-col gap-4 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-md-primary-container text-md-on-primary-container leading-none">
                <Bell className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 text-start">
                <h3 className="font-display text-sm font-semibold text-foreground">
                  {t("notificationsTitle")}
                </h3>
                <p className="text-xs text-muted">{t("liveAlertsSub")}</p>
              </div>
            </div>
            <ActionButton
              type="button"
              variant="secondary"
              size="sm"
              data-label="profile-toggle-notifications-btn"
              onClick={() => setShowNotifications((prev) => !prev)}
            >
              {showNotifications ? t("hideNotifications") : t("showNotifications")}
            </ActionButton>
          </div>
          {showNotifications ? (
            <div className="border-t border-md-outline-variant pt-4">
              <Inbox embedded />
            </div>
          ) : null}
        </div>
      </SafeBoundary>
    </div>
  );
}
