import React, { useState } from "react";
import { useAtomValue } from "jotai";
import { z } from "zod";
import { userAtom } from "@/Components/Atoms/AuthAtoms";
import {
  ActionButton,
  DetailSkeleton,
  FieldError,
  FormErrorBanner,
  SafeBoundary,
  TableSkeleton,
} from "@/Components/Resilience";
import { requiredString, validateSchema } from "@/utils/validation.js";

const DURATION_OPTIONS = [
  { value: "", label: "Until manually lifted" },
  { value: "60", label: "1 hour" },
  { value: "360", label: "6 hours" },
  { value: "1440", label: "24 hours" },
  { value: "10080", label: "7 days" },
];

const userKillSchema = z.object({
  target_id: requiredString("User ID or Visitor Key").max(120, "Target ID is too long"),
  reason: z.string().trim().max(500, "Reason must be 500 characters or fewer"),
  duration_minutes: z.string(),
  global: z.boolean(),
});

function formatNum(value) {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n.toLocaleString() : "0";
}

export function KillSwitchPanel({
  schoolId,
  schoolName,
  killSwitches,
  onStatusChanged,
}) {
  const currentUser = useAtomValue(userAtom);
  const role = currentUser?.role || window.localStorage.getItem("role") || "";
  const isPlatformAdmin = role === "admin";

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

  if (isLoading && !status) {
    return <DetailSkeleton />;
  }

  const globalState = status?.global || {};
  const schoolState = status?.school || {};
  const blockedUsers = Array.isArray(status?.blocked_users) ? status.blocked_users : [];
  const topConsumers = Array.isArray(status?.top_consumers_today) ? status.top_consumers_today : [];

  const tokensToday = Number(schoolState.tokens_used_today ?? 0);
  const dailyBudget = Number(schoolState.daily_token_budget ?? 50000);
  const dailyPct =
    dailyBudget > 0 ? Math.min(100, Math.round((tokensToday / dailyBudget) * 1000) / 10) : 0;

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
        <div className="flex flex-col gap-3 rounded-xl border border-danger/30 bg-danger/5 p-3.5 sm:flex-row sm:items-center sm:justify-between">
          <FormErrorBanner message={error} className="flex-1 border-0 bg-transparent p-0" />
          <ActionButton variant="secondary" onClick={reload}>
            Retry
          </ActionButton>
        </div>
      )}

      {/* Tier 1 & Tier 2 Emergency Kill Switches */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Tier 1: Global Platform Kill Switch */}
        <section
          className={`rounded-2xl border p-5 shadow-xs ${
            globalState.killed
              ? "border-danger/50 bg-danger/5"
              : "border-border bg-surface"
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
            <div>
              <div className="flex items-center gap-2">
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-danger/10 text-danger">
                  <i className="fa-solid fa-power-off text-sm" />
                </span>
                <div>
                  <h2 className="text-base font-bold text-foreground">
                    Tier 1: Global Platform Kill Switch
                  </h2>
                  <p className="text-xs text-muted">
                    Halts ALL Gemini API traffic across every school immediately.
                  </p>
                </div>
              </div>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                globalState.killed
                  ? "bg-danger text-white"
                  : "bg-success/15 text-success"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  globalState.killed ? "bg-white" : "bg-success"
                }`}
              />
              {globalState.killed ? "KILLED" : "OPERATIONAL"}
            </span>
          </div>

          <div className="mt-4 space-y-3">
            {globalState.env_forced && (
              <div className="rounded-xl border border-danger/30 bg-danger/10 px-3 py-2 text-xs font-semibold text-danger">
                Forced ON via <code>GOOGLE_GEMINI_KILL_SWITCH=true</code> in backend environment.
              </div>
            )}

            {globalState.killed && globalState.reason && (
              <div className="rounded-xl border border-danger/20 bg-surface px-3 py-2 text-xs text-foreground">
                <span className="font-semibold text-danger">Reason:</span> {globalState.reason}
              </div>
            )}

            {isPlatformAdmin ? (
              <>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-muted">
                      Emergency Reason
                    </label>
                    <input
                      type="text"
                      value={globalReason}
                      onChange={(e) => setGlobalReason(e.target.value)}
                      placeholder="e.g. Invoice spike protection"
                      className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-muted">
                      Auto-Expire
                    </label>
                    <select
                      value={globalDuration}
                      onChange={(e) => setGlobalDuration(e.target.value)}
                      className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
                    >
                      {DURATION_OPTIONS.map((opt) => (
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
                      loading={isPending && actioningId === "global"}
                      disabled={isPending}
                      onClick={() => handleGlobalAction(true)}
                    >
                      <i className="fa-solid fa-skull-crossbones text-xs" />
                      <span>Emergency Stop Global AI</span>
                    </ActionButton>
                  ) : (
                    <ActionButton
                      variant="success"
                      loading={isPending && actioningId === "global"}
                      disabled={isPending || Boolean(globalState.env_forced)}
                      onClick={() => handleGlobalAction(false)}
                    >
                      <i className="fa-solid fa-play text-xs" />
                      <span>Resume Global AI</span>
                    </ActionButton>
                  )}
                </div>
              </>
            ) : (
              <p className="text-xs text-muted">
                Platform-wide kill switch controls are restricted to platform administrators.
              </p>
            )}
          </div>
        </section>

        {/* Tier 2: Per-School Kill Switch & Daily Circuit Breaker */}
        <section
          className={`rounded-2xl border p-5 shadow-xs ${
            schoolState.killed
              ? "border-danger/50 bg-danger/5"
              : "border-border bg-surface"
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-warning/15 text-warning">
                <i className="fa-solid fa-school-lock text-sm" />
              </span>
              <div>
                <h2 className="text-base font-bold text-foreground">
                  Tier 2: School Kill Switch ({schoolName || "Selected School"})
                </h2>
                <p className="text-xs text-muted">
                  Stops AI calls for this school only + auto-trips at daily cap.
                </p>
              </div>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                schoolState.killed
                  ? "bg-danger text-white"
                  : "bg-success/15 text-success"
              }`}
            >
              {schoolState.killed ? "KILLED" : "ACTIVE"}
            </span>
          </div>

          <div className="mt-4 space-y-3">
            {/* Daily circuit breaker meter */}
            <div className="rounded-xl border border-border bg-canvas p-3">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-foreground">Daily Token Circuit Breaker</span>
                <span className="font-mono text-muted">
                  {formatNum(tokensToday)} / {formatNum(dailyBudget)} ({dailyPct}%)
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-surface-elevated">
                <div
                  className={`h-full transition-all ${
                    dailyPct >= 90 ? "bg-danger" : dailyPct >= 70 ? "bg-warning" : "bg-primary"
                  }`}
                  style={{ width: `${dailyPct}%` }}
                />
              </div>
              <p className="mt-1.5 text-[11px] text-muted">
                Per-user daily cap: {formatNum(schoolState.per_user_daily_request_limit ?? 30)} requests /{" "}
                {formatNum(schoolState.per_user_daily_token_limit ?? 5000)} tokens
              </p>
            </div>

            {schoolState.killed && schoolState.reason && (
              <div className="rounded-xl border border-danger/20 bg-surface px-3 py-2 text-xs text-foreground">
                <span className="font-semibold text-danger">Status:</span> {schoolState.reason}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-muted">
                  School Pause Reason
                </label>
                <input
                  type="text"
                  value={schoolReason}
                  onChange={(e) => setSchoolReason(e.target.value)}
                  placeholder="e.g. Updating curriculum catalog"
                  className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-muted">
                  Auto-Expire
                </label>
                <select
                  value={schoolDuration}
                  onChange={(e) => setSchoolDuration(e.target.value)}
                  className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
                >
                  {DURATION_OPTIONS.map((opt) => (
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
                  loading={isPending && actioningId === "school"}
                  disabled={isPending || !schoolId}
                  onClick={() => handleSchoolAction(true)}
                >
                  <i className="fa-solid fa-hand text-xs" />
                  <span>Kill School AI</span>
                </ActionButton>
              ) : (
                <ActionButton
                  variant="success"
                  loading={isPending && actioningId === "school"}
                  disabled={isPending || !schoolId}
                  onClick={() => handleSchoolAction(false)}
                >
                  <i className="fa-solid fa-play text-xs" />
                  <span>Resume School AI</span>
                </ActionButton>
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Tier 3: Per-User & Visitor Kill Switches */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Top Consumers Today + Manual Block Form */}
        <section className="space-y-4 rounded-2xl border border-border bg-surface p-5 shadow-xs xl:col-span-6">
          <div className="border-b border-border pb-3">
            <h2 className="text-base font-bold text-foreground">
              Tier 3: Block User / Visitor
            </h2>
            <p className="text-xs text-muted">
              Suspend abusive authenticated users or public visitor keys with 1 click.
            </p>
          </div>

          <form onSubmit={handleBlockUserSubmit} noValidate className="space-y-3">
            <FormErrorBanner message={userBanner} />

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-semibold text-foreground">
                  User ID or Visitor Key
                </label>
                <input
                  type="text"
                  value={userForm.target_id}
                  onChange={(e) => {
                    setUserForm((p) => ({ ...p, target_id: e.target.value }));
                    setUserErrors((p) => ({ ...p, target_id: undefined }));
                  }}
                  placeholder="UUID or visitor key"
                  className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
                />
                <FieldError error={userErrors.target_id} />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-foreground">
                  Duration
                </label>
                <select
                  value={userForm.duration_minutes}
                  onChange={(e) => setUserForm((p) => ({ ...p, duration_minutes: e.target.value }))}
                  className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
                >
                  {DURATION_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-foreground">Reason</label>
              <input
                type="text"
                value={userForm.reason}
                onChange={(e) => setUserForm((p) => ({ ...p, reason: e.target.value }))}
                placeholder="Excessive token usage / automated scraping"
                className="w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none"
              />
              <FieldError error={userErrors.reason} />
            </div>

            {isPlatformAdmin && (
              <label className="flex items-center gap-2 text-xs font-medium text-foreground">
                <input
                  type="checkbox"
                  checked={userForm.global}
                  onChange={(e) => setUserForm((p) => ({ ...p, global: e.target.checked }))}
                  className="h-4 w-4 rounded border-border text-danger"
                />
                <span>Block across ALL schools (global user kill switch)</span>
              </label>
            )}

            <ActionButton
              type="submit"
              variant="danger"
              loading={isPending && actioningId?.startsWith("user:")}
              disabled={isPending}
            >
              <i className="fa-solid fa-user-slash text-xs" />
              <span>Block User AI Access</span>
            </ActionButton>
          </form>

          {/* Top Consumers Today */}
          <div className="border-t border-border pt-4">
            <h3 className="mb-2 text-xs font-bold uppercase tracking-wide text-muted">
              Top Token Consumers Today
            </h3>
            <SafeBoundary variant="inline" fallback={<TableSkeleton rows={3} columns={4} />}>
              {topConsumers.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border px-3 py-4 text-center text-xs text-muted">
                  No user-attributed AI consumption recorded today.
                </p>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-border">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-surface-elevated text-[11px] uppercase text-muted">
                      <tr>
                        <th className="px-3 py-2">User / Visitor</th>
                        <th className="px-3 py-2">Requests</th>
                        <th className="px-3 py-2">Tokens</th>
                        <th className="px-3 py-2 text-end">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {topConsumers.map((row) => (
                        <tr key={row.consumer_id} className="hover:bg-surface-elevated/40">
                          <td className="max-w-[160px] truncate px-3 py-2 font-mono text-foreground">
                            {row.consumer_id}
                          </td>
                          <td className="px-3 py-2 text-muted">{formatNum(row.requests_today)}</td>
                          <td className="px-3 py-2 font-semibold text-foreground">
                            {formatNum(row.tokens_today)}
                          </td>
                          <td className="px-3 py-2 text-end">
                            <ActionButton
                              variant="danger"
                              className="px-2.5 py-1 text-[11px]"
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
                              Kill AI
                            </ActionButton>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </SafeBoundary>
          </div>
        </section>

        {/* Active Blocked Users & Visitors */}
        <section className="rounded-2xl border border-border bg-surface p-5 shadow-xs xl:col-span-6">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div>
              <h2 className="text-base font-bold text-foreground">
                Active User Kill Switches
              </h2>
              <p className="text-xs text-muted">
                Blocked users and visitor keys currently denied AI execution at Stage 0.
              </p>
            </div>
            <span className="rounded-full bg-danger/10 px-2.5 py-0.5 text-xs font-bold text-danger">
              {blockedUsers.length} active
            </span>
          </div>

          <div className="mt-4">
            <SafeBoundary variant="inline" fallback={<TableSkeleton rows={4} columns={4} />}>
              {blockedUsers.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border px-4 py-10 text-center text-xs text-muted">
                  No users or visitors are currently blocked.
                </div>
              ) : (
                <div className="overflow-x-auto rounded-xl border border-border">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-surface-elevated text-[11px] uppercase text-muted">
                      <tr>
                        <th className="px-3 py-2">Target</th>
                        <th className="px-3 py-2">Scope</th>
                        <th className="px-3 py-2">Reason</th>
                        <th className="px-3 py-2 text-end">Restore</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {blockedUsers.map((sw) => (
                        <tr key={sw.id} className="hover:bg-surface-elevated/40">
                          <td className="max-w-[140px] truncate px-3 py-2.5 font-mono text-foreground">
                            {sw.target_id}
                          </td>
                          <td className="px-3 py-2.5">
                            <span className="rounded-full bg-surface-elevated px-2 py-0.5 text-[10px] font-semibold uppercase text-muted">
                              {sw.school_id ? "School" : "Global"}
                            </span>
                          </td>
                          <td className="max-w-[180px] truncate px-3 py-2.5 text-muted">
                            {sw.reason || "—"}
                          </td>
                          <td className="px-3 py-2.5 text-end">
                            <ActionButton
                              variant="secondary"
                              className="px-2.5 py-1 text-[11px]"
                              loading={isPending && actioningId === `remove:${sw.id}`}
                              disabled={isPending}
                              onClick={async () => {
                                const res = await removeUserSwitch(sw.id);
                                if (res?.success) onStatusChanged?.();
                              }}
                            >
                              Restore
                            </ActionButton>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </SafeBoundary>
          </div>
        </section>
      </div>
    </div>
  );
}

export default KillSwitchPanel;
