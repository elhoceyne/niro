import React, { useCallback, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ArrowRightLeft,
  Building2,
  CalendarCheck2,
  CreditCard,
  GraduationCap,
  Plus,
  Wallet,
} from "lucide-react";
import {
  ActionButton,
  CardGridSkeleton,
  FormErrorBanner,
  SafeBoundary,
} from "@/Components/Resilience";
import { Dialog } from "@/Components/UI/Dialog";
import {
  EmptyState,
  SectionHeader,
  StatusBadge,
} from "@/Components/UI/Primitives";
import { extractApiErrors } from "@/config/axios.js";
import {
  allocateParentWalletToSchool,
  depositGlobalParentWallet,
  depositParentChildWallet,
  fetchParentPortal,
  payParentChildCheckouts,
} from "@/services/niroPlatform.js";
import { confirmAction, notifyError, notifySuccess } from "@/utils/feedback.js";
import { formatCurrency, translateMonth, translateStatus } from "@/utils/i18nDynamic.js";

export function ParentPortal() {
  const { t } = useTranslation();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [depositTarget, setDepositTarget] = useState(null); // { child, schoolSection }
  const [depositAmount, setDepositAmount] = useState("2000");
  const [depositMethod, setDepositMethod] = useState("baridimob");
  const [autoSettle, setAutoSettle] = useState(true);
  const [globalTopupOpen, setGlobalTopupOpen] = useState(false);
  const [globalTopupAmount, setGlobalTopupAmount] = useState("5000");
  const [globalTopupMethod, setGlobalTopupMethod] = useState("baridimob");
  const [allocateTarget, setAllocateTarget] = useState(null); // { child, schoolSection }
  const [allocateAmount, setAllocateAmount] = useState("2000");
  const [allocateAutoSettle, setAllocateAutoSettle] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [payingSchoolKey, setPayingSchoolKey] = useState(null);
  const payingRef = useRef(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetchParentPortal();
      setData(res);
    } catch (err) {
      setError(extractApiErrors(err).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleDepositSubmit = async (e) => {
    e.preventDefault();
    if (!depositTarget || submitting) return;
    setSubmitting(true);
    try {
      await depositParentChildWallet({
        student_id: depositTarget.child.student_id,
        school_id: depositTarget.schoolSection.school.id,
        amount: Number(depositAmount || 0),
        payment_method: depositMethod,
        auto_settle: autoSettle,
      });
      notifySuccess(t("walletDepositSuccess", { defaultValue: "Wallet deposit completed." }));
      setDepositTarget(null);
      await load();
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleGlobalTopupSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    try {
      await depositGlobalParentWallet({
        amount: Number(globalTopupAmount || 0),
        payment_method: globalTopupMethod,
      });
      notifySuccess(t("walletDepositSuccess", { defaultValue: "Wallet deposit completed." }));
      setGlobalTopupOpen(false);
      await load();
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleAllocateSubmit = async (e) => {
    e.preventDefault();
    if (!allocateTarget || submitting) return;
    setSubmitting(true);
    try {
      await allocateParentWalletToSchool({
        student_id: allocateTarget.child.student_id,
        school_id: allocateTarget.schoolSection.school.id,
        amount: Number(allocateAmount || 0),
        auto_settle: allocateAutoSettle,
      });
      notifySuccess(t("walletAllocateSuccess", { defaultValue: "Funds allocated to school wallet." }));
      setAllocateTarget(null);
      await load();
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    } finally {
      setSubmitting(false);
    }
  };

  const handlePaySchoolCheckouts = async (child, schoolSection, method = "wallet") => {
    const unpaidIds = (schoolSection.checkouts || [])
      .filter((c) => Number(c.remaining ?? 0) > 0 && c.status !== "paid")
      .map((c) => c.id);
    if (unpaidIds.length === 0 || payingRef.current || payingSchoolKey) return;

    const confirmed = await confirmAction({
      title: t("parentPayCheckoutsConfirmTitle", { defaultValue: "Pay pending checkouts?" }),
      text: t("parentPayCheckoutsConfirmText", {
        defaultValue: "Settle {{count}} pending checkout(s) for {{school}}?",
        count: unpaidIds.length,
        school: schoolSection.school?.name || "",
      }),
      confirmText: t("confirmPayment", { defaultValue: "Confirm Payment" }),
      cancelText: t("cancel"),
      confirmButtonColor: "var(--primary)",
    });
    if (!confirmed) return;

    const lockKey = `${child.student_id}-${schoolSection.school.id}-${method}`;
    payingRef.current = true;
    setPayingSchoolKey(lockKey);
    try {
      await payParentChildCheckouts({
        student_id: child.student_id,
        school_id: schoolSection.school.id,
        checkout_ids: unpaidIds,
        payment_method: method,
      });
      notifySuccess(t("parentCheckoutPaidSuccess", { defaultValue: "Child checkouts settled." }));
      await load();
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    } finally {
      payingRef.current = false;
      setPayingSchoolKey(null);
    }
  };

  const children = data?.children || [];
  const parentWalletBalance = Number(data?.parent_wallet?.balance ?? 0);

  return (
    <SafeBoundary variant="section" onReset={load}>
      <div className="mx-auto w-full max-w-6xl space-y-6 p-4 md:p-6" data-label="parent-portal-page">
        <SectionHeader
          title={t("parentPortalTitle", { defaultValue: "Parent Multi-School Portal" })}
          subtitle={t("parentPortalDesc", {
            defaultValue: "Monitor your children's attendance, school wallets, and pending fees privately across each enrolled school.",
          })}
        />

        <div
          data-label="parent-global-wallet"
          className="flex flex-wrap items-center justify-between gap-4 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-4"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-md-primary-container text-md-on-primary-container">
              <Wallet className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs font-medium text-muted">
                {t("parentGlobalWallet", { defaultValue: "Global Parent Wallet" })}
              </div>
              <div className="font-mono-num text-xl font-bold text-foreground">
                {formatCurrency(parentWalletBalance, "DZD")}
              </div>
            </div>
          </div>
          <ActionButton
            size="sm"
            variant="primary"
            dataLabel="parent-global-topup-btn"
            onClick={() => {
              setGlobalTopupAmount("5000");
              setGlobalTopupMethod("baridimob");
              setGlobalTopupOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            <span>{t("topUpGlobalWallet", { defaultValue: "Top Up Global Wallet" })}</span>
          </ActionButton>
        </div>

        {error && <FormErrorBanner message={error} />}

        {loading ? (
          <CardGridSkeleton count={2} />
        ) : children.length === 0 ? (
          <EmptyState
            title={t("parentNoChildren", { defaultValue: "No linked children found" })}
            description={t("parentNoChildrenHint", {
              defaultValue: "Ask your school administrator to link your child's student profile to your parent account.",
            })}
          />
        ) : (
          <div className="space-y-6">
            {children.map((child) => (
              <section
                key={child.student_id}
                data-label={`parent-child-${child.student_id}`}
                className="space-y-4 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-md-outline-variant pb-3">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 items-center justify-center rounded-full bg-md-primary-container text-md-on-primary-container">
                      <GraduationCap className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="text-base font-semibold text-foreground">
                        {child.firstname} {child.lastname}
                      </h2>
                      <p className="text-xs text-muted">{child.level_label || child.email}</p>
                    </div>
                  </div>
                  <StatusBadge tone="primary">
                    {child.schools.length} {t("schools", { defaultValue: "School(s)" })}
                  </StatusBadge>
                </div>

                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  {child.schools.map((sc) => {
                    const unpaidCount = (sc.checkouts || []).filter(
                      (c) => Number(c.remaining ?? 0) > 0 && c.status !== "paid"
                    ).length;

                    return (
                      <div
                        key={sc.school.id}
                        className="flex flex-col justify-between gap-3 rounded-2xl border border-md-outline-variant bg-md-surface-low p-4 text-xs"
                      >
                        <div className="space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground">
                              <Building2 className="h-4 w-4 text-primary" />
                              {sc.school.name}
                            </span>
                            <div className="flex items-center gap-1.5">
                              <StatusBadge tone="primary" className="font-mono-num">
                                <Wallet className="me-1 inline h-3 w-3" />
                                {formatCurrency(sc.wallet?.balance ?? 0, "DZD")}
                              </StatusBadge>
                              <StatusBadge tone={sc.total_debt > 0 ? "danger" : "success"} className="font-mono-num">
                                {sc.total_debt > 0
                                  ? `${t("debt", { defaultValue: "Debt" })}: ${formatCurrency(sc.total_debt, "DZD")}`
                                  : translateStatus("paid")}
                              </StatusBadge>
                            </div>
                          </div>

                          <div>
                            <div className="mb-1 font-medium text-muted">
                              {t("enrolledGroups", { defaultValue: "Enrolled Groups" })} ({sc.groups.length})
                            </div>
                            <div className="space-y-1">
                              {sc.groups.map((g) => (
                                <div key={g.id} className="flex items-center justify-between rounded-xl bg-md-surface-lowest px-2.5 py-1.5">
                                  <span className="truncate font-medium text-foreground">
                                    {g.name} ({g.module})
                                  </span>
                                  <StatusBadge tone={g.debt > 0 ? "danger" : "success"} className="font-mono-num">
                                    {g.debt > 0 ? formatCurrency(g.debt, "DZD") : translateStatus(g.status)}
                                  </StatusBadge>
                                </div>
                              ))}
                            </div>
                          </div>

                          {sc.recent_presences?.length > 0 && (
                            <div>
                              <div className="mb-1 inline-flex items-center gap-1 font-medium text-muted">
                                <CalendarCheck2 className="h-3.5 w-3.5" />
                                {t("recentAttendance", { defaultValue: "Recent Attendance" })}
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {sc.recent_presences.slice(0, 5).map((p) => (
                                  <StatusBadge
                                    key={p.id}
                                    tone={p.status === "present" ? "success" : "danger"}
                                  >
                                    {p.group_name}: {translateStatus(p.status)}
                                  </StatusBadge>
                                ))}
                              </div>
                            </div>
                          )}

                          {sc.checkouts?.length > 0 && (
                            <div>
                              <div className="mb-1 font-medium text-muted">
                                {t("checkouts", { defaultValue: "Checkouts" })}
                              </div>
                              <div className="space-y-1">
                                {sc.checkouts.slice(0, 4).map((c) => (
                                  <div key={c.id} className="flex items-center justify-between text-[11px]">
                                    <span className="truncate text-foreground">
                                      {c.group_name} — {translateMonth(c.month)}
                                    </span>
                                    <span className="font-mono-num text-muted">
                                      {c.remaining > 0
                                        ? formatCurrency(c.remaining, "DZD")
                                        : translateStatus("paid")}
                                    </span>
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center justify-end gap-2 border-t border-md-outline-variant pt-3">
                          <ActionButton
                            size="xs"
                            variant="secondary"
                            dataLabel={`parent-deposit-${child.student_id}-${sc.school.id}`}
                            onClick={() => {
                              setDepositTarget({ child, schoolSection: sc });
                              setDepositAmount("2000");
                              setDepositMethod("baridimob");
                              setAutoSettle(true);
                            }}
                          >
                            <Wallet className="h-3.5 w-3.5" />
                            <span>{t("depositWallet", { defaultValue: "Deposit Wallet" })}</span>
                          </ActionButton>
                          {parentWalletBalance > 0 && (
                            <ActionButton
                              size="xs"
                              variant="outline"
                              dataLabel={`parent-allocate-${child.student_id}-${sc.school.id}`}
                              onClick={() => {
                                setAllocateTarget({ child, schoolSection: sc });
                                setAllocateAmount(String(Math.min(2000, parentWalletBalance)));
                                setAllocateAutoSettle(true);
                              }}
                            >
                              <ArrowRightLeft className="h-3.5 w-3.5" />
                              <span>{t("allocateToSchool", { defaultValue: "Allocate from Parent Wallet" })}</span>
                            </ActionButton>
                          )}
                          {unpaidCount > 0 && (
                            <>
                              <ActionButton
                                size="xs"
                                variant="primary"
                                dataLabel={`parent-pay-${child.student_id}-${sc.school.id}`}
                                loading={payingSchoolKey === `${child.student_id}-${sc.school.id}-wallet`}
                                disabled={Boolean(payingSchoolKey)}
                                onClick={() => handlePaySchoolCheckouts(child, sc, "wallet")}
                              >
                                <CreditCard className="h-3.5 w-3.5" />
                                <span>{t("payFromWallet", { defaultValue: "Pay Checkouts" })}</span>
                              </ActionButton>
                              {parentWalletBalance > 0 && (
                                <ActionButton
                                  size="xs"
                                  variant="primary"
                                  dataLabel={`parent-pay-global-${child.student_id}-${sc.school.id}`}
                                  loading={payingSchoolKey === `${child.student_id}-${sc.school.id}-parent_wallet`}
                                  disabled={Boolean(payingSchoolKey)}
                                  onClick={() => handlePaySchoolCheckouts(child, sc, "parent_wallet")}
                                >
                                  <Wallet className="h-3.5 w-3.5" />
                                  <span>{t("payFromParentWallet", { defaultValue: "Pay from Parent Wallet" })}</span>
                                </ActionButton>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            ))}
          </div>
        )}

        <Dialog
          open={Boolean(depositTarget)}
          onClose={() => !submitting && setDepositTarget(null)}
          size="sm"
          dataLabel="parent-deposit-dialog"
          title={`${t("depositWallet", { defaultValue: "Deposit to Child Wallet" })} — ${depositTarget?.schoolSection?.school?.name || ""}`}
        >
          <form onSubmit={handleDepositSubmit} className="space-y-3 text-xs">
            <input
              type="number"
              min="1"
              value={depositAmount}
              onChange={(e) => setDepositAmount(e.target.value)}
              className="h-9 w-full rounded-xl border border-md-outline-variant px-3 font-mono-num"
              data-label="parent-deposit-amount"
              required
            />
            <select
              value={depositMethod}
              onChange={(e) => setDepositMethod(e.target.value)}
              className="h-9 w-full rounded-xl border border-md-outline-variant px-3"
              data-label="parent-deposit-method"
            >
              <option value="baridimob">BaridiMob</option>
              <option value="ccp">CCP</option>
              <option value="card">Card</option>
              <option value="cash">Cash</option>
            </select>
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={autoSettle}
                onChange={(e) => setAutoSettle(e.target.checked)}
                data-label="parent-deposit-auto-settle"
              />
              <span>{t("autoSettlePending", { defaultValue: "Automatically settle pending checkouts" })}</span>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <ActionButton
                type="button"
                variant="secondary"
                size="sm"
                dataLabel="parent-deposit-cancel"
                disabled={submitting}
                onClick={() => setDepositTarget(null)}
              >
                {t("cancel")}
              </ActionButton>
              <ActionButton
                type="submit"
                variant="primary"
                size="sm"
                loading={submitting}
                dataLabel="parent-deposit-confirm"
              >
                {t("confirmDeposit", { defaultValue: "Confirm Deposit" })}
              </ActionButton>
            </div>
          </form>
        </Dialog>

        <Dialog
          open={globalTopupOpen}
          onClose={() => !submitting && setGlobalTopupOpen(false)}
          size="sm"
          dataLabel="parent-global-topup-dialog"
          title={t("topUpGlobalWallet", { defaultValue: "Top Up Global Wallet" })}
        >
          <form onSubmit={handleGlobalTopupSubmit} className="space-y-3 text-xs">
            <input
              type="number"
              min="1"
              value={globalTopupAmount}
              onChange={(e) => setGlobalTopupAmount(e.target.value)}
              className="h-9 w-full rounded-xl border border-md-outline-variant px-3 font-mono-num"
              data-label="parent-global-topup-amount"
              required
            />
            <select
              value={globalTopupMethod}
              onChange={(e) => setGlobalTopupMethod(e.target.value)}
              className="h-9 w-full rounded-xl border border-md-outline-variant px-3"
              data-label="parent-global-topup-method"
            >
              <option value="baridimob">BaridiMob</option>
              <option value="ccp">CCP</option>
              <option value="card">Card</option>
              <option value="cash">Cash</option>
            </select>
            <div className="flex justify-end gap-2 pt-2">
              <ActionButton
                type="button"
                variant="secondary"
                size="sm"
                dataLabel="parent-global-topup-cancel"
                disabled={submitting}
                onClick={() => setGlobalTopupOpen(false)}
              >
                {t("cancel")}
              </ActionButton>
              <ActionButton type="submit" variant="primary" size="sm" loading={submitting} dataLabel="parent-global-topup-confirm">
                {t("confirmDeposit", { defaultValue: "Confirm Deposit" })}
              </ActionButton>
            </div>
          </form>
        </Dialog>

        <Dialog
          open={Boolean(allocateTarget)}
          onClose={() => !submitting && setAllocateTarget(null)}
          size="sm"
          dataLabel="parent-allocate-dialog"
          title={`${t("allocateToSchool", { defaultValue: "Allocate from Parent Wallet" })} — ${allocateTarget?.schoolSection?.school?.name || ""}`}
        >
          <form onSubmit={handleAllocateSubmit} className="space-y-3 text-xs">
            <div className="rounded-xl bg-md-surface-low px-3 py-2 text-muted">
              {t("parentGlobalWallet", { defaultValue: "Global Parent Wallet" })}:{" "}
              <span className="font-mono-num font-semibold text-foreground">
                {formatCurrency(parentWalletBalance, "DZD")}
              </span>
            </div>
            <input
              type="number"
              min="1"
              max={parentWalletBalance > 0 ? parentWalletBalance : undefined}
              value={allocateAmount}
              onChange={(e) => setAllocateAmount(e.target.value)}
              className="h-9 w-full rounded-xl border border-md-outline-variant px-3 font-mono-num"
              data-label="parent-allocate-amount"
              required
            />
            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={allocateAutoSettle}
                onChange={(e) => setAllocateAutoSettle(e.target.checked)}
                data-label="parent-allocate-auto-settle"
              />
              <span>{t("autoSettlePending", { defaultValue: "Automatically settle pending checkouts" })}</span>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <ActionButton
                type="button"
                variant="secondary"
                size="sm"
                dataLabel="parent-allocate-cancel"
                disabled={submitting}
                onClick={() => setAllocateTarget(null)}
              >
                {t("cancel")}
              </ActionButton>
              <ActionButton type="submit" variant="primary" size="sm" loading={submitting} dataLabel="parent-allocate-confirm">
                {t("confirm", { defaultValue: "Confirm" })}
              </ActionButton>
            </div>
          </form>
        </Dialog>
      </div>
    </SafeBoundary>
  );
}

export default ParentPortal;
