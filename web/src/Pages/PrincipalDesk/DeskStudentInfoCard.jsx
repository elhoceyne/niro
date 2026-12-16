import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useReactToPrint } from "react-to-print";
import {
  Ban,
  CheckCircle2,
  CreditCard,
  GraduationCap,
  Phone,
  Plus,
  Printer,
  Sparkles,
  UserCheck,
  Wallet,
} from "lucide-react";
import { CheckoutReceipt } from "@/Components/Receipts/CheckoutReceipt";
import {
  ActionButton,
  FormErrorBanner,
  InlineSpinner,
} from "@/Components/Resilience";
import { Dialog } from "@/Components/UI/Dialog";
import { SearchInput, StatusBadge } from "@/Components/UI/Primitives";
import { SessionPriceStepper } from "@/Components/UI/SessionPriceStepper";
import { extractApiErrors } from "@/config/axios.js";
import {
  depositToWallet,
  updateWalletSettings,
} from "@/services/financials.js";
import {
  activateStudentAccount,
  stopStudentGroupWithSettlement,
} from "@/services/principalDesk.js";
import { createPresenceSheet, markPresence } from "@/services/sessions.js";
import { fetchUnenrolledGroups, registerInGroups } from "@/services/students.js";
import { payCheckouts } from "@/services/users.js";
import {
  confirmAction,
  notifyError,
  notifyInfo,
  notifySuccess,
} from "@/utils/feedback.js";
import {
  formatCurrency,
  translateMonth,
  translateStatus,
} from "@/utils/i18nDynamic.js";

const PAYMENT_METHODS = ["cash", "wallet", "baridimob", "ccp", "bank_transfer", "card"];
const DEPOSIT_METHODS = ["cash", "baridimob", "ccp", "bank_transfer", "card"];
const QUICK_AMOUNTS = [1000, 2000, 5000, 10000];

function formatLevelLabel(level) {
  if (!level) return "";
  return [level.education, level.year, level.specialty].filter(Boolean).join(" ").trim();
}

function getInitials(firstname, lastname) {
  const f = String(firstname || "").trim().charAt(0);
  const l = String(lastname || "").trim().charAt(0);
  return (f + l).toUpperCase() || "S";
}

function hasAnyPermission(permissions, candidates) {
  if (!Array.isArray(permissions) || permissions.length === 0) return false;
  if (permissions.includes("*")) return true;
  return candidates.some((perm) => permissions.includes(perm));
}

