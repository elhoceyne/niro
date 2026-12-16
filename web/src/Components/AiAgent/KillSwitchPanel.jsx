import React, { useMemo, useState } from "react";
import { useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { userAtom } from "@/Components/Atoms/AuthAtoms";
import {
  ActionButton,
  DetailSkeleton,
  FieldError,
  FormErrorBanner,
  SafeBoundary,
} from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { StatusBadge } from "@/Components/UI/Primitives";
import { validateSchema } from "@/utils/validation.js";

function formatNum(value, locale = "en-US") {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n.toLocaleString(locale) : "0";
}

export function KillSwitchPanel({
  schoolId,
  schoolName,
  killSwitches,
  onStatusChanged,
}) {
  const { t, i18n } = useTranslation();
  const numLocale = i18n.language === "ar" ? "ar-DZ" : i18n.language === "fr" ? "fr-FR" : "en-US";
  const currentUser = useAtomValue(userAtom);
  const role = currentUser?.role || window.localStorage.getItem("role") || "";
  const isPlatformAdmin = role === "admin";

  const durationOptions = useMemo(
    () => [
      { value: "", label: t("ksDurationManual", { defaultValue: "Until manually lifted" }) },
      { value: "60", label: t("ksDuration1h", { defaultValue: "1 hour" }) },
      { value: "360", label: t("ksDuration6h", { defaultValue: "6 hours" }) },
      { value: "1440", label: t("ksDuration24h", { defaultValue: "24 hours" }) },
      { value: "10080", label: t("ksDuration7d", { defaultValue: "7 days" }) },
    ],
    [t]
  );

  const userKillSchema = useMemo(
    () =>
      z.object({
        target_id: z
          .string({
            error: t("ksTargetRequired", {
              defaultValue: "User ID or Visitor Key is required",
            }),
          })
          .trim()
          .min(
            1,
            t("ksTargetRequired", { defaultValue: "User ID or Visitor Key is required" })
          )
          .max(120, t("ksTargetTooLong", { defaultValue: "Target ID is too long" })),
        reason: z
          .string()
          .trim()
          .max(
            500,
            t("ksReasonTooLong", {
              defaultValue: "Reason must be 500 characters or fewer",
            })
          ),
        duration_minutes: z.string(),
        global: z.boolean(),
      }),
    [t]
  );

  const {
    status,
    isLoading,
    error,
    reload,
    toggleGlobal,
    toggleSchool,
    toggleUser,
    removeUserSwitch,
    isPending,
    actioningId,
  } = killSwitches;

  const [globalReason, setGlobalReason] = useState("");
  const [globalDuration, setGlobalDuration] = useState("");
  const [schoolReason, setSchoolReason] = useState("");
  const [schoolDuration, setSchoolDuration] = useState("");

  const [userForm, setUserForm] = useState({
    target_id: "",
    reason: "",
    duration_minutes: "1440",
    global: false,
  });
  const [userErrors, setUserErrors] = useState({});
  const [userBanner, setUserBanner] = useState("");

  const globalState = status?.global || {};
  const schoolState = status?.school || {};
  const blockedUsers = useMemo(
    () => (Array.isArray(status?.blocked_users) ? status.blocked_users : []),
    [status?.blocked_users]
  );
  const topConsumers = useMemo(
    () => (Array.isArray(status?.top_consumers_today) ? status.top_consumers_today : []),
    [status?.top_consumers_today]
  );

  const topConsumerColumns = useMemo(
    () => [
      {
        key: "consumer_id",
        header: t("ksColUserVisitor", { defaultValue: "User / Visitor" }),
        mono: true,
        cellClassName: "max-w-[170px] truncate text-xs",
        render: (row) => (
          <span className="block truncate" title={row.consumer_id}>
            {row.consumer_id}
          </span>
        ),
      },
      {
        key: "requests_today",
        header: t("ksColRequests", { defaultValue: "Requests" }),
        align: "end",
        mono: true,
        cellClassName: "text-xs text-muted",
        render: (row) => formatNum(row.requests_today, numLocale),
      },
      {
        key: "tokens_today",
        header: t("ksColTokens", { defaultValue: "Tokens" }),
        align: "end",
        mono: true,
        cellClassName: "text-xs font-semibold text-foreground",
        render: (row) => formatNum(row.tokens_today, numLocale),
      },
      {
        key: "actions",
        header: t("commonAction", { defaultValue: "Action" }),
        type: "actions",
        skeletonActions: 1,
        render: (row) => (
          <ActionButton
            variant="danger"
            size="xs"
            loading={isPending && actioningId === `user:${row.consumer_id}`}
            disabled={isPending}
            onClick={() =>
              toggleUser({
                target_id: row.consumer_id,
                killed: true,
                reason: "Blocked from Top Consumers panel",
                duration_minutes: 1440,
              })
            }
          >
            {t("ksKillAi", { defaultValue: "Kill AI" })}
          </ActionButton>
        ),
      },
    ],
    [actioningId, isPending, numLocale, t, toggleUser]
  );

  const blockedUserColumns = useMemo(
    () => [
      {
        key: "target_id",
        header: t("ksColTarget", { defaultValue: "Target" }),
        mono: true,
        cellClassName: "max-w-[150px] truncate text-xs",
        render: (sw) => (
          <span className="block truncate" title={sw.target_id}>
            {sw.target_id}
          </span>
        ),
      },
      {
        key: "scope",
        header: t("schoolsLabel"),
        render: (sw) => (
          <StatusBadge tone={sw.school_id ? "neutral" : "danger"}>
            {sw.school_id
              ? t("ksScopeSchool", { defaultValue: "School" })
              : t("ksScopeGlobal", { defaultValue: "Global" })}
          </StatusBadge>
        ),
      },
      {
        key: "reason",
        header: t("ksColReason", { defaultValue: "Reason" }),
        nowrap: false,
        cellClassName: "max-w-[200px] truncate text-xs text-muted",
        render: (sw) => (
          <span className="block truncate" title={sw.reason || ""}>
            {sw.reason || "—"}
          </span>
        ),
      },
      {
        key: "actions",
        header: t("ksRestore", { defaultValue: "Restore" }),
        type: "actions",
        skeletonActions: 1,
        render: (sw) => (
          <ActionButton
            variant="secondary"
            size="xs"
            loading={isPending && actioningId === `remove:${sw.id}`}
            disabled={isPending}
            onClick={async () => {
              const res = await removeUserSwitch(sw.id);
              if (res?.success) onStatusChanged?.();
            }}
          >
            {t("ksRestore", { defaultValue: "Restore" })}
          </ActionButton>
        ),
      },
    ],
    [actioningId, isPending, onStatusChanged, removeUserSwitch, t]
  );

  const tokensToday = Number(schoolState.tokens_used_today ?? 0);
  const dailyBudget = Number(schoolState.daily_token_budget ?? 50000);
  const dailyPct =
    dailyBudget > 0 ? Math.min(100, Math.round((tokensToday / dailyBudget) * 1000) / 10) : 0;

  if (isLoading && !status) {
    return <DetailSkeleton />;
  }

  const handleGlobalAction = async (killed) => {
    const res = await toggleGlobal({
      killed,
      reason: globalReason,
      duration_minutes: globalDuration || null,
    });
    if (res?.success) {
      setGlobalReason("");
      onStatusChanged?.();
    }
  };

  const handleSchoolAction = async (killed) => {
    const res = await toggleSchool({
      killed,
      reason: schoolReason,
      duration_minutes: schoolDuration || null,
    });
    if (res?.success) {
      setSchoolReason("");
      onStatusChanged?.();
    }
  };

  const handleBlockUserSubmit = async (e) => {
    e.preventDefault();
    const validation = validateSchema(userKillSchema, userForm);
    if (!validation.success) {
      setUserErrors(validation.fieldErrors);
      setUserBanner(validation.message);
      return;
    }

    setUserErrors({});
    setUserBanner("");
    const res = await toggleUser({
      target_id: validation.data.target_id,
      killed: true,
      global: validation.data.global,
      reason: validation.data.reason,
      duration_minutes: validation.data.duration_minutes || null,
    });
    if (res?.success) {
      setUserForm({ target_id: "", reason: "", duration_minutes: "1440", global: false });
      onStatusChanged?.();
    } else if (res?.fieldErrors) {
      setUserErrors(res.fieldErrors);
      setUserBanner(res.error || "");
    }
  };

  return (
    <div className="space-y-6">
      {error && (
        <div className="flex flex-col gap-3 rounded-[20px] border border-danger/30 bg-danger/5 p-3.5 sm:flex-row sm:items-center sm:justify-between">
          <FormErrorBanner message={error} className="flex-1 border-0 bg-transparent p-0" />
          <ActionButton variant="secondary" size="sm" onClick={reload}>
            {t("retry")}
          </ActionButton>
        </div>
      )}

      {/* Tier 1 & Tier 2 Emergency Kill Switches */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Tier 1: Global Platform Kill Switch */}
        <section
          className={`rounded-[24px] border p-5 ${
            globalState.killed
              ? "border-danger/50 bg-danger/5"
              : "border-md-outline-variant bg-md-surface-lowest"
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-md-outline-variant pb-3">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-2xl border border-danger/25 bg-danger/10 text-danger leading-none">
                <i className="fa-solid fa-power-off text-sm" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-base font-bold text-foreground">
                  {t("ksTier1Title", { defaultValue: "Tier 1: Global Platform Kill Switch" })}
                </h2>
                <p className="text-xs text-muted">
                  {t("ksTier1Desc", {
                    defaultValue: "Halts ALL Gemini API traffic across every school immediately.",
                  })}
                </p>
              </div>
            </div>
            <StatusBadge tone={globalState.killed ? "danger" : "success"}>
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  globalState.killed ? "bg-danger" : "bg-success"
                }`}
              />
              {globalState.killed
                ? t("ksKilled", { defaultValue: "Killed" })
                : t("ksOperational", { defaultValue: "Operational" })}
            </StatusBadge>
          </div>

          <div className="mt-4 space-y-3">
            {globalState.env_forced && (
              <div className="rounded-[20px] border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-xs font-semibold text-danger">
                {t("ksEnvForcedPrefix", { defaultValue: "Forced ON via" })}{" "}
                <code>GOOGLE_GEMINI_KILL_SWITCH=true</code>{" "}
                {t("ksEnvForcedSuffix", { defaultValue: "in backend environment." })}
              </div>
            )}

            {globalState.killed && globalState.reason && (
              <div className="rounded-[20px] border border-danger/20 bg-md-surface-low px-3.5 py-2.5 text-xs text-foreground">
                <span className="font-semibold text-danger">
                  {t("ksReasonLabel", { defaultValue: "Reason:" })}
                </span>{" "}
                {globalState.reason}
              </div>
            )}

            {isPlatformAdmin ? (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="ks-global-reason"
                      className="mb-1 block text-xs font-medium text-muted"
                    >
                      {t("ksEmergencyReasonLabel", { defaultValue: "Emergency reason" })}
                    </label>
                    <input
                      id="ks-global-reason"
                      data-label="ks-global-reason-input"
                      type="text"
                      value={globalReason}
                      onChange={(e) => setGlobalReason(e.target.value)}
                      placeholder={t("ksGlobalReasonPlaceholder", {
                        defaultValue: "e.g. Invoice spike protection",
                      })}
                      className="w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 py-2 text-sm text-foreground placeholder:text-placeholder focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="ks-global-duration"
                      className="mb-1 block text-xs font-medium text-muted"
                    >
                      {t("ksAutoExpire", { defaultValue: "Auto-expire" })}
                    </label>
                    <select
                      id="ks-global-duration"
                      data-label="ks-global-duration-select"
                      value={globalDuration}
                      onChange={(e) => setGlobalDuration(e.target.value)}
                      className="w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 py-2 text-sm text-foreground focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                    >
                      {durationOptions.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  {!globalState.killed ? (
                    <ActionButton
                      variant="danger"
                      dataLabel="ks-global-kill-btn"
                      loading={isPending && actioningId === "global"}
                      disabled={isPending}
                      onClick={() => handleGlobalAction(true)}
                    >
                      <i className="fa-solid fa-skull-crossbones text-xs" aria-hidden="true" />
                      <span>
                        {t("ksEmergencyStopGlobal", { defaultValue: "Emergency Stop Global AI" })}
                      </span>
                    </ActionButton>
                  ) : (
                    <ActionButton
                      variant="success"
                      dataLabel="ks-global-resume-btn"
                      loading={isPending && actioningId === "global"}
                      disabled={isPending || Boolean(globalState.env_forced)}
                      onClick={() => handleGlobalAction(false)}
                    >
                      <i className="fa-solid fa-play text-xs" aria-hidden="true" />
                      <span>{t("ksResumeGlobal", { defaultValue: "Resume Global AI" })}</span>
                    </ActionButton>
                  )}
                </div>
              </>
            ) : (
              <p className="text-xs text-muted">
                {t("ksGlobalAdminOnly", {
                  defaultValue:
                    "Platform-wide kill switch controls are restricted to platform administrators.",
                })}
              </p>
            )}
          </div>
        </section>

        {/* Tier 2: Per-School Kill Switch & Daily Circuit Breaker */}
        <section
          className={`rounded-[24px] border p-5 ${
            schoolState.killed
              ? "border-danger/50 bg-danger/5"
              : "border-md-outline-variant bg-md-surface-lowest"
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-md-outline-variant pb-3">
            <div className="flex items-center gap-2.5">
              <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-2xl border border-warning/25 bg-warning/15 text-warning leading-none">
                <i className="fa-solid fa-school-lock text-sm" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-base font-bold text-foreground">
                  {t("ksTier2Title", {
                    defaultValue: "Tier 2: School Kill Switch ({{school}})",
                    school: schoolName || t("ksSelectedSchool", { defaultValue: "Selected School" }),
                  })}
                </h2>
                <p className="text-xs text-muted">
                  {t("ksTier2Desc", {
                    defaultValue: "Stops AI calls for this school only + auto-trips at daily cap.",
                  })}
                </p>
              </div>
            </div>
            <StatusBadge tone={schoolState.killed ? "danger" : "success"}>
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  schoolState.killed ? "bg-danger" : "bg-success"
                }`}
              />
              {schoolState.killed ? t("ksKilled", { defaultValue: "Killed" }) : t("active")}
            </StatusBadge>
          </div>

          <div className="mt-4 space-y-3">
            {/* Daily circuit breaker meter */}
            <div className="border-b border-md-outline-variant pb-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-foreground">
                  {t("ksDailyCircuitBreaker", { defaultValue: "Daily Token Circuit Breaker" })}
                </span>
                <span className="font-mono-num text-muted">
                  {formatNum(tokensToday, numLocale)} / {formatNum(dailyBudget, numLocale)} ({dailyPct}%)
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-md-surface-container">
                <div
                  className={`h-full transition-[width] ${
                    dailyPct >= 90 ? "bg-danger" : dailyPct >= 70 ? "bg-warning" : "bg-primary"
                  }`}
                  style={{ width: `${dailyPct}%` }}
                />
              </div>
              <p className="mt-1.5 text-xs text-muted">
                {t("ksPerUserDailyCap", {
                  defaultValue: "Per-user daily cap: {{requests}} requests / {{tokens}} tokens",
                  requests: formatNum(schoolState.per_user_daily_request_limit ?? 30, numLocale),
                  tokens: formatNum(schoolState.per_user_daily_token_limit ?? 5000, numLocale),
                })}
              </p>
            </div>

            {schoolState.killed && schoolState.reason && (
              <div className="rounded-[20px] border border-danger/20 bg-md-surface-low px-3.5 py-2.5 text-xs text-foreground">
                <span className="font-semibold text-danger">
                  {t("ksStatusLabel", { defaultValue: "Status:" })}
                </span>{" "}
                {schoolState.reason}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label
                  htmlFor="ks-school-reason"
                  className="mb-1 block text-xs font-medium text-muted"
                >
                  {t("ksSchoolPauseReason", { defaultValue: "School pause reason" })}
                </label>
                <input
                  id="ks-school-reason"
                  data-label="ks-school-reason-input"
                  type="text"
                  value={schoolReason}
                  onChange={(e) => setSchoolReason(e.target.value)}
                  placeholder={t("ksSchoolReasonPlaceholder", {
                    defaultValue: "e.g. Updating curriculum catalog",
                  })}
                  className="w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 py-2 text-sm text-foreground placeholder:text-placeholder focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                />
              </div>
              <div>
                <label
                  htmlFor="ks-school-duration"
                  className="mb-1 block text-xs font-medium text-muted"
                >
                  {t("ksAutoExpire", { defaultValue: "Auto-expire" })}
                </label>
                <select
                  id="ks-school-duration"
                  data-label="ks-school-duration-select"
                  value={schoolDuration}
                  onChange={(e) => setSchoolDuration(e.target.value)}
                  className="w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 py-2 text-sm text-foreground focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                >
                  {durationOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-1">
              {!schoolState.killed ? (
                <ActionButton
                  variant="danger"
                  dataLabel="ks-school-kill-btn"
                  loading={isPending && actioningId === "school"}
                  disabled={isPending || !schoolId}
                  onClick={() => handleSchoolAction(true)}
                >
                  <i className="fa-solid fa-hand text-xs" aria-hidden="true" />
                  <span>{t("ksKillSchoolAi", { defaultValue: "Kill School AI" })}</span>
                </ActionButton>
              ) : (
                <ActionButton
                  variant="success"
                  dataLabel="ks-school-resume-btn"
                  loading={isPending && actioningId === "school"}
                  disabled={isPending || !schoolId}
                  onClick={() => handleSchoolAction(false)}
                >
                  <i className="fa-solid fa-play text-xs" aria-hidden="true" />
                  <span>{t("ksResumeSchoolAi", { defaultValue: "Resume School AI" })}</span>
                </ActionButton>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Tier 3: Per-User & Visitor Kill Switches */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Top Consumers Today + Manual Block Form */}
        <section className="space-y-4 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5 xl:col-span-6">
          <div className="border-b border-md-outline-variant pb-3">
            <h2 className="text-base font-bold text-foreground">
              {t("ksTier3Title", { defaultValue: "Tier 3: Block User / Visitor" })}
            </h2>
            <p className="text-xs text-muted">
              {t("ksTier3Desc", {
                defaultValue:
                  "Suspend abusive authenticated users or public visitor keys with 1 click.",
              })}
            </p>
          </div>

          <form onSubmit={handleBlockUserSubmit} noValidate className="space-y-3">
            <FormErrorBanner message={userBanner} />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="ks-user-target"
                  className="mb-1 block text-xs font-medium text-foreground"
                >
                  {t("ksUserTargetLabel", { defaultValue: "User ID or visitor key" })}
                </label>
                <input
                  id="ks-user-target"
                  data-label="ks-user-target-input"
                  type="text"
                  value={userForm.target_id}
                  onChange={(e) => {
                    setUserForm((p) => ({ ...p, target_id: e.target.value }));
                    setUserErrors((p) => ({ ...p, target_id: undefined }));
                  }}
                  placeholder={t("ksUserTargetPlaceholder", {
                    defaultValue: "UUID or visitor key",
                  })}
                  className="w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 py-2 text-sm text-foreground placeholder:text-placeholder focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                />
                <FieldError error={userErrors.target_id} />
              </div>

              <div>
                <label
                  htmlFor="ks-user-duration"
                  className="mb-1 block text-xs font-medium text-foreground"
                >
                  {t("ksDurationLabel", { defaultValue: "Duration" })}
                </label>
                <select
                  id="ks-user-duration"
                  data-label="ks-user-duration-select"
                  value={userForm.duration_minutes}
                  onChange={(e) => setUserForm((p) => ({ ...p, duration_minutes: e.target.value }))}
                  className="w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 py-2 text-sm text-foreground focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                >
                  {durationOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="ks-user-reason"
                className="mb-1 block text-xs font-medium text-foreground"
              >
                {t("ksColReason", { defaultValue: "Reason" })}
              </label>
              <input
                id="ks-user-reason"
                data-label="ks-user-reason-input"
                type="text"
                value={userForm.reason}
                onChange={(e) => setUserForm((p) => ({ ...p, reason: e.target.value }))}
                placeholder={t("ksUserReasonPlaceholder", {
                  defaultValue: "Excessive token usage / automated scraping",
                })}
                className="w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 py-2 text-sm text-foreground placeholder:text-placeholder focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
              />
              <FieldError error={userErrors.reason} />
            </div>

            {isPlatformAdmin && (
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-foreground">
                <input
                  type="checkbox"
                  data-label="ks-user-global-checkbox"
                  checked={userForm.global}
                  onChange={(e) => setUserForm((p) => ({ ...p, global: e.target.checked }))}
                  className="h-4 w-4 rounded-md border-md-outline-variant text-danger accent-danger"
                />
                <span>
                  {t("ksBlockAllSchools", {
                    defaultValue: "Block across ALL schools (global user kill switch)",
                  })}
                </span>
              </label>
            )}

            <ActionButton
              type="submit"
              variant="danger"
              dataLabel="ks-user-block-btn"
              loading={isPending && actioningId?.startsWith("user:")}
              disabled={isPending}
            >
              <i className="fa-solid fa-user-slash text-xs" aria-hidden="true" />
              <span>{t("ksBlockUserAccess", { defaultValue: "Block User AI Access" })}</span>
            </ActionButton>
          </form>

          {/* Top Consumers Today */}
          <div className="border-t border-md-outline-variant pt-2">
            <SafeBoundary
              variant="section"
              title={t("ksTopConsumersError", { defaultValue: "Top consumers table error" })}
            >
              <DataTable
                title={t("ksTopConsumersTitle", { defaultValue: "Top Token Consumers Today" })}
                compact
                bare
                loading={isLoading}
                skeletonRows={3}
                columns={topConsumerColumns}
                data={topConsumers}
                rowKey={(row) => row.consumer_id}
                emptyMessage={t("ksTopConsumersEmpty", {
                  defaultValue: "No user-attributed AI consumption recorded today.",
                })}
              />
            </SafeBoundary>
          </div>
        </section>

        {/* Active Blocked Users & Visitors */}
        <section className="xl:col-span-6">
          <SafeBoundary
            variant="section"
            title={t("ksBlockedUsersError", { defaultValue: "Blocked users table error" })}
          >
            <DataTable
              title={t("ksBlockedUsersTitle", { defaultValue: "Active User Kill Switches" })}
              subtitle={t("ksBlockedUsersSub", {
                defaultValue:
                  "Blocked users and visitor keys currently denied AI execution at Stage 0.",
              })}
              headerActions={
                <StatusBadge tone="danger">
                  {t("ksActiveCount", {
                    defaultValue: "{{count}} active",
                    count: blockedUsers.length,
                  })}
                </StatusBadge>
              }
              compact
              loading={isLoading}
              skeletonRows={4}
              columns={blockedUserColumns}
              data={blockedUsers}
              rowKey={(sw) => sw.id}
              emptyMessage={t("ksBlockedUsersEmpty", {
                defaultValue: "No users or visitors are currently blocked.",
              })}
            />
          </SafeBoundary>
        </section>
      </div>
    </div>
  );
}

export default KillSwitchPanel;
