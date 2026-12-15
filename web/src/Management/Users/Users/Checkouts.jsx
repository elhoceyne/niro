import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { useReactToPrint } from "react-to-print";
import { CheckCircle2, Sparkles, Wallet } from "lucide-react";
import { CheckoutReceipt } from "@/Components/Receipts/CheckoutReceipt";
import {
  ActionButton,
  FieldError,
  FormErrorBanner,
  SafeBoundary,
} from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import { IconButton, StatusBadge } from "@/Components/UI/Primitives";
import { extractApiErrors } from "@/config/axios.js";
import { useStudentCheckouts, usePayCheckouts, usePayBySession } from "@/hooks/useUsers.js";
import {
  depositToWallet,
  fetchWallet,
  updateWalletSettings,
} from "@/services/financials.js";
import { notifyError, notifySuccess } from "@/utils/feedback.js";
import { formatCurrency } from "@/utils/i18nDynamic.js";
import { nonNegativeNumberSchema, validateSchema } from "@/utils/validation.js";

const PAYMENT_METHODS = ["cash", "bank_transfer", "card", "ccp", "baridimob"];
const QUICK_AMOUNTS = [1000, 2000, 5000, 10000];

function enrichCheckouts(rawCheckouts, studentGroups, groupId) {
  const groupsById = new Map((studentGroups ?? []).map((g) => [String(g.id), g]));
  return (rawCheckouts ?? [])
    .filter((c) => !groupId || String(c.group_id ?? c.group?.id) === String(groupId))
    .map((checkout) => {
      const fallbackGroup = groupsById.get(String(checkout.group_id));
      const group = checkout.group?.teacher ? checkout.group : fallbackGroup ?? checkout.group;
      let balance = checkout.balance;
      if (balance === undefined || balance === null) {
        const pivot = group?.pivot;
        if (pivot && group) {
          const nbSessions = pivot.nb_session ?? 0;
          const pricePerMonth = group.price_per_month ?? 0;
          const discount = checkout.discount ?? 0;
          const totalSessions = group.nb_session || 1;
          balance =
            Math.round(((nbSessions * (pricePerMonth - discount)) / totalSessions) * 100) /
            100;
        } else {
          balance = 0;
        }
      }
      return { ...checkout, group, balance };
    });
}

