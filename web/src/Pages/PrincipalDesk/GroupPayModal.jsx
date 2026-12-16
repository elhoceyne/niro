import React, { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useReactToPrint } from "react-to-print";
import {
  CalendarRange,
  CheckCircle2,
  CreditCard,
  Layers,
  Printer,
} from "lucide-react";
import { CheckoutReceipt } from "@/Components/Receipts/CheckoutReceipt";
import { ActionButton, FormErrorBanner } from "@/Components/Resilience";
import { Dialog } from "@/Components/UI/Dialog";
import { SegmentedTabs, StatusBadge } from "@/Components/UI/Primitives";
import { SessionPriceStepper } from "@/Components/UI/SessionPriceStepper";
import { extractApiErrors } from "@/config/axios.js";
import { payStudentGroup } from "@/services/principalDesk.js";
import { notifyError, notifySuccess } from "@/utils/feedback.js";
import { formatCurrency, translateMonth } from "@/utils/i18nDynamic.js";

const PAYMENT_METHODS = ["cash", "wallet", "baridimob", "ccp", "bank_transfer", "card"];

export function GroupPayModal({
  open,
  onClose,
  student,
  group,
  wallet,
  checkouts = [],
  onSuccess,
}) {
  const { t } = useTranslation();
  const receiptRef = useRef(null);
  const lastOpenKeyRef = useRef(null);

  const pendingCheckouts = useMemo(
    () =>
      (checkouts || []).filter(
        (c) =>
          String(c.group_id) === String(group?.id) &&
          Number(c.remaining ?? 0) > 0 &&
          c.status !== "paid"
      ),
    [checkouts, group?.id]
  );

  const [mode, setMode] = useState("settle_existing");
  const [selectedCheckoutId, setSelectedCheckoutId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [amount, setAmount] = useState("0");
  const [discount, setDiscount] = useState("0");
  const [discountBearer, setDiscountBearer] = useState("both");
  const [exclusionStatus, setExclusionStatus] = useState("none");
  const [discountReason, setDiscountReason] = useState("");
  const [periodsCount, setPeriodsCount] = useState(1);
  const [sessionsCount, setSessionsCount] = useState(1);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [receipt, setReceipt] = useState(null);

  const handlePrint = useReactToPrint({
    contentRef: receiptRef,
    suppressErrors: true,
    onAfterPrint: () => {
      notifySuccess(t("printingCompletedSuccess", { defaultValue: "Receipt printed." }));
    },
  });

  // Reset form only when opening the modal (or switching groups), never when post-payment refresh updates props
  useEffect(() => {
    if (!open || !group) {
      lastOpenKeyRef.current = null;
      return;
    }
    const openKey = `${group.id}`;
    if (lastOpenKeyRef.current === openKey) {
      return;
    }
    lastOpenKeyRef.current = openKey;
    setError("");
    setReceipt(null);
    setPaymentMethod("cash");
    setDiscountBearer("both");
    setExclusionStatus("none");
    setDiscountReason("");
    setNotes("");
    setPeriodsCount(1);
    setSessionsCount(1);

    if (pendingCheckouts.length > 0) {
      const first = pendingCheckouts[0];
      setMode("settle_existing");
      setSelectedCheckoutId(String(first.id));
      setDiscount(String(first.discount ?? 0));
      setAmount(String(first.remaining ?? 0));
    } else {
      setMode("advance_periods");
      setSelectedCheckoutId("");
      setDiscount("0");
      setAmount(String(Number(group.price_per_month ?? 0)));
    }
  }, [open, group, pendingCheckouts]);

  const activeCheckout = useMemo(
    () =>
      pendingCheckouts.find((c) => String(c.id) === String(selectedCheckoutId)) ||
      pendingCheckouts[0] ||
      null,
    [pendingCheckouts, selectedCheckoutId]
  );

  const sessionPrice = useMemo(() => {
    if (mode === "settle_existing" && activeCheckout) {
      if (Number(activeCheckout.session_price) > 0) {
        return Number(activeCheckout.session_price);
      }
      const nb = Number(activeCheckout.nb_session || group?.nb_session || 0);
      const pr = Number(activeCheckout.price || 0);
      if (nb > 0 && pr > 0) return Math.round((pr / nb) * 100) / 100;
    }
    const gPrice = Number(group?.price_per_month ?? 0);
    const gSessions = Math.max(1, Number(group?.nb_session ?? 4));
    return gPrice > 0 ? Math.round((gPrice / gSessions) * 100) / 100 : 1;
  }, [activeCheckout, group?.nb_session, group?.price_per_month, mode]);

  const maxSettlePay = useMemo(() => {
    if (!activeCheckout) return undefined;
    return Math.max(
      0,
      Number(activeCheckout.price ?? 0) -
        Number(discount || 0) -
        Number(activeCheckout.paid_price ?? 0)
    );
  }, [activeCheckout, discount]);

  const maxAdvancePay = useMemo(() => {
    const gross = Number(group?.price_per_month ?? 0) * Math.max(1, Number(periodsCount || 1));
    return Math.max(0, gross - Number(discount || 0));
  }, [discount, group?.price_per_month, periodsCount]);

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError("");
    if (nextMode === "settle_existing" && activeCheckout) {
      setDiscount(String(activeCheckout.discount ?? 0));
      setAmount(String(activeCheckout.remaining ?? 0));
    } else if (nextMode === "advance_periods") {
      setDiscount("0");
      setExclusionStatus("none");
      setAmount(String(Math.round(Number(group?.price_per_month ?? 0) * periodsCount)));
    } else if (nextMode === "by_sessions") {
      const perSession =
        Number(group?.price_per_month ?? 0) / Math.max(1, Number(group?.nb_session ?? 4));
      setDiscount("0");
      setExclusionStatus("none");
      setAmount(String(Math.round(perSession * sessionsCount)));
    }
  };

  const handleCheckoutChange = (cid) => {
    setSelectedCheckoutId(cid);
    const found = pendingCheckouts.find((c) => String(c.id) === String(cid));
    if (found) {
      setDiscount(String(found.discount ?? 0));
      setAmount(String(found.remaining ?? 0));
    }
  };

  const handleExclusionChange = (nextExcl) => {
    if (mode === "by_sessions") {
      setExclusionStatus("none");
      return;
    }
    setExclusionStatus(nextExcl);
    if (nextExcl !== "none") {
      const targetPrice =
        mode === "settle_existing" && activeCheckout
          ? Math.max(0, Number(activeCheckout.price ?? 0) - Number(activeCheckout.paid_price ?? 0))
          : Number(group?.price_per_month ?? 0) * Math.max(1, Number(periodsCount || 1));
      setDiscount(String(targetPrice));
      setAmount("0");
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting || !student?.id || !group?.id) return;

    setSubmitting(true);
    setError("");
    try {
      const payload = {
        student_id: student.id,
        group_id: group.id,
        mode,
        payment_method: paymentMethod,
        discount: Number(discount || 0),
        ...(mode !== "by_sessions"
          ? {
              discount_bearer: discountBearer,
              discount_reason: discountReason.trim() || undefined,
              exclusion_status: exclusionStatus,
              notes: notes.trim() || undefined,
            }
          : {}),
      };
      if (mode === "settle_existing") {
        if (!activeCheckout?.id) {
          setError(
            t("deskNoPendingGroupCheckout", {
              defaultValue:
                "No pending checkout exists for this group. Switch to Advance Periods or By Sessions.",
            })
          );
          setSubmitting(false);
          return;
        }
        payload.checkout_id = activeCheckout.id;
        payload.amount = Number(amount || 0);
      } else if (mode === "advance_periods") {
        payload.periods_count = Number(periodsCount || 1);
        payload.amount = Number(amount || 0);
      } else {
        payload.sessions_count = Number(sessionsCount || 1);
        payload.amount = Number(amount || 0);
      }

      const res = await payStudentGroup(payload);
      notifySuccess(res?.message || t("deskCheckoutPaidSuccess", { defaultValue: "Payment saved." }));
      setReceipt(res?.receipt || null);
      await onSuccess?.();
      if (!res?.receipt) {
        onClose?.();
      }
    } catch (err) {
      const parsed = extractApiErrors(err);
      setError(parsed.message);
      notifyError(parsed.message);
    } finally {
      setSubmitting(false);
    }
  };

  const modeTabs = [
    {
      id: "settle_existing",
      label: t("deskPayModeSettle", { defaultValue: "Settle / Waive" }),
      icon: CreditCard,
      dataLabel: "group-pay-mode-settle",
    },
    {
      id: "advance_periods",
      label: t("deskPayModeAdvance", { defaultValue: "Advance Periods" }),
      icon: CalendarRange,
      dataLabel: "group-pay-mode-advance",
    },
    {
      id: "by_sessions",
      label: t("deskPayModeSessions", { defaultValue: "By Sessions" }),
      icon: Layers,
      dataLabel: "group-pay-mode-sessions",
    },
  ];

  const walletBalance = Number(wallet?.balance ?? 0);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="lg"
      dataLabel="desk-group-pay-dialog"
      title={
        <div className="flex flex-wrap items-center gap-2">
          <CreditCard className="h-4 w-4 text-primary" aria-hidden="true" />
          <span>
            {t("deskPayGroupTitle", { defaultValue: "Pay for Group" })}: {group?.name || group?.module}
          </span>
        </div>
      }
    >
      {receipt ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-2xl border border-success/30 bg-success/10 px-4 py-3 text-sm text-success">
            <span className="inline-flex items-center gap-2 font-semibold">
              <CheckCircle2 className="h-4 w-4" />
              {t("deskPaymentRecorded", { defaultValue: "Payment recorded cleanly" })}
            </span>
            <StatusBadge tone="success" className="font-mono-num">
              {formatCurrency(receipt.total ?? 0, "DZD")}
            </StatusBadge>
          </div>
          <div className="max-h-[380px] overflow-auto rounded-2xl border border-md-outline-variant bg-white p-3">
            <div ref={receiptRef}>
              <CheckoutReceipt receipt={receipt} />
            </div>
          </div>
          <div className="flex items-center justify-end gap-2">
            <ActionButton
              type="button"
              variant="secondary"
              size="sm"
              onClick={handlePrint}
              dataLabel="group-pay-print-receipt"
            >
              <Printer className="h-4 w-4" />
              <span>{t("printReceipt", { defaultValue: "Print Receipt" })}</span>
            </ActionButton>
            <ActionButton
              type="button"
              variant="primary"
              size="sm"
              onClick={onClose}
              dataLabel="group-pay-done"
            >
              {t("done", { defaultValue: "Done" })}
            </ActionButton>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-md-outline-variant bg-md-surface-low px-3.5 py-2.5 text-xs">
            <div>
              <div className="font-semibold text-foreground">
                {[student?.firstname, student?.lastname].filter(Boolean).join(" ") || "Student"}
              </div>
              <div className="text-muted">
                {group?.teacher_name} · {formatCurrency(group?.price_per_month ?? 0, "DZD")} / {group?.nb_session ?? 4} {t("sessions", { defaultValue: "sessions" })}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge tone={walletBalance >= 0 ? "primary" : "danger"} className="font-mono-num">
                {t("wallet", { defaultValue: "Wallet" })}: {formatCurrency(walletBalance, "DZD")}
              </StatusBadge>
              <StatusBadge tone={Number(group?.debt ?? 0) > 0 ? "danger" : "success"} className="font-mono-num">
                {t("debt", { defaultValue: "Debt" })}: {formatCurrency(group?.debt ?? 0, "DZD")}
              </StatusBadge>
            </div>
          </div>

          <SegmentedTabs items={modeTabs} activeId={mode} onChange={switchMode} size="sm" />

          {error && <FormErrorBanner message={error} />}

          {mode === "settle_existing" && (
            <div className="space-y-3">
              {pendingCheckouts.length === 0 ? (
                <div className="rounded-2xl border border-md-outline-variant bg-md-surface-container/60 p-3 text-xs text-muted">
                  <p className="font-medium text-foreground">
                    {t("deskNoPendingCheckoutGroup", {
                      defaultValue: "No pending checkouts are due for this group.",
                    })}
                  </p>
                  <p className="mt-1">
                    {t("deskSwitchAdvanceHint", {
                      defaultValue:
                        "Use Advance Periods to pre-pay upcoming months or By Sessions to credit session packs.",
                    })}
                  </p>
                  <div className="mt-2 flex gap-2">
                    <ActionButton
                      type="button"
                      size="xs"
                      variant="primary"
                      onClick={() => switchMode("advance_periods")}
                    >
                      {t("deskPayModeAdvance", { defaultValue: "Advance Periods" })}
                    </ActionButton>
                    <ActionButton
                      type="button"
                      size="xs"
                      variant="secondary"
                      onClick={() => switchMode("by_sessions")}
                    >
                      {t("deskPayModeSessions", { defaultValue: "By Sessions" })}
                    </ActionButton>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      {t("checkout", { defaultValue: "Pending Checkout" })}
                    </label>
                    <select
                      data-label="group-pay-checkout-select"
                      value={selectedCheckoutId}
                      onChange={(e) => handleCheckoutChange(e.target.value)}
                      className="h-9 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 text-xs text-foreground"
                    >
                      {pendingCheckouts.map((c) => (
                        <option key={c.id} value={c.id}>
                          {translateMonth(c.month)} — {formatCurrency(c.remaining, "DZD")} ({c.status})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-muted">
                      {t("amountToPay", { defaultValue: "Amount to Pay (DZD)" })}
                    </label>
                    <SessionPriceStepper
                      dataLabel="group-pay-amount"
                      ariaLabel={t("amountToPay", { defaultValue: "Amount to Pay (DZD)" })}
                      value={amount}
                      min={0}
                      max={maxSettlePay}
                      sessionPrice={sessionPrice}
                      showHint
                      onChange={(nextVal) => setAmount(nextVal)}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {mode === "advance_periods" && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-muted">
                  {t("periodsCount", { defaultValue: "Periods Count (1–12)" })}
                </label>
                <input
                  data-label="group-pay-periods-input"
                  type="number"
                  min="1"
                  max="12"
                  value={periodsCount}
                  onChange={(e) => {
                    const cnt = Math.max(1, Math.min(12, Number(e.target.value || 1)));
                    setPeriodsCount(cnt);
                    const total = Math.max(
                      0,
                      Math.round(Number(group?.price_per_month ?? 0) * cnt - Number(discount || 0))
                    );
                    setAmount(String(total));
                  }}
                  className="h-9 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 text-xs font-mono-num text-foreground"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted">
                  {t("amountToPay", { defaultValue: "Amount to Pay (DZD)" })}
                </label>
                <SessionPriceStepper
                  dataLabel="group-pay-advance-amount"
                  ariaLabel={t("amountToPay", { defaultValue: "Amount to Pay (DZD)" })}
                  value={amount}
                  min={0}
                  max={maxAdvancePay}
                  sessionPrice={sessionPrice}
                  showHint
                  onChange={(nextVal) => setAmount(nextVal)}
                />
              </div>
            </div>
          )}

          {mode === "by_sessions" && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-muted">
                  {t("sessionsCount", { defaultValue: "Sessions Count (1–50)" })}
                </label>
                <input
                  data-label="group-pay-sessions-input"
                  type="number"
                  min="1"
                  max="50"
                  value={sessionsCount}
                  onChange={(e) => {
                    const cnt = Math.max(1, Math.min(50, Number(e.target.value || 1)));
                    setSessionsCount(cnt);
                    const unit =
                      Number(group?.price_per_month ?? 0) /
                      Math.max(1, Number(group?.nb_session ?? 4));
                    setAmount(String(Math.max(0, Math.round(unit * cnt - Number(discount || 0)))));
                  }}
                  className="h-9 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 text-xs font-mono-num text-foreground"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-muted">
                  {t("amountToPay", { defaultValue: "Amount to Pay (DZD)" })}
                </label>
                <SessionPriceStepper
                  dataLabel="group-pay-sessions-amount"
                  ariaLabel={t("amountToPay", { defaultValue: "Amount to Pay (DZD)" })}
                  value={amount}
                  min={0}
                  sessionPrice={sessionPrice}
                  showHint
                  onChange={(nextVal) => setAmount(nextVal)}
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-muted">
                {t("paymentMethod", { defaultValue: "Payment Method" })}
              </label>
              <select
                data-label="group-pay-method-select"
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="h-9 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 text-xs text-foreground"
              >
                {PAYMENT_METHODS.map((pm) => (
                  <option key={pm} value={pm}>
                    {t(`method_${pm}`, { defaultValue: pm.toUpperCase() })}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted">
                {t("discount", { defaultValue: "Discount / Waiver (DZD)" })}
              </label>
              <SessionPriceStepper
                dataLabel="group-pay-discount"
                ariaLabel={t("discount", { defaultValue: "Discount / Waiver (DZD)" })}
                value={discount}
                min={0}
                max={
                  mode === "settle_existing" && activeCheckout
                    ? Math.max(0, Number(activeCheckout.price ?? 0) - Number(activeCheckout.paid_price ?? 0))
                    : mode === "advance_periods"
                      ? Number(group?.price_per_month ?? 0) * Math.max(1, Number(periodsCount || 1))
                      : Math.round(
                          (Number(group?.price_per_month ?? 0) /
                            Math.max(1, Number(group?.nb_session ?? 4))) *
                            Math.max(1, Number(sessionsCount || 1))
                        )
                }
                sessionPrice={sessionPrice}
                showHint
                onChange={(nextDiscount) => {
                  setDiscount(nextDiscount);
                  if (mode === "settle_existing" && activeCheckout) {
                    const numD = nextDiscount === "" ? 0 : Number(nextDiscount || 0);
                    setAmount(
                      Math.max(
                        0,
                        Number(activeCheckout.price ?? 0) - numD - Number(activeCheckout.paid_price ?? 0)
                      )
                    );
                  }
                }}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted">
                {t("discountBearer", { defaultValue: "Discount Absorbed By" })}
              </label>
              <select
                data-label="group-pay-bearer-select"
                value={discountBearer}
                disabled={mode === "by_sessions"}
                onChange={(e) => setDiscountBearer(e.target.value)}
                className="h-9 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 text-xs text-foreground disabled:cursor-not-allowed disabled:opacity-55"
              >
                <option value="both">{t("bearerBoth", { defaultValue: "Both (Shared)" })}</option>
                <option value="school">{t("bearerSchool", { defaultValue: "School Only (Teacher keeps full share)" })}</option>
                <option value="teacher">{t("bearerTeacher", { defaultValue: "Teacher Only" })}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-muted">
                {t("exclusionStatus", { defaultValue: "Payment Exclusion Status" })}
              </label>
              <select
                data-label="group-pay-exclusion-select"
                value={mode === "by_sessions" ? "none" : exclusionStatus}
                disabled={mode === "by_sessions"}
                onChange={(e) => handleExclusionChange(e.target.value)}
                className="h-9 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 text-xs text-foreground disabled:cursor-not-allowed disabled:opacity-55"
              >
                <option value="none">{t("exclusionNone", { defaultValue: "None (Normal)" })}</option>
                <option value="client_excluded">{t("exclusionClient", { defaultValue: "Client Excluded (School waives fee)" })}</option>
                <option value="teacher_excluded">{t("exclusionTeacher", { defaultValue: "Teacher Excluded (No teacher payout)" })}</option>
                <option value="both_excluded">{t("exclusionBoth", { defaultValue: "Both Excluded (Full Waiver)" })}</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-muted">
                {t("discountReason", { defaultValue: "Discount / Exclusion Reason" })}
              </label>
              <input
                data-label="group-pay-reason-input"
                type="text"
                value={discountReason}
                onChange={(e) => setDiscountReason(e.target.value)}
                placeholder={t("discountReasonPlaceholder", { defaultValue: "e.g., Teacher waived fee / Scholarship" })}
                className="h-9 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 text-xs text-foreground"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-muted">
              {t("notes", { defaultValue: "Notes" })}
            </label>
            <input
              data-label="group-pay-notes-input"
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="h-9 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 text-xs text-foreground"
            />
          </div>

          <div className="flex items-center justify-end gap-2 border-t border-md-outline-variant pt-3">
            <ActionButton
              type="button"
              variant="secondary"
              size="sm"
              dataLabel="group-pay-cancel"
              onClick={onClose}
              disabled={submitting}
            >
              {t("cancel", { defaultValue: "Cancel" })}
            </ActionButton>
            <ActionButton
              type="submit"
              variant="primary"
              size="sm"
              loading={submitting}
              disabled={mode === "settle_existing" && pendingCheckouts.length === 0}
              dataLabel="group-pay-submit"
            >
              {t("confirmPayment", { defaultValue: "Confirm Payment" })}
            </ActionButton>
          </div>
        </form>
      )}
    </Dialog>
  );
}
