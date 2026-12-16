import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";
import { CheckCircle2, RefreshCw, Sparkles, Wallet } from "lucide-react";
import { userAtom } from "@/Components/Atoms/AuthAtoms";
import {
  ActionButton,
  FieldError,
  FormErrorBanner,
  SafeBoundary,
} from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import { SectionHeader, StatusBadge } from "@/Components/UI/Primitives";
import { extractApiErrors } from "@/config/axios.js";
import { Checkouts } from "@/Management/Users/Users/Checkouts";
import {
  depositToWallet,
  fetchWallet,
  updateWalletSettings,
} from "@/services/financials.js";
import { fetchMyCheckouts } from "@/services/students.js";
import { notifyError, notifySuccess } from "@/utils/feedback.js";
import { formatCurrency } from "@/utils/i18nDynamic.js";

const PAYMENT_METHODS = ["cash", "bank_transfer", "card", "ccp", "baridimob"];
const QUICK_AMOUNTS = [1000, 2000, 5000, 10000];

export function MyCheckouts() {
  const { t } = useTranslation();
  const authUser = useAtomValue(userAtom);
  const [student, setStudent] = useState({});
  const [wallet, setWallet] = useState(null);
  const [togglingAuto, setTogglingAuto] = useState(false);
  const [depositOpen, setDepositOpen] = useState(false);
  const [amount, setAmount] = useState("2000");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [notes, setNotes] = useState("");
  const [autoSettle, setAutoSettle] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [autoSettleBanner, setAutoSettleBanner] = useState(null);

  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const requestIdRef = useRef(0);

  const checkoutColumns = useMemo(
    () => [
      { key: "group", header: t("groupName"), nowrap: false },
      { key: "price", header: t("price"), mono: true },
      { key: "discount", header: t("discount"), mono: true },
      { key: "balance", header: t("balanceLabel"), mono: true },
    ],
    [t]
  );

  const loadWallet = useCallback(async () => {
    if (!authUser?.id) return;
    try {
      const w = await fetchWallet(authUser.id);
      setWallet(w ?? null);
    } catch {
      // Wallet may be unavailable during early mount
    }
  }, [authUser?.id]);

  const loadCheckouts = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setIsLoading(true);
    setError("");
    try {
      const [data] = await Promise.all([fetchMyCheckouts(), loadWallet()]);
      if (requestId !== requestIdRef.current) return;
      if (Array.isArray(data)) {
        setStudent({
          user_id: authUser?.id,
          id: authUser?.student?.id ?? data[0]?.student_id,
          checkouts: data,
        });
      } else {
        setStudent({
          ...(data?.student ?? {}),
          id: data?.student?.id ?? authUser?.student?.id,
          user_id: data?.student?.user_id ?? authUser?.id,
        });
      }
    } catch (err) {
      if (requestId !== requestIdRef.current) return;
      setError(extractApiErrors(err).message);
    } finally {
      if (requestId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, [authUser?.id, authUser?.student?.id, loadWallet]);

  useEffect(() => {
    loadCheckouts();
    return () => {
      requestIdRef.current += 1;
    };
  }, [loadCheckouts]);

  const handleToggleAutoCheckout = async () => {
    if (!wallet?.id || togglingAuto) return;
    setTogglingAuto(true);
    try {
      const res = await updateWalletSettings(wallet.id, {
        auto_checkout: !wallet.auto_checkout,
      });
      setWallet(res?.wallet ?? res);
      notifySuccess(t("walletAutoCheckoutUpdated"));
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    } finally {
      setTogglingAuto(false);
    }
  };

  const handleDepositSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setFieldErrors({ amount: t("walletAmountInvalid") });
      setFormError(t("walletAmountInvalid"));
      return;
    }

    setSubmitting(true);
    setFormError("");
    setFieldErrors({});
    try {
      const res = await depositToWallet({
        student_user_id: authUser?.id,
        amount: numericAmount,
        payment_method: paymentMethod,
        notes: notes.trim() || undefined,
        auto_settle: autoSettle,
      });
      if (res?.wallet) {
        setWallet(res.wallet);
      }
      if (res?.auto_settlement?.settled_count > 0) {
        setAutoSettleBanner(res.auto_settlement);
      }
      notifySuccess(t("walletDepositSuccess"));
      setDepositOpen(false);
      loadCheckouts();
    } catch (err) {
      const parsed = extractApiErrors(err);
      setFormError(parsed.message);
      setFieldErrors(parsed.fieldErrors);
      notifyError(parsed.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeBoundary title={t("unableToLoadCheckouts")} onReset={loadCheckouts}>
      <Dialog
        open={depositOpen}
        onClose={() => setDepositOpen(false)}
        size="md"
        title={t("walletDepositAndAutoCheckout")}
        dataLabel="my-checkouts-wallet-deposit-dialog"
      >
        <form onSubmit={handleDepositSubmit} className="space-y-4" noValidate>
          <FormErrorBanner
            message={!Object.keys(fieldErrors).length ? formError : ""}
          />

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="student-wallet-deposit-amount"
                className="text-xs font-medium text-foreground"
              >
                {t("amount")}
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                {QUICK_AMOUNTS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setAmount(String(preset));
                      setFieldErrors((p) => ({ ...p, amount: undefined }));
                    }}
                    className="rounded-full border border-md-outline-variant bg-md-surface-container px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors hover:bg-md-surface-highest"
                  >
                    {formatCurrency(preset, "DZD")}
                  </button>
                ))}
              </div>
            </div>
            <input
              id="student-wallet-deposit-amount"
              type="number"
              min="1"
              step="any"
              data-label="wallet-deposit-amount"
              disabled={submitting}
              value={amount}
              onWheel={(e) => e.target.blur()}
              onChange={(e) => {
                setAmount(e.target.value);
                setFieldErrors((p) => ({ ...p, amount: undefined }));
              }}
              className="font-mono-num mt-1.5 h-10 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
            <FieldError error={fieldErrors.amount} />
          </div>

          <div>
            <label className="block text-xs font-medium text-foreground">
              {t("ledgerPaymentMethod")}
            </label>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {PAYMENT_METHODS.map((pm) => {
                const active = paymentMethod === pm;
                return (
                  <button
                    key={pm}
                    type="button"
                    onClick={() => setPaymentMethod(pm)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? "border-primary bg-md-primary-container text-md-on-primary-container"
                        : "border-md-outline-variant bg-md-surface-lowest text-muted hover:text-foreground"
                    }`}
                  >
                    {t(`paymentMethod_${pm}`, {
                      defaultValue: pm.replace(/_/g, " "),
                    })}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="student-wallet-deposit-notes"
              className="block text-xs font-medium text-foreground"
            >
              {t("walletDepositNotes")}
            </label>
            <input
              id="student-wallet-deposit-notes"
              type="text"
              data-label="wallet-deposit-notes"
              disabled={submitting}
              value={notes}
              placeholder={t("walletDepositNotesPlaceholder")}
              onChange={(e) => setNotes(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 rounded-2xl border border-md-outline-variant bg-md-surface-low px-3.5 py-2.5 text-xs text-foreground">
            <input
              type="checkbox"
              data-label="wallet-deposit-auto-settle"
              checked={autoSettle}
              onChange={(e) => setAutoSettle(e.target.checked)}
              className="h-4 w-4 rounded border-md-outline-variant accent-primary"
            />
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
            <span>{t("walletAutoSettleOnDeposit")}</span>
          </label>

          <div className="flex items-center justify-end gap-2.5 pt-1">
            <ActionButton
              type="button"
              variant="outline"
              onClick={() => setDepositOpen(false)}
            >
              {t("cancel")}
            </ActionButton>
            <ActionButton
              type="submit"
              variant="primary"
              dataLabel="wallet-deposit-submit"
              loading={submitting}
              loadingText={t("walletDepositing")}
            >
              <Wallet className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t("walletDepositSubmit")}</span>
            </ActionButton>
          </div>
        </form>
      </Dialog>

      <div className="w-full space-y-6">
        <SectionHeader
          title={t("checkoutsTitle")}
          subtitle={t("myCheckoutsSubtitle")}
          action={
            <ActionButton
              type="button"
              variant="secondary"
              size="sm"
              loading={isLoading}
              loadingText={t("refreshing")}
              onClick={loadCheckouts}
            >
              <RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t("refresh")}</span>
            </ActionButton>
          }
        />

        {wallet ? (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5">
            <div className="flex items-center gap-4">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-md-primary-container text-md-on-primary-container">
                <Wallet className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-muted">
                    {t("walletBalance")}
                  </span>
                  <StatusBadge
                    tone={wallet.auto_checkout ? "primary" : "neutral"}
                  >
                    {wallet.auto_checkout
                      ? t("walletAutoCheckoutOn")
                      : t("walletAutoCheckoutOff")}
                  </StatusBadge>
                </div>
                <p className="font-mono-num mt-0.5 text-2xl font-bold text-foreground">
                  {formatCurrency(wallet.balance ?? 0, "DZD")}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(wallet.auto_checkout)}
                aria-label={t("walletAutoCheckoutLabel")}
                data-label="my-checkouts-auto-checkout-toggle"
                disabled={togglingAuto}
                onClick={handleToggleAutoCheckout}
                className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-2 text-xs font-medium transition-colors ${
                  wallet.auto_checkout
                    ? "border-primary/40 bg-md-primary-container text-md-on-primary-container"
                    : "border-md-outline-variant bg-md-surface-low text-muted hover:text-foreground"
                }`}
              >
                <span>{t("walletAutoCheckoutLabel")}</span>
              </button>

              <ActionButton
                type="button"
                variant="primary"
                size="sm"
                dataLabel="my-checkouts-wallet-deposit"
                onClick={() => {
                  setFormError("");
                  setFieldErrors({});
                  setDepositOpen(true);
                }}
              >
                <Wallet className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t("walletDeposit")}</span>
              </ActionButton>
            </div>
          </div>
        ) : null}

        {autoSettleBanner ? (
          <div
            role="status"
            data-label="wallet-auto-settle-status"
            className="flex items-start gap-2.5 rounded-[20px] border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-800 dark:text-emerald-300"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>
              {t("walletAutoSettleResult", {
                count: autoSettleBanner.settled_count,
                amount: formatCurrency(autoSettleBanner.total_deducted ?? 0, "DZD"),
                remaining: formatCurrency(autoSettleBanner.remaining_balance ?? 0, "DZD"),
              })}
            </span>
          </div>
        ) : null}

        {isLoading || error ? (
          <DataTable
            columns={checkoutColumns}
            data={[]}
            loading={isLoading}
            skeletonRows={4}
            error={error}
            onRetry={loadCheckouts}
            retryLabel={t("commonRetry")}
            emptyMessage={t("noCheckoutsFound")}
          />
        ) : (
          <Checkouts student={student} getUser={loadCheckouts} hideWalletBar readOnly />
        )}
      </div>
    </SafeBoundary>
  );
}