export function Checkouts({
  student,
  getUser,
  groupId,
  title,
  headerActions,
  hideWalletBar = false,
}) {
  const { t } = useTranslation();
  const [receipts, setReceipts] = useState([]);
  const [step, setStep] = useState("checkouts");
  const [paid, setPaid] = useState({});
  const [groups, setGroups] = useState({});
  const [rowErrors, setRowErrors] = useState({});
  const [formError, setFormError] = useState("");
  const componentRef = useRef(null);

  const [wallet, setWallet] = useState(null);
  const [togglingAuto, setTogglingAuto] = useState(false);
  const [depositOpen, setDepositOpen] = useState(false);
  const [depositAmount, setDepositAmount] = useState("2000");
  const [depositMethod, setDepositMethod] = useState("cash");
  const [depositNotes, setDepositNotes] = useState("");
  const [autoSettle, setAutoSettle] = useState(true);
  const [depositSubmitting, setDepositSubmitting] = useState(false);
  const [depositError, setDepositError] = useState("");
  const [depositFieldErrors, setDepositFieldErrors] = useState({});
  const [autoSettleBanner, setAutoSettleBanner] = useState(null);

  const hasPreloadedCheckouts = Array.isArray(student?.checkouts);
  const {
    checkouts: remoteCheckouts,
    isLoading: remoteLoading,
    error: remoteError,
    reload,
  } = useStudentCheckouts(hasPreloadedCheckouts ? null : student?.id, groupId);

  const checkouts = useMemo(() => {
    if (hasPreloadedCheckouts) {
      return enrichCheckouts(student.checkouts, student.groups, groupId);
    }
    return remoteCheckouts ?? [];
  }, [hasPreloadedCheckouts, student?.checkouts, student?.groups, groupId, remoteCheckouts]);

  const targetUserId = student?.user_id || student?.user?.id || checkouts?.[0]?.student?.user_id;

  const loadWallet = useCallback(async () => {
    if (hideWalletBar || !targetUserId) return;
    try {
      const w = await fetchWallet(targetUserId);
      setWallet(w ?? null);
    } catch {
      // Ignore if caller lacks wallet view permission
    }
  }, [hideWalletBar, targetUserId]);

  useEffect(() => {
    loadWallet();
  }, [loadWallet]);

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
    if (depositSubmitting) return;

    const numericAmount = Number(depositAmount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setDepositFieldErrors({ amount: t("walletAmountInvalid") });
      setDepositError(t("walletAmountInvalid"));
      return;
    }

    setDepositSubmitting(true);
    setDepositError("");
    setDepositFieldErrors({});
    try {
      const res = await depositToWallet({
        ...(student?.id ? { student_id: student.id } : {}),
        ...(targetUserId ? { student_user_id: targetUserId } : {}),
        amount: numericAmount,
        payment_method: depositMethod,
        notes: depositNotes.trim() || undefined,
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
      if (getUser) {
        getUser();
      } else {
        reload();
      }
    } catch (err) {
      const parsed = extractApiErrors(err);
      setDepositError(parsed.message);
      setDepositFieldErrors(parsed.fieldErrors);
      notifyError(parsed.message);
    } finally {
      setDepositSubmitting(false);
    }
  };

  const onPaySuccess = (receipt) => {
    setReceipts((prev) => [...prev, receipt]);
    setStep("checkout-receipt");
    setGroups({});
    setPaid({});
    setRowErrors({});
    setFormError("");
    loadWallet();
  };

  const {
    dispatch: payDebt,
    isPending: payDebtPending,
    error: debtError,
  } = usePayCheckouts(onPaySuccess);
  const {
    dispatch: paySession,
    isPending: paySessionPending,
    error: sessionError,
  } = usePayBySession(student?.id, onPaySuccess);

  const loading = payDebtPending || paySessionPending;

  const handlePrint = useReactToPrint({
    contentRef: componentRef,
    onAfterPrint: () => {
      notifySuccess(t("printingCompletedSuccess"));
      if (getUser) {
        getUser();
      } else {
        reload();
      }
      setStep("checkouts");
      setReceipts([]);
    },
  });

  const handlePay = async (event) => {
    event.preventDefault();
    setRowErrors({});
    setFormError("");

    const nextErrors = {};
    const checkoutsToPay = [];

    for (const key of Object.keys(paid)) {
      const entry = paid[key];
      const original = checkouts.find((c) => String(c.id) === String(key));
      const maxPrice = Number(original?.price ?? entry.price ?? 0);
      const alreadyPaid = Number(original?.paid_price ?? 0);

      const debtRowSchema = z
        .object({
          discount: nonNegativeNumberSchema("Discount").refine(
            (d) => d <= maxPrice,
            t("discountCannotExceed", { max: maxPrice })
          ),
          paid_price: nonNegativeNumberSchema("Paid price").refine(
            (p) => p > 0,
            t("paidPriceGtZero")
          ),
        })
        .refine(
          (vals) => vals.paid_price <= Math.max(0, maxPrice - vals.discount - alreadyPaid),
          {
            path: ["paid_price"],
            message: t("paidPriceExceedsBalance"),
          }
        );

      const validation = validateSchema(debtRowSchema, {
        discount: entry.discount ?? 0,
        paid_price: entry.paid_price ?? 0,
      });

      if (!validation.success) {
        nextErrors[key] = validation.message;
      } else {
        checkoutsToPay.push({
          id: key,
          paid_price: validation.data.paid_price,
          discount: validation.data.discount,
        });
      }
    }

    const groupsToPay = [];
    for (const key of Object.keys(groups)) {
      const entry = groups[key];
      const sessionRowSchema = z.object({
        paid_price: nonNegativeNumberSchema("Paid price"),
        nb_paid_session: nonNegativeNumberSchema("Sessions"),
      });
      const validation = validateSchema(sessionRowSchema, {
        paid_price: entry.paid_price ?? 0,
        nb_paid_session: entry.nb_paid_session ?? 0,
      });
      if (!validation.success) {
        nextErrors[`group-${key}`] = validation.message;
      } else {
        groupsToPay.push({
          id: key,
          paid_price: validation.data.paid_price,
          nb_paid_session: validation.data.nb_paid_session,
        });
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setRowErrors(nextErrors);
      setFormError(Object.values(nextErrors)[0]);
      return;
    }

    if (checkoutsToPay.length > 0) {
      await payDebt({ checkouts: checkoutsToPay });
    }
    if (groupsToPay.length > 0) {
      await paySession({ groups: groupsToPay });
    }
  };

  const isRemoteLoading = !hasPreloadedCheckouts && remoteLoading;
  const actionErrorMessage = formError || debtError || sessionError;

  const columns = [
    {
      key: "group",
      header: t("groupName"),
      nowrap: false,
      render: (checkout) => {
        const remaining =
          (checkout.price ?? 0) - (checkout.discount ?? 0) - (checkout.paid_price ?? 0);
        const groupObj = checkout.group;
        const rowError = rowErrors[checkout.id] || rowErrors[`group-${groupObj?.id}`];

        return (
          <div className="flex items-center gap-3">
            {remaining > 0 ? (
              <input
                type="checkbox"
                checked={Boolean(paid[checkout.id])}
                aria-label={t("selectItem", { name: groupObj?.module || t("checkoutLabel") })}
                className="h-4 w-4 rounded border-md-outline-variant accent-primary text-primary focus:ring-2 focus:ring-primary"
                onChange={(event) => {
                  setPaid((prev) => {
                    const newPaid = { ...prev };
                    if (event.target.checked) {
                      newPaid[checkout.id] = {
                        ...checkout,
                        paid_price: remaining,
                      };
                    } else {
                      delete newPaid[checkout.id];
                    }
                    return newPaid;
                  });
                }}
              />
            ) : (
              <input
                type="checkbox"
                checked={Boolean(groupObj?.id && groups[groupObj.id])}
                disabled={!groupObj?.id}
                aria-label={t("selectItem", { name: groupObj?.module || t("sessionLabel") })}
                className="h-4 w-4 rounded border-md-outline-variant accent-primary text-primary focus:ring-2 focus:ring-primary"
                onChange={(event) => {
                  if (!groupObj?.id) return;
                  setGroups((prev) => {
                    const newGroup = { ...prev };
                    if (event.target.checked) {
                      newGroup[groupObj.id] = {
                        paid_price: groupObj.price_per_month ?? 0,
                        nb_paid_session: groupObj.nb_session ?? 0,
                      };
                    } else {
                      delete newGroup[groupObj.id];
                    }
                    return newGroup;
                  });
                }}
              />
            )}
            <div>
              <span className="font-semibold text-foreground">
                {groupObj?.module} {groupObj?.type} {groupObj?.teacher?.user?.firstname}
              </span>
              <FieldError error={rowError} />
            </div>
          </div>
        );
      },
    },
    {
      key: "price",
      header: t("price"),
      mono: true,
      render: (checkout) => {
        const remaining =
          (checkout.price ?? 0) - (checkout.discount ?? 0) - (checkout.paid_price ?? 0);
        const groupObj = checkout.group;

        if (paid[checkout.id]) {
          return (
            <div className="inline-flex items-center gap-1.5">
              <IconButton
                tone="neutral"
                size="sm"
                aria-label={t("decreaseAmount")}
                onClick={() => {
                  const stepAmt = (checkout.price ?? 0) / (groupObj?.nb_session || 1);
                  setPaid((prev) => {
                    const next = { ...prev };
                    const current = Number(next[checkout.id]?.paid_price ?? 0);
                    next[checkout.id] = {
                      ...next[checkout.id],
                      paid_price: Math.max(0, current - stepAmt),
                    };
                    return next;
                  });
                }}
              >
                <i className="fa-solid fa-minus" aria-hidden="true" />
              </IconButton>
              <input
                type="number"
                aria-label={t("paidPrice")}
                onWheel={(event) => event.target.blur()}
                max={Math.max(
                  0,
                  (checkout.price ?? 0) -
                    Number(paid[checkout.id].discount ?? 0) -
                    (checkout.paid_price ?? 0)
                )}
                min={0}
                value={paid[checkout.id].paid_price}
                className="font-mono-num w-20 rounded-xl border border-md-outline-variant bg-md-surface-lowest px-2 py-1 text-center text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                onChange={(event) => {
                  const val = event.target.value;
                  setPaid((prev) => ({
                    ...prev,
                    [checkout.id]: {
                      ...prev[checkout.id],
                      paid_price: val === "" ? "" : Number(val),
                    },
                  }));
                }}
              />
              <IconButton
                tone="neutral"
                size="sm"
                aria-label={t("increaseAmount")}
                onClick={() => {
                  const stepAmt = (checkout.price ?? 0) / (groupObj?.nb_session || 1);
                  setPaid((prev) => {
                    const next = { ...prev };
                    const maxAllowed = Math.max(
                      0,
                      (checkout.price ?? 0) -
                        Number(next[checkout.id]?.discount ?? 0) -
                        (checkout.paid_price ?? 0)
                    );
                    const current = Number(next[checkout.id]?.paid_price ?? 0);
                    next[checkout.id] = {
                      ...next[checkout.id],
                      paid_price: Math.min(maxAllowed, current + stepAmt),
                    };
                    return next;
                  });
                }}
              >
                <i className="fa-solid fa-plus" aria-hidden="true" />
              </IconButton>
            </div>
          );
        }

        if (groupObj?.id && groups[groupObj.id]) {
          return (
            <div className="inline-flex items-center gap-1.5">
              <IconButton
                tone="neutral"
                size="sm"
                aria-label={t("decreaseSession")}
                onClick={() => {
                  const stepAmt =
                    (groupObj.price_per_month ?? 0) / (groupObj.nb_session || 1);
                  setGroups((prev) => {
                    const current = prev[groupObj.id];
                    return {
                      ...prev,
                      [groupObj.id]: {
                        paid_price: Math.max(0, current.paid_price - stepAmt),
                        nb_paid_session: Math.max(0, current.nb_paid_session - 1),
                      },
                    };
                  });
                }}
              >
                <i className="fa-solid fa-minus" aria-hidden="true" />
              </IconButton>
              <p className="w-20 text-center text-sm">{groups[groupObj.id].paid_price}</p>
              <IconButton
                tone="neutral"
                size="sm"
                aria-label={t("increaseSession")}
                onClick={() => {
                  const stepAmt =
                    (groupObj.price_per_month ?? 0) / (groupObj.nb_session || 1);
                  setGroups((prev) => {
                    const current = prev[groupObj.id];
                    return {
                      ...prev,
                      [groupObj.id]: {
                        paid_price: Math.max(0, current.paid_price + stepAmt),
                        nb_paid_session: Math.max(0, current.nb_paid_session + 1),
                      },
                    };
                  });
                }}
              >
                <i className="fa-solid fa-plus" aria-hidden="true" />
              </IconButton>
            </div>
          );
        }

        return remaining;
      },
    },
    {
      key: "discount",
      header: t("discount"),
      mono: true,
      render: (checkout) =>
        paid[checkout.id] ? (
          <input
            type="number"
            aria-label={t("discount")}
            onWheel={(event) => event.target.blur()}
            max={checkout.price}
            min={0}
            value={paid[checkout.id].discount ?? 0}
            className="font-mono-num w-20 rounded-xl border border-md-outline-variant bg-md-surface-lowest px-2 py-1 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            onChange={(event) => {
              const val = event.target.value;
              const numDiscount = val === "" ? 0 : Number(val);
              setPaid((prev) => ({
                ...prev,
                [checkout.id]: {
                  ...prev[checkout.id],
                  discount: val === "" ? "" : numDiscount,
                  paid_price: Math.max(
                    0,
                    (checkout.price ?? 0) - numDiscount - (checkout.paid_price ?? 0)
                  ),
                },
              }));
            }}
          />
        ) : (
          checkout.discount
        ),
    },
    {
      key: "balance",
      header: t("balanceLabel"),
      mono: true,
      accessor: "balance",
    },
  ];

  return (
    <SafeBoundary>
      {!hideWalletBar ? (
        <Dialog
          open={depositOpen}
          onClose={() => setDepositOpen(false)}
          size="md"
          title={t("walletDepositAndAutoCheckout")}
          dataLabel="checkouts-wallet-deposit-dialog"
        >
          <form onSubmit={handleDepositSubmit} className="space-y-4" noValidate>
            <FormErrorBanner
              message={!Object.keys(depositFieldErrors).length ? depositError : ""}
            />

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="checkouts-wallet-deposit-amount"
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
                        setDepositAmount(String(preset));
                        setDepositFieldErrors((p) => ({ ...p, amount: undefined }));
                      }}
                      className="rounded-full border border-md-outline-variant bg-md-surface-container px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors hover:bg-md-surface-highest"
                    >
                      {formatCurrency(preset, "DZD")}
                    </button>
                  ))}
                </div>
              </div>
              <input
                id="checkouts-wallet-deposit-amount"
                type="number"
                min="1"
                step="any"
                data-label="wallet-deposit-amount"
                disabled={depositSubmitting}
                value={depositAmount}
                onWheel={(e) => e.target.blur()}
                onChange={(e) => {
                  setDepositAmount(e.target.value);
                  setDepositFieldErrors((p) => ({ ...p, amount: undefined }));
                }}
                className="font-mono-num mt-1.5 h-10 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
              <FieldError error={depositFieldErrors.amount} />
            </div>

            <div>
              <label className="block text-xs font-medium text-foreground">
                {t("ledgerPaymentMethod")}
              </label>
              <div className="mt-1.5 flex flex-wrap gap-2">
                {PAYMENT_METHODS.map((pm) => {
                  const active = depositMethod === pm;
                  return (
                    <button
                      key={pm}
                      type="button"
                      onClick={() => setDepositMethod(pm)}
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
                htmlFor="checkouts-wallet-deposit-notes"
                className="block text-xs font-medium text-foreground"
              >
                {t("walletDepositNotes")}
              </label>
              <input
                id="checkouts-wallet-deposit-notes"
                type="text"
                data-label="wallet-deposit-notes"
                disabled={depositSubmitting}
                value={depositNotes}
                placeholder={t("walletDepositNotesPlaceholder")}
                onChange={(e) => setDepositNotes(e.target.value)}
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
                loading={depositSubmitting}
                loadingText={t("walletDepositing")}
              >
                <Wallet className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t("walletDepositSubmit")}</span>
              </ActionButton>
            </div>
          </form>
        </Dialog>
      ) : null}

      <div className="block w-full space-y-3">
        {!hideWalletBar && wallet ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-md-outline-variant bg-md-surface-low px-4 py-3">
            <div className="flex items-center gap-3">
              <Wallet className="h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
              <div>
                <span className="text-xs font-medium text-muted">
                  {t("walletBalance")}:{" "}
                </span>
                <span className="font-mono-num text-sm font-bold text-foreground">
                  {formatCurrency(wallet.balance ?? 0, "DZD")}
                </span>
              </div>
              <StatusBadge tone={wallet.auto_checkout ? "primary" : "neutral"}>
                {wallet.auto_checkout
                  ? t("walletAutoCheckoutOn")
                  : t("walletAutoCheckoutOff")}
              </StatusBadge>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(wallet.auto_checkout)}
                data-label="checkouts-auto-checkout-toggle"
                disabled={togglingAuto}
                onClick={handleToggleAutoCheckout}
                className="rounded-full border border-md-outline-variant bg-md-surface-lowest px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-md-surface-high"
              >
                {t("walletAutoCheckoutLabel")}
              </button>
              <ActionButton
                type="button"
                variant="secondary"
                size="xs"
                dataLabel="checkouts-wallet-deposit"
                onClick={() => {
                  setDepositError("");
                  setDepositFieldErrors({});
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
            className="flex items-start gap-2.5 rounded-[20px] border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-xs text-emerald-800 dark:text-emerald-300"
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

        <FormErrorBanner message={actionErrorMessage} />

        {step === "checkouts" ? (
          <>
            <DataTable
              title={title}
              headerActions={headerActions}
              columns={columns}
              data={checkouts}
              rowKey={(checkout, idx) => checkout.id ?? idx}
              getRowTone={(checkout) =>
                checkout.balance > 0
                  ? "default"
                  : checkout.balance < 0
                    ? "danger"
                    : "group"
              }
              loading={isRemoteLoading}
              skeletonRows={4}
              error={remoteError}
              onRetry={!hasPreloadedCheckouts ? reload : undefined}
              retryLabel={t("commonRetry")}
              emptyMessage={t("noCheckoutsFound")}
            />

            {(Object.keys(paid).length > 0 || Object.keys(groups).length > 0) && (
              <div className="mt-4 flex justify-center gap-4">
                <ActionButton
                  type="button"
                  loading={loading}
                  onClick={handlePay}
                  className="w-full"
                >
                  {t("payAction")}
                </ActionButton>
              </div>
            )}
          </>
        ) : step === "checkout-receipt" ? (
          <div className="space-y-4">
            <div ref={componentRef} className="flex w-full flex-col gap-4">
              {receipts.map((receipt, index) => (
                <div key={index} className="w-full">
                  <CheckoutReceipt receipt={receipt} />
                </div>
              ))}
            </div>
            <div className="flex w-full flex-row gap-4">
              <ActionButton
                type="button"
                onClick={handlePrint}
                className="w-full"
              >
                <i className="fa-solid fa-print" aria-hidden="true" />
                <span>{t("printAction")}</span>
              </ActionButton>
              <ActionButton
                type="button"
                variant="secondary"
                onClick={() => {
                  setStep("checkouts");
                  setReceipts([]);
                  getUser?.();
                }}
              >
                {t("doneAction")}
              </ActionButton>
            </div>
          </div>
        ) : null}
      </div>
    </SafeBoundary>
  );
}