export function DeskStudentInfoCard({
  summary,
  isLoading = false,
  selectedSession = null,
  levels = [],
  permissions = [],
  onRefreshStudent,
  onRefreshOverview,
}) {
  const { t } = useTranslation();

  const student = summary?.student || null;
  const wallet = summary?.wallet || null;
  const paymentSummary = summary?.payment_summary || null;
  const studentGroups = useMemo(() => summary?.groups ?? [], [summary?.groups]);
  const checkouts = useMemo(() => summary?.checkouts ?? [], [summary?.checkouts]);

  const activeGroups = useMemo(
    () => studentGroups.filter((g) => g.status !== "stopped"),
    [studentGroups]
  );
  const unpaidCheckouts = useMemo(
    () => checkouts.filter((c) => Number(c.remaining ?? 0) > 0),
    [checkouts]
  );

  const canManageGroups = hasAnyPermission(permissions, [
    "students",
    "edit-students",
    "groups",
    "create-groups",
  ]);
  const canManageFinance = hasAnyPermission(permissions, ["financials", "students"]);
  const canMarkAttendance = hasAnyPermission(permissions, [
    "attendance",
    "create-attendance",
    "edit-attendance",
  ]);

  // Wallet auto-checkout switch
  const [togglingAuto, setTogglingAuto] = useState(false);
  const [markingPresent, setMarkingPresent] = useState(false);

  // 1. Register Group Dialog state
  const [registerOpen, setRegisterOpen] = useState(false);
  const [unenrolledGroups, setUnenrolledGroups] = useState([]);
  const [loadingUnenrolled, setLoadingUnenrolled] = useState(false);
  const [unenrolledError, setUnenrolledError] = useState("");
  const [levelFilter, setLevelFilter] = useState("all");
  const [groupSearch, setGroupSearch] = useState("");
  const [selectedRegisterMap, setSelectedRegisterMap] = useState({});
  const [submittingRegister, setSubmittingRegister] = useState(false);

  // 2. Stop Group Dialog state
  const [stopOpen, setStopOpen] = useState(false);
  const [stopGroupId, setStopGroupId] = useState("");
  const [stopError, setStopError] = useState("");
  const [submittingStop, setSubmittingStop] = useState(false);

  // 3. Checkouts Dialog state
  const [checkoutsOpen, setCheckoutsOpen] = useState(false);
  const [selectedPayMap, setSelectedPayMap] = useState({});
  const [checkoutMethod, setCheckoutMethod] = useState("cash");
  const [checkoutError, setCheckoutError] = useState("");
  const [submittingCheckout, setSubmittingCheckout] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const receiptRef = useRef(null);
  const [activatingStudent, setActivatingStudent] = useState(false);

  const handleActivateStudent = async () => {
    if (!student?.id || activatingStudent) return;
    setActivatingStudent(true);
    try {
      await activateStudentAccount(student.id);
      notifySuccess(t("studentActivatedSuccess", { defaultValue: "Student account activated." }));
      await refreshAll();
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    } finally {
      setActivatingStudent(false);
    }
  };

  // 4. Wallet Deposit Dialog state
  const [walletOpen, setWalletOpen] = useState(false);
  const [depositAmount, setDepositAmount] = useState("2000");
  const [depositMethod, setDepositMethod] = useState("cash");
  const [depositNotes, setDepositNotes] = useState("");
  const [autoSettle, setAutoSettle] = useState(true);
  const [walletError, setWalletError] = useState("");
  const [submittingWallet, setSubmittingWallet] = useState(false);

  const refreshAll = useCallback(async () => {
    await Promise.all([onRefreshStudent?.(), onRefreshOverview?.()]);
  }, [onRefreshOverview, onRefreshStudent]);

  // Close open dialogs when switching students
  useEffect(() => {
    setRegisterOpen(false);
    setStopOpen(false);
    setCheckoutsOpen(false);
    setWalletOpen(false);
    setReceipt(null);
  }, [student?.id]);

  // Check whether student belongs to armed session's group
  const sessionMembership = useMemo(() => {
    if (!selectedSession?.group_id || !student?.id) {
      return { belongs: false, isPresent: false };
    }
    const inGroups = activeGroups.some(
      (g) => String(g.id) === String(selectedSession.group_id)
    );
    const rosterEntry = (selectedSession.roster ?? []).find(
      (r) => String(r.student_id) === String(student.id)
    );
    const inRoster = Boolean(rosterEntry && rosterEntry.status !== "stopped");
    return {
      belongs: inGroups || inRoster,
      isPresent: rosterEntry?.attendance_status === "present",
    };
  }, [activeGroups, selectedSession, student?.id]);

  const handleToggleAutoCheckout = async () => {
    if (!wallet?.id || togglingAuto) return;
    setTogglingAuto(true);
    try {
      await updateWalletSettings(wallet.id, {
        auto_checkout: !wallet.auto_checkout,
      });
      notifySuccess(t("walletAutoCheckoutUpdated"));
      await onRefreshStudent?.();
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    } finally {
      setTogglingAuto(false);
    }
  };

  const handleQuickMarkPresent = async () => {
    if (!selectedSession || !student?.id || markingPresent) return;
    setMarkingPresent(true);
    try {
      let presenceId = selectedSession.presence_id;
      if (!presenceId) {
        const sheet = await createPresenceSheet({
          group_id: selectedSession.group_id,
          session_id: selectedSession.session_id,
          starts_at: selectedSession.starts_at,
          ends_at: selectedSession.ends_at,
        });
        presenceId = sheet?.id;
      }
      if (!presenceId) {
        throw new Error("Unable to create presence sheet.");
      }
      const res = await markPresence(presenceId, student.id);
      if (res?.message) {
        notifyInfo(res.message);
      } else {
        notifySuccess(
          t("deskMarkedPresentSuccess", {
            defaultValue: "Marked present in {{group}}.",
            group: selectedSession.group_name,
          })
        );
      }
      await refreshAll();
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    } finally {
      setMarkingPresent(false);
    }
  };

  // --- Register Group Handlers ---
  const loadUnenrolled = useCallback(async () => {
    if (!student?.id) return;
    setLoadingUnenrolled(true);
    setUnenrolledError("");
    try {
      const data = await fetchUnenrolledGroups(student.id);
      setUnenrolledGroups(Array.isArray(data) ? data : []);
    } catch (err) {
      setUnenrolledError(extractApiErrors(err).message);
    } finally {
      setLoadingUnenrolled(false);
    }
  }, [student?.id]);

  const openRegisterDialog = () => {
    setSelectedRegisterMap({});
    setLevelFilter(student?.level_id ? String(student.level_id) : "all");
    setGroupSearch("");
    setUnenrolledError("");
    setRegisterOpen(true);
    loadUnenrolled();
  };

  const levelOptions = useMemo(() => {
    const map = new Map();
    for (const lvl of levels ?? []) {
      if (lvl?.id) {
        map.set(String(lvl.id), formatLevelLabel(lvl) || String(lvl.id));
      }
    }
    for (const g of unenrolledGroups) {
      const lid = g.level_id ?? g.level?.id;
      if (lid && !map.has(String(lid))) {
        map.set(String(lid), formatLevelLabel(g.level) || String(lid));
      }
    }
    return Array.from(map.entries()).map(([id, label]) => ({ id, label }));
  }, [levels, unenrolledGroups]);

  const filteredUnenrolled = useMemo(() => {
    const q = groupSearch.trim().toLowerCase();
    return unenrolledGroups.filter((g) => {
      const gLevelId = String(g.level_id ?? g.level?.id ?? "");
      if (levelFilter !== "all" && gLevelId !== String(levelFilter)) {
        return false;
      }
      if (!q) return true;
      const teacher = [g.teacher?.user?.firstname, g.teacher?.user?.lastname]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      const label = [g.name, g.module, formatLevelLabel(g.level), teacher]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return label.includes(q);
    });
  }, [groupSearch, levelFilter, unenrolledGroups]);

  const toggleGroupSelection = (group) => {
    setSelectedRegisterMap((prev) => {
      const next = { ...prev };
      if (next[group.id]) {
        delete next[group.id];
      } else {
        const nbSession = Math.max(1, Number(group.nb_session ?? 1));
        const currentSession = Math.max(1, Number(group.current_nb_session ?? 1));
        const restSession = Number.isFinite(Number(group.rest_session))
          ? Number(group.rest_session)
          : Math.max(1, nbSession - currentSession + 1);
        next[group.id] = {
          ...group,
          rest_session: restSession,
          discount: 0,
        };
      }
      return next;
    });
  };

  const handleSubmitRegister = async (event) => {
    event.preventDefault();
    if (!student?.id || submittingRegister) return;
    const selectedList = Object.values(selectedRegisterMap);
    if (selectedList.length === 0) return;

    setSubmittingRegister(true);
    setUnenrolledError("");
    try {
      const payload = selectedList.map((g) => {
        const nbSession = Math.max(1, Number(g.nb_session ?? 1));
        const currentNbSession = Math.max(1, Number(g.current_nb_session ?? 1));
        const restSession = Number.isFinite(Number(g.rest_session))
          ? Math.max(0, Number(g.rest_session))
          : Math.max(1, nbSession - currentNbSession + 1);
        return {
          id: g.id,
          price_per_month: Number(g.price_per_month ?? 0),
          nb_session: nbSession,
          rest_session: restSession,
          discount: Math.max(0, Number(g.discount ?? 0)),
          current_month: Math.max(1, Number(g.current_month ?? 1)),
          current_nb_session: currentNbSession,
          percentage: Math.min(100, Math.max(0, Number(g.percentage ?? 0))),
        };
      });

      await registerInGroups(student.id, payload);
      notifySuccess(
        t("deskGroupRegisteredSuccess", {
          defaultValue: "Student registered in selected group(s).",
        })
      );
      setRegisterOpen(false);
      await refreshAll();
    } catch (err) {
      const parsed = extractApiErrors(err);
      setUnenrolledError(parsed.message);
      notifyError(parsed.message);
    } finally {
      setSubmittingRegister(false);
    }
  };

  // --- Stop Group Handlers ---
  const openStopDialog = () => {
    setStopGroupId(activeGroups[0]?.id ? String(activeGroups[0].id) : "");
    setStopError("");
    setStopOpen(true);
  };

  const handleSubmitStop = async (event) => {
    event.preventDefault();
    if (!student?.id || !stopGroupId || submittingStop) return;
    const targetGroup = activeGroups.find((g) => String(g.id) === String(stopGroupId));
    const fullName = [student.firstname, student.lastname].filter(Boolean).join(" ");

    const confirmed = await confirmAction({
      title: t("deskStopGroupConfirmTitle", { defaultValue: "Stop subscription?" }),
      text: t("deskStopGroupKeepDebtConfirmText", {
        defaultValue:
          "Stop {{student}}'s enrollment in {{group}}? Any remaining debt will stay recorded on their account.",
        student: fullName,
        group: targetGroup?.name || targetGroup?.module || "",
      }),
      confirmText: t("deskConfirmStopGroup", { defaultValue: "Stop Subscription" }),
      cancelText: t("cancel"),
    });
    if (!confirmed) return;

    setSubmittingStop(true);
    setStopError("");
    try {
      await stopStudentGroupWithSettlement(student.id, stopGroupId, {
        stop_settlement_mode: "keep_debt",
      });
      notifySuccess(
        t("deskGroupStoppedSuccess", { defaultValue: "Group subscription stopped." })
      );
      setStopOpen(false);
      await refreshAll();
    } catch (err) {
      const parsed = extractApiErrors(err);
      setStopError(parsed.message);
      notifyError(parsed.message);
    } finally {
      setSubmittingStop(false);
    }
  };

  // --- Checkouts Handlers ---
  const openCheckoutsDialog = () => {
    const initial = {};
    for (const c of unpaidCheckouts) {
      initial[c.id] = {
        paid_price: Number(c.remaining ?? 0),
        discount: Number(c.discount ?? 0),
      };
    }
    setSelectedPayMap(initial);
    setCheckoutMethod("cash");
    setCheckoutError("");
    setReceipt(null);
    setCheckoutsOpen(true);
  };

  const handleToggleCheckout = (checkout) => {
    setSelectedPayMap((prev) => {
      const next = { ...prev };
      if (next[checkout.id]) {
        delete next[checkout.id];
      } else {
        next[checkout.id] = {
          paid_price: Number(checkout.remaining ?? 0),
          discount: Number(checkout.discount ?? 0),
        };
      }
      return next;
    });
    setCheckoutError("");
  };

  const selectedPayTotal = useMemo(
    () =>
      Object.values(selectedPayMap).reduce(
        (sum, entry) => sum + Math.max(0, Number(entry?.paid_price || 0)),
        0
      ),
    [selectedPayMap]
  );

  const handleSubmitCheckouts = async (event) => {
    event.preventDefault();
    if (submittingCheckout) return;

    const entries = Object.entries(selectedPayMap);
    if (entries.length === 0) return;

    const payloadItems = [];
    for (const [id, entry] of entries) {
      const orig = unpaidCheckouts.find((c) => String(c.id) === String(id));
      const price = Number(orig?.price ?? 0);
      const alreadyPaid = Number(orig?.paid_price ?? 0);
      const discount = Number(entry.discount === "" ? 0 : entry.discount ?? 0);
      const paidPrice = Number(entry.paid_price === "" ? 0 : entry.paid_price ?? 0);
      const maxAllowed = Math.max(0, price - discount - alreadyPaid);

      if (
        !Number.isFinite(discount) ||
        discount < 0 ||
        discount > price ||
        !Number.isFinite(paidPrice) ||
        paidPrice < 0 ||
        (paidPrice === 0 && maxAllowed > 0.001) ||
        paidPrice > maxAllowed + 0.001
      ) {
        setCheckoutError(
          t("deskInvalidCheckoutAmount", {
            defaultValue:
              "Enter valid payment amounts that do not exceed each checkout's remaining balance.",
          })
        );
        return;
      }

      payloadItems.push({
        id,
        paid_price: Math.round(paidPrice * 100) / 100,
        discount: Math.round(discount * 100) / 100,
      });
    }

    setSubmittingCheckout(true);
    setCheckoutError("");
    try {
      const createdReceipt = await payCheckouts({
        checkouts: payloadItems,
        payment_method: checkoutMethod,
      });
      notifySuccess(
        t("deskCheckoutPaidSuccess", { defaultValue: "Checkouts settled successfully." })
      );
      setReceipt(createdReceipt);
      await refreshAll();
    } catch (err) {
      const parsed = extractApiErrors(err);
      setCheckoutError(parsed.message);
      notifyError(parsed.message);
    } finally {
      setSubmittingCheckout(false);
    }
  };

  const handlePrintReceipt = useReactToPrint({
    contentRef: receiptRef,
    suppressErrors: true,
    onAfterPrint: () => {
      notifySuccess(t("printingCompletedSuccess"));
    },
  });

  // --- Wallet Deposit Handlers ---
  const openWalletDialog = () => {
    setDepositAmount("2000");
    setDepositMethod("cash");
    setDepositNotes("");
    setAutoSettle(true);
    setWalletError("");
    setWalletOpen(true);
  };

  const handleSubmitWallet = async (event) => {
    event.preventDefault();
    if (!student?.id || submittingWallet) return;

    const numericAmount = Number(depositAmount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setWalletError(t("walletAmountInvalid"));
      return;
    }

    setSubmittingWallet(true);
    setWalletError("");
    try {
      const res = await depositToWallet({
        student_id: student.id,
        ...(student.user_id ? { student_user_id: student.user_id } : {}),
        amount: numericAmount,
        payment_method: depositMethod,
        notes: depositNotes.trim() || undefined,
        auto_settle: autoSettle,
      });
      notifySuccess(t("walletDepositSuccess"));
      if (res?.auto_settlement?.settled_count > 0) {
        notifyInfo(
          t("walletAutoSettleResult", {
            count: res.auto_settlement.settled_count,
            amount: formatCurrency(res.auto_settlement.total_deducted ?? 0, "DZD"),
            remaining: formatCurrency(res.auto_settlement.remaining_balance ?? 0, "DZD"),
          })
        );
      }
      setWalletOpen(false);
      await refreshAll();
    } catch (err) {
      const parsed = extractApiErrors(err);
      setWalletError(parsed.message);
      notifyError(parsed.message);
    } finally {
      setSubmittingWallet(false);
    }
  };

  // --- Loading Skeleton ---
  if (isLoading && !student) {
    return (
      <div
        data-label="desk-student-info-loading"
        className="min-h-0 flex flex-col gap-3 rounded-[22px] border border-md-outline-variant bg-md-surface-lowest p-4 animate-pulse"
      >
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 shrink-0 rounded-full bg-skeleton" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="h-4 w-36 rounded-full bg-skeleton" />
            <div className="h-3 w-28 rounded-full bg-skeleton" />
          </div>
          <div className="h-5 w-16 rounded-full bg-skeleton" />
        </div>
        <div className="h-11 w-full rounded-[16px] bg-skeleton" />
        <div className="grid grid-cols-2 gap-2">
          <div className="h-8 rounded-full bg-skeleton" />
          <div className="h-8 rounded-full bg-skeleton" />
          <div className="h-8 rounded-full bg-skeleton" />
          <div className="h-8 rounded-full bg-skeleton" />
        </div>
      </div>
    );
  }

  // --- Empty State ---
  if (!student) {
    return (
      <div
        data-label="desk-student-empty"
        className="min-h-0 flex flex-col items-center justify-center rounded-[22px] border border-dashed border-md-outline-variant bg-md-surface-low/65 px-4 py-6 text-center"
      >
        <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-md-surface-container text-muted">
          <GraduationCap className="h-5 w-5" aria-hidden="true" />
        </div>
        <h3 className="text-xs font-semibold text-foreground">
          {t("deskNoStudentSelectedTitle", { defaultValue: "No student selected" })}
        </h3>
        <p className="mt-1 max-w-xs text-[11px] leading-relaxed text-muted">
          {t("deskNoStudentSelectedHint", {
            defaultValue:
              "Choose a student from the directory or session roster to inspect groups, wallet, and payment history.",
          })}
        </p>
      </div>
    );
  }

  const fullName =
    [student.firstname, student.lastname].filter(Boolean).join(" ").trim() || "Student";
  const initials = getInitials(student.firstname, student.lastname);
  const payStatus = paymentSummary?.status || "paid";
  const totalDebt = Number(paymentSummary?.total_debt ?? 0);

  const statusTone =
    payStatus === "paid" ? "success" : payStatus === "partial" ? "warning" : "danger";
  const statusText =
    payStatus === "paid"
      ? translateStatus("paid")
      : payStatus === "partial"
        ? `${translateStatus("partial")} (${formatCurrency(totalDebt, "DZD")})`
        : `${t("deskInDebt", { defaultValue: "In Debt" })} (${formatCurrency(totalDebt, "DZD")})`;

  const walletBalance = Number(wallet?.balance ?? 0);
  const autoCheckoutEnabled = Boolean(wallet?.auto_checkout);

  return (
    <section
      data-label="desk-student-info-card"
      className="min-h-0 flex flex-col gap-2.5 rounded-[22px] border border-md-outline-variant bg-md-surface-lowest p-3.5"
    >
      {/* Header: Avatar + Identity + Status */}
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-md-primary-container text-xs font-semibold text-md-on-primary-container">
            {initials}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h2 className="truncate text-sm font-semibold text-foreground" title={fullName}>
                {fullName}
              </h2>
              {isLoading ? <InlineSpinner className="h-3 w-3 text-primary" /> : null}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted">
              {student.level_label ? (
                <span className="inline-flex max-w-[140px] truncate rounded-full border border-md-outline-variant bg-md-surface-container px-2 py-0.5 text-[10px] font-medium text-foreground">
                  {student.level_label}
                </span>
              ) : null}
              <span className="inline-flex items-center gap-1 truncate" dir="ltr">
                <Phone className="h-3 w-3 shrink-0 text-muted" aria-hidden="true" />
                <span>{student.phone || "—"}</span>
              </span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 flex-col items-end gap-1">
          <StatusBadge tone={statusTone} className="shrink-0 text-[10px]">
            {statusText}
          </StatusBadge>
          {student.is_active === false && canManageGroups ? (
            <ActionButton
              type="button"
              variant="primary"
              size="xs"
              loading={activatingStudent}
              dataLabel="desk-activate-student"
              onClick={handleActivateStudent}
              className="h-6 px-2 text-[10px]"
            >
              <UserCheck className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>{t("activateAccount", { defaultValue: "Activate" })}</span>
            </ActionButton>
          ) : null}
        </div>
      </div>

      {/* Per-School Wallet Box + Auto-Checkout Switch */}
      <div className="flex items-center justify-between gap-2 rounded-[16px] border border-md-outline-variant bg-md-surface-low px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-md-primary-container/70 text-md-on-primary-container">
            <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="text-[10px] font-medium text-muted">
              {t("walletBalance")}
            </div>
            <div
              className={`font-mono-num truncate text-xs font-semibold ${
                walletBalance < 0
                  ? "text-danger"
                  : walletBalance > 0
                    ? "text-emerald-700 dark:text-emerald-400"
                    : "text-foreground"
              }`}
            >
              {formatCurrency(walletBalance, "DZD")}
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <span className="text-[11px] font-medium text-muted">
            {t("walletAutoCheckoutLabel")}
          </span>
          <button
            type="button"
            role="switch"
            aria-checked={autoCheckoutEnabled}
            aria-label={t("walletAutoCheckoutLabel")}
            data-label="desk-wallet-auto-checkout-toggle"
            disabled={!wallet?.id || togglingAuto || !canManageFinance}
            onClick={handleToggleAutoCheckout}
            className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-50 ${
              autoCheckoutEnabled
                ? "border-primary bg-primary"
                : "border-md-outline-variant bg-md-surface-highest"
            }`}
          >
            <span
              className={`inline-block h-3.5 w-3.5 rounded-full bg-white shadow-xs transition-transform ${
                autoCheckoutEnabled ? "translate-x-4 rtl:-translate-x-4" : "translate-x-0.5 rtl:-translate-x-0.5"
              }`}
            />
          </button>
        </div>
      </div>

      {/* 1-Click Quick Mark Present in Selected Session */}
      {sessionMembership.belongs ? (
        sessionMembership.isPresent ? (
          <div
            data-label="desk-present-in-session-badge"
            className="flex items-center justify-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400"
          >
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {t("deskPresentInGroup", {
                defaultValue: "Present in {{group}}",
                group: selectedSession.group_name,
              })}
            </span>
          </div>
        ) : (
          <ActionButton
            type="button"
            variant="success"
            size="xs"
            loading={markingPresent}
            disabled={!canMarkAttendance}
            dataLabel="desk-mark-present-quick"
            onClick={handleQuickMarkPresent}
            className="w-full"
          >
            <UserCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {t("deskMarkPresentInGroup", {
                defaultValue: "Mark Present in {{group}}",
                group: selectedSession.group_name,
              })}
            </span>
          </ActionButton>
        )
      ) : null}

      {/* 4 Quick Pill Action Buttons (2x2 Grid) */}
      <div className="grid grid-cols-2 gap-1.5">
        <ActionButton
          type="button"
          variant="secondary"
          size="xs"
          disabled={!canManageGroups}
          dataLabel="desk-action-register-group"
          onClick={openRegisterDialog}
          className="w-full"
        >
          <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">
            {t("deskActionRegisterGroup", { defaultValue: "Register Group" })}
          </span>
        </ActionButton>

        <ActionButton
          type="button"
          variant="outline"
          size="xs"
          disabled={!canManageGroups || activeGroups.length === 0}
          dataLabel="desk-action-stop-group"
          onClick={openStopDialog}
          className="w-full"
        >
          <Ban className="h-3.5 w-3.5 shrink-0 text-danger" aria-hidden="true" />
          <span className="truncate">
            {t("deskActionStopGroup", { defaultValue: "Stop Group" })}
          </span>
        </ActionButton>

        <ActionButton
          type="button"
          variant="secondary"
          size="xs"
          disabled={!canManageFinance}
          dataLabel="desk-action-checkouts"
          onClick={openCheckoutsDialog}
          className="w-full"
        >
          <CreditCard className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate">
            {t("deskActionCheckouts", { defaultValue: "Checkouts" })}
          </span>
          {unpaidCheckouts.length > 0 ? (
            <span className="font-mono-num inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-semibold text-white">
              {unpaidCheckouts.length}
            </span>
          ) : null}
        </ActionButton>

        <ActionButton
          type="button"
          variant="outline"
          size="xs"
          disabled={!canManageFinance}
          dataLabel="desk-action-wallet"
          onClick={openWalletDialog}
          className="w-full"
        >
          <Wallet className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
          <span className="truncate">
            {t("deskActionWallet", { defaultValue: "Wallet" })}
          </span>
        </ActionButton>
      </div>

      {/* 1. Register Group Dialog */}
      <Dialog
        open={registerOpen}
        onClose={() => setRegisterOpen(false)}
        size="md"
        title={t("deskRegisterGroupTitle", { defaultValue: "Register in Groups" })}
        subtitle={t("deskRegisterGroupSubtitle", {
          defaultValue: "Filter by level and choose one or more groups for {{name}}.",
          name: fullName,
        })}
        loading={loadingUnenrolled}
        loadingVariant="table"
        dataLabel="desk-register-group-dialog"
        footer={
          <>
            <ActionButton
              type="button"
              variant="outline"
              disabled={submittingRegister}
              dataLabel="desk-register-group-cancel"
              onClick={() => setRegisterOpen(false)}
            >
              {t("cancel")}
            </ActionButton>
            <ActionButton
              type="submit"
              form="desk-register-group-form"
              variant="primary"
              loading={submittingRegister}
              disabled={Object.keys(selectedRegisterMap).length === 0}
              dataLabel="desk-register-group-submit"
            >
              {t("deskConfirmRegisterGroups", { defaultValue: "Confirm Registration" })}
            </ActionButton>
          </>
        }
      >
        <form id="desk-register-group-form" onSubmit={handleSubmitRegister} className="space-y-3">
          <FormErrorBanner message={unenrolledError} />

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="desk-register-level-filter"
                className="mb-1 block text-xs font-medium text-foreground"
              >
                {t("deskFilterByLevel", { defaultValue: "Filter by level" })}
              </label>
              <select
                id="desk-register-level-filter"
                data-label="desk-register-level-filter"
                value={levelFilter}
                onChange={(e) => setLevelFilter(e.target.value)}
                className="h-9 w-full rounded-full border border-md-outline-variant bg-md-surface-low px-3 text-xs text-foreground focus:border-primary focus:outline-none"
              >
                <option value="all">{t("allLevels")}</option>
                {levelOptions.map((lvl) => (
                  <option key={lvl.id} value={lvl.id}>
                    {lvl.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <span className="mb-1 block text-xs font-medium text-foreground">
                {t("searchPlaceholder")}
              </span>
              <SearchInput
                value={groupSearch}
                onChange={setGroupSearch}
                placeholder={t("deskSearchGroupsPlaceholder", {
                  defaultValue: "Search group or teacher...",
                })}
                dataLabel="desk-register-group-search"
              />
            </div>
          </div>

          <div className="flex items-center justify-between text-xs text-muted">
            <span>
              {t("deskSelectedGroupsCount", {
                defaultValue: "{{count}} selected",
                count: Object.keys(selectedRegisterMap).length,
              })}
            </span>
          </div>

          <div className="max-h-72 overflow-x-auto overflow-y-auto rounded-[18px] border border-md-outline-variant">
            {filteredUnenrolled.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs text-muted">
                {t("noAvailableGroups")}
              </div>
            ) : (
              <table className="w-full min-w-[460px] table-fixed border-collapse text-start text-xs">
                <colgroup>
                  <col className="w-[44%]" />
                  <col className="w-[24%]" />
                  <col className="w-[14%]" />
                  <col className="w-[18%]" />
                </colgroup>
                <thead className="sticky top-0 z-10 border-b border-md-outline-variant bg-md-surface-container text-[11px] font-medium text-muted">
                  <tr>
                    <th className="px-3 py-2 text-start">{t("groupName")}</th>
                    <th className="px-3 py-2 text-start">{t("roleTeacher")}</th>
                    <th className="px-3 py-2 text-center">{t("capacity")}</th>
                    <th className="px-3 py-2 text-end">{t("price")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-md-outline-variant">
                  {filteredUnenrolled.map((g) => {
                    const checked = Boolean(selectedRegisterMap[g.id]);
                    const teacherName =
                      [g.teacher?.user?.firstname, g.teacher?.user?.lastname]
                        .filter(Boolean)
                        .join(" ") || "—";
                    const levelLbl = formatLevelLabel(g.level);
                    return (
                      <tr
                        key={g.id}
                        onClick={() => toggleGroupSelection(g)}
                        className={`cursor-pointer transition-colors ${
                          checked
                            ? "bg-md-primary-container/45"
                            : "bg-md-surface-lowest hover:bg-md-surface-low"
                        }`}
                      >
                        <td className="px-3 py-2">
                          <div className="flex items-center gap-2">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {}}
                              data-label={`desk-register-group-checkbox-${g.id}`}
                              aria-label={g.name || g.module}
                              className="h-4 w-4 shrink-0 rounded border-md-outline-variant accent-primary"
                            />
                            <div className="min-w-0">
                              <div className="truncate font-medium text-foreground">
                                {g.name || g.module}
                              </div>
                              {levelLbl ? (
                                <div className="truncate text-[10px] text-muted">{levelLbl}</div>
                              ) : null}
                            </div>
                          </div>
                        </td>
                        <td className="truncate px-3 py-2 text-muted">{teacherName}</td>
                        <td className="font-mono-num px-3 py-2 text-center text-muted">
                          {g.students?.length ?? 0}/{g.capacity ?? 0}
                        </td>
                        <td className="font-mono-num px-3 py-2 text-end font-medium text-foreground">
                          {formatCurrency(g.price ?? g.price_per_month ?? 0, "DZD")}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </form>
      </Dialog>

      {/* 2. Stop Group Dialog */}
      <Dialog
        open={stopOpen}
        onClose={() => setStopOpen(false)}
        size="sm"
        title={t("deskStopGroupTitle", { defaultValue: "Stop Group Subscription" })}
        subtitle={t("deskStopGroupSubtitle", {
          defaultValue: "Select an active group subscription to stop for {{name}}.",
          name: fullName,
        })}
        dataLabel="desk-stop-group-dialog"
        footer={
          <>
            <ActionButton
              type="button"
              variant="outline"
              disabled={submittingStop}
              dataLabel="desk-stop-group-cancel"
              onClick={() => setStopOpen(false)}
            >
              {t("cancel")}
            </ActionButton>
            <ActionButton
              type="submit"
              form="desk-stop-group-form"
              variant="danger"
              loading={submittingStop}
              disabled={!stopGroupId}
              dataLabel="desk-stop-group-submit"
            >
              {t("deskConfirmStopGroup", { defaultValue: "Stop Subscription" })}
            </ActionButton>
          </>
        }
      >
        <form id="desk-stop-group-form" onSubmit={handleSubmitStop} className="space-y-3">
          <FormErrorBanner message={stopError} />
          {activeGroups.length === 0 ? (
            <p className="py-4 text-center text-xs text-muted">
              {t("deskNoActiveGroupsToStop", {
                defaultValue: "No active groups to stop.",
              })}
            </p>
          ) : (
            <div className="space-y-2">
              {activeGroups.map((g) => {
                const selected = String(stopGroupId) === String(g.id);
                return (
                  <label
                    key={g.id}
                    className={`flex cursor-pointer items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 transition-colors ${
                      selected
                        ? "border-danger/50 bg-danger/10"
                        : "border-md-outline-variant bg-md-surface-low hover:bg-md-surface-container"
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <input
                        type="radio"
                        name="desk-stop-group"
                        value={g.id}
                        checked={selected}
                        data-label={`desk-stop-group-radio-${g.id}`}
                        onChange={() => setStopGroupId(String(g.id))}
                        className="h-4 w-4 shrink-0 accent-danger"
                      />
                      <div className="min-w-0">
                        <div className="truncate text-xs font-semibold text-foreground">
                          {g.name || g.module}
                        </div>
                        <div className="truncate text-[11px] text-muted">
                          {g.teacher_name}
                        </div>
                      </div>
                    </div>
                    {Number(g.debt ?? 0) > 0 ? (
                      <span className="font-mono-num shrink-0 text-[11px] font-medium text-danger">
                        {formatCurrency(g.debt, "DZD")}
                      </span>
                    ) : null}
                  </label>
                );
              })}
            </div>
          )}
        </form>
      </Dialog>

      {/* 3. Checkouts Dialog */}
      <Dialog
        open={checkoutsOpen}
        onClose={() => {
          setCheckoutsOpen(false);
          setReceipt(null);
        }}
        size="xl"
        title={t("deskCheckoutsModalTitle", { defaultValue: "Settle Student Checkouts" })}
        subtitle={t("deskCheckoutsModalSubtitle", {
          defaultValue:
            "Select unpaid checkouts and adjust amounts or discounts for {{name}}.",
          name: fullName,
        })}
        dataLabel="desk-checkouts-dialog"
        footer={
          receipt ? (
            <>
              <ActionButton
                type="button"
                variant="outline"
                dataLabel="desk-checkouts-done"
                onClick={() => {
                  setReceipt(null);
                  setCheckoutsOpen(false);
                }}
              >
                {t("doneAction")}
              </ActionButton>
              <ActionButton
                type="button"
                variant="primary"
                onClick={handlePrintReceipt}
                dataLabel="desk-checkout-print-receipt"
              >
                <Printer className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{t("printAction")}</span>
              </ActionButton>
            </>
          ) : (
            <>
              <ActionButton
                type="button"
                variant="outline"
                disabled={submittingCheckout}
                dataLabel="desk-checkouts-cancel"
                onClick={() => setCheckoutsOpen(false)}
              >
                {t("cancel")}
              </ActionButton>
              <ActionButton
                type="submit"
                form="desk-checkouts-form"
                variant="primary"
                loading={submittingCheckout}
                disabled={Object.keys(selectedPayMap).length === 0}
                dataLabel="desk-checkouts-submit"
              >
                {t("deskPaySelectedTotal", {
                  defaultValue: "Pay {{amount}}",
                  amount: formatCurrency(selectedPayTotal, "DZD"),
                })}
              </ActionButton>
            </>
          )
        }
      >
        {receipt ? (
          <div data-label="desk-checkout-receipt-preview" className="space-y-3">
            <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {t("deskCheckoutPaidSuccess", {
                  defaultValue: "Checkouts settled successfully.",
                })}
              </span>
            </div>
            <div ref={receiptRef}>
              <CheckoutReceipt receipt={receipt} />
            </div>
          </div>
        ) : (
          <form id="desk-checkouts-form" onSubmit={handleSubmitCheckouts} className="space-y-3">
            <FormErrorBanner message={checkoutError} />

            {unpaidCheckouts.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-md-outline-variant bg-md-surface-low px-4 py-8 text-center text-xs text-muted">
                {t("deskNoUnpaidCheckouts", {
                  defaultValue: "All checkouts are settled. No remaining debt.",
                })}
              </div>
            ) : (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {PAYMENT_METHODS.map((pm) => {
                      const active = checkoutMethod === pm;
                      return (
                        <button
                          key={pm}
                          type="button"
                          data-label={`desk-checkout-method-${pm}`}
                          onClick={() => setCheckoutMethod(pm)}
                          className={`rounded-full border px-3 py-1 text-[11px] font-medium transition-colors ${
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
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      data-label="desk-checkouts-select-all"
                      onClick={() => {
                        const all = {};
                        for (const c of unpaidCheckouts) {
                          all[c.id] = {
                            paid_price: Number(c.remaining ?? 0),
                            discount: Number(c.discount ?? 0),
                          };
                        }
                        setSelectedPayMap(all);
                      }}
                      className="text-xs font-medium text-primary hover:underline"
                    >
                      {t("deskSelectAllUnpaid", { defaultValue: "Select all unpaid" })}
                    </button>
                    <button
                      type="button"
                      data-label="desk-checkouts-deselect-all"
                      onClick={() => setSelectedPayMap({})}
                      className="text-xs font-medium text-muted hover:underline"
                    >
                      {t("deskDeselectAll", { defaultValue: "Deselect all" })}
                    </button>
                  </div>
                </div>

                <div className="max-h-72 overflow-x-auto overflow-y-auto rounded-[18px] border border-md-outline-variant">
                  <table className="w-full min-w-[540px] table-fixed border-collapse text-start text-xs">
                    <colgroup>
                      <col className="w-[22%]" />
                      <col className="w-[10%]" />
                      <col className="w-[14%]" />
                      <col className="w-[27%]" />
                      <col className="w-[27%]" />
                    </colgroup>
                    <thead className="sticky top-0 z-10 border-b border-md-outline-variant bg-md-surface-container text-[11px] font-medium text-muted">
                      <tr>
                        <th className="px-3 py-2 text-start">{t("groupName")}</th>
                        <th className="px-3 py-2 text-start">
                          {t("deskColMonth", { defaultValue: "Month" })}
                        </th>
                        <th className="px-3 py-2 text-end">
                          {t("deskRemainingAmount", { defaultValue: "Remaining" })}
                        </th>
                        <th className="px-3 py-2 text-end">{t("discount")}</th>
                        <th className="px-3 py-2 text-end">{t("paidPrice")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-md-outline-variant">
                      {unpaidCheckouts.map((c) => {
                        const selected = selectedPayMap[c.id];
                        const maxPaid = Math.max(
                          0,
                          Number(c.price ?? 0) -
                            Number(selected?.discount || 0) -
                            Number(c.paid_price ?? 0)
                        );
                        const matchingGroup = studentGroups.find(
                          (g) => String(g.id) === String(c.group_id)
                        );
                        const checkoutSessionPrice =
                          Number(c.session_price) > 0
                            ? Number(c.session_price)
                            : Number(c.nb_session) > 0 && Number(c.price) > 0
                              ? Number(c.price) / Number(c.nb_session)
                              : Number(matchingGroup?.price_per_month ?? c.price ?? 0) /
                                Math.max(1, Number(matchingGroup?.nb_session || 1));
                        return (
                          <tr
                            key={c.id}
                            className={
                              selected
                                ? "bg-md-primary-container/35"
                                : "bg-md-surface-lowest hover:bg-md-surface-low"
                            }
                          >
                            <td className="px-3 py-2">
                              <label className="flex cursor-pointer items-center gap-2">
                                <input
                                  type="checkbox"
                                  checked={Boolean(selected)}
                                  data-label={`desk-checkout-select-${c.id}`}
                                  onChange={() => handleToggleCheckout(c)}
                                  className="h-4 w-4 shrink-0 rounded border-md-outline-variant accent-primary"
                                />
                                <span className="truncate font-medium text-foreground">
                                  {c.group_name}
                                </span>
                              </label>
                            </td>
                            <td className="truncate px-3 py-2 text-muted">
                              {translateMonth(c.month)}
                            </td>
                            <td className="font-mono-num px-3 py-2 text-end text-foreground">
                              {formatCurrency(c.remaining, "DZD")}
                            </td>
                            <td className="px-2 py-2 text-end">
                              {selected ? (
                                <SessionPriceStepper
                                  size="xs"
                                  value={selected.discount ?? 0}
                                  min={0}
                                  max={Number(c.price ?? 0)}
                                  sessionPrice={checkoutSessionPrice}
                                  ariaLabel={t("discount")}
                                  dataLabel={`desk-checkout-discount-${c.id}`}
                                  onChange={(rawDiscount) => {
                                    const numDiscount =
                                      rawDiscount === "" ? 0 : Number(rawDiscount);
                                    const nextMax = Math.max(
                                      0,
                                      Number(c.price ?? 0) -
                                        numDiscount -
                                        Number(c.paid_price ?? 0)
                                    );
                                    setSelectedPayMap((prev) => ({
                                      ...prev,
                                      [c.id]: {
                                        ...prev[c.id],
                                        discount: rawDiscount === "" ? "" : numDiscount,
                                        paid_price: nextMax,
                                      },
                                    }));
                                  }}
                                />
                              ) : (
                                <span className="font-mono-num text-muted">
                                  {formatCurrency(c.discount ?? 0, "DZD")}
                                </span>
                              )}
                            </td>
                            <td className="px-2 py-2 text-end">
                              {selected ? (
                                <SessionPriceStepper
                                  size="xs"
                                  value={selected.paid_price ?? 0}
                                  min={0}
                                  max={maxPaid}
                                  sessionPrice={checkoutSessionPrice}
                                  ariaLabel={t("paidPrice")}
                                  dataLabel={`desk-checkout-paid-${c.id}`}
                                  onChange={(rawPaid) => {
                                    setSelectedPayMap((prev) => ({
                                      ...prev,
                                      [c.id]: {
                                        ...prev[c.id],
                                        paid_price: rawPaid === "" ? "" : Number(rawPaid),
                                      },
                                    }));
                                  }}
                                />
                              ) : (
                                <span className="text-muted">—</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </form>
        )}
      </Dialog>

      {/* 4. Wallet Deposit Dialog */}
      <Dialog
        open={walletOpen}
        onClose={() => setWalletOpen(false)}
        size="md"
        title={t("deskWalletModalTitle", { defaultValue: "Deposit to Student Wallet" })}
        subtitle={t("deskWalletModalSubtitle", {
          defaultValue: "Add funds to {{name}}'s per-school wallet.",
          name: fullName,
        })}
        dataLabel="desk-wallet-deposit-dialog"
        footer={
          <>
            <ActionButton
              type="button"
              variant="outline"
              disabled={submittingWallet}
              dataLabel="desk-wallet-deposit-cancel"
              onClick={() => setWalletOpen(false)}
            >
              {t("cancel")}
            </ActionButton>
            <ActionButton
              type="submit"
              form="desk-wallet-deposit-form"
              variant="primary"
              loading={submittingWallet}
              loadingText={t("walletDepositing")}
              dataLabel="desk-wallet-deposit-submit"
            >
              <Wallet className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t("walletDepositSubmit")}</span>
            </ActionButton>
          </>
        }
      >
        <form id="desk-wallet-deposit-form" onSubmit={handleSubmitWallet} className="space-y-4">
          <FormErrorBanner message={walletError} />

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="desk-wallet-amount"
                className="text-xs font-medium text-foreground"
              >
                {t("amount")}
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                {QUICK_AMOUNTS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    data-label={`desk-wallet-preset-${preset}`}
                    onClick={() => {
                      setDepositAmount(String(preset));
                      setWalletError("");
                    }}
                    className="rounded-full border border-md-outline-variant bg-md-surface-container px-2.5 py-1 text-[11px] font-medium text-foreground transition-colors hover:bg-md-surface-highest"
                  >
                    {formatCurrency(preset, "DZD")}
                  </button>
                ))}
              </div>
            </div>
            <input
              id="desk-wallet-amount"
              type="number"
              min="1"
              step="any"
              data-label="desk-wallet-amount-input"
              disabled={submittingWallet}
              value={depositAmount}
              onWheel={(e) => e.target.blur()}
              onChange={(e) => {
                setDepositAmount(e.target.value);
                setWalletError("");
              }}
              className="font-mono-num mt-1.5 h-10 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <div>
            <span className="block text-xs font-medium text-foreground">
              {t("ledgerPaymentMethod")}
            </span>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {DEPOSIT_METHODS.map((pm) => {
                const active = depositMethod === pm;
                return (
                  <button
                    key={pm}
                    type="button"
                    data-label={`desk-wallet-method-${pm}`}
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
              htmlFor="desk-wallet-notes"
              className="block text-xs font-medium text-foreground"
            >
              {t("walletDepositNotes")}
            </label>
            <input
              id="desk-wallet-notes"
              type="text"
              data-label="desk-wallet-notes-input"
              disabled={submittingWallet}
              value={depositNotes}
              placeholder={t("walletDepositNotesPlaceholder")}
              onChange={(e) => setDepositNotes(e.target.value)}
              className="mt-1.5 h-10 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 rounded-2xl border border-md-outline-variant bg-md-surface-low px-3.5 py-2.5 text-xs text-foreground">
            <input
              type="checkbox"
              data-label="desk-wallet-auto-settle-checkbox"
              checked={autoSettle}
              onChange={(e) => setAutoSettle(e.target.checked)}
              className="h-4 w-4 rounded border-md-outline-variant accent-primary"
            />
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
            <span>{t("walletAutoSettleOnDeposit")}</span>
          </label>
        </form>
      </Dialog>
    </section>
  );
}

export default DeskStudentInfoCard;
