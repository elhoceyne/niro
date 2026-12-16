import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { CheckCircle2, Sparkles, Wallet } from "lucide-react";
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
import { useTeacherStudents } from "@/hooks/useTeachers.js";
import {
  depositToWallet,
  fetchWallet,
  updateWalletSettings,
} from "@/services/financials.js";
import { notifyError, notifySuccess } from "@/utils/feedback.js";
import { formatCurrency, translateStatus } from "@/utils/i18nDynamic.js";

const PAYMENT_METHODS = ["cash", "bank_transfer", "card", "ccp", "baridimob"];
const QUICK_AMOUNTS = [1000, 2000, 5000, 10000];

const INPUT_CLS =
  "font-mono-num mt-1.5 h-10 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 text-sm text-foreground placeholder:text-placeholder transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";

function formatPhones(raw) {
  if (Array.isArray(raw)) {
    return raw
      .map((p) => (typeof p === "string" ? p : p?.value))
      .filter(Boolean)
      .join(", ");
  }
  return raw || "";
}

function getStudentName(student) {
  return [student?.user?.firstname, student?.user?.lastname]
    .filter(Boolean)
    .join(" ");
}

function getStudentLevel(student) {
  return [
    student?.level?.year,
    student?.level?.education,
    student?.level?.specialty,
  ]
    .filter(Boolean)
    .join(" ");
}

export function MyStudents() {
  const { t } = useTranslation();
  const students = useTeacherStudents();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState("name");
  const [sortDirection, setSortDirection] = useState("asc");

  const [walletsByUserId, setWalletsByUserId] = useState({});
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [walletLoading, setWalletLoading] = useState(false);
  const [togglingAuto, setTogglingAuto] = useState(false);

  const [amount, setAmount] = useState("2000");
  const [paymentMethod, setPaymentMethod] = useState("cash");
  const [notes, setNotes] = useState("");
  const [autoSettle, setAutoSettle] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [autoSettleBanner, setAutoSettleBanner] = useState(null);

  const loadChildWallet = useCallback(async (userId) => {
    if (!userId) return null;
    try {
      const wallet = await fetchWallet(userId);
      setWalletsByUserId((prev) => ({ ...prev, [userId]: wallet }));
      return wallet;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    const ids = (students ?? [])
      .map((s) => s.user_id)
      .filter(Boolean);
    if (ids.length === 0) return;

    let active = true;
    Promise.all(
      ids.map(async (uid) => {
        try {
          const w = await fetchWallet(uid);
          return [uid, w];
        } catch {
          return [uid, null];
        }
      })
    ).then((entries) => {
      if (!active) return;
      const next = {};
      for (const [uid, w] of entries) {
        if (w) next[uid] = w;
      }
      setWalletsByUserId((prev) => ({ ...prev, ...next }));
    });

    return () => {
      active = false;
    };
  }, [students]);

  const openWalletDialog = async (student) => {
    setSelectedStudent(student);
    setAmount("2000");
    setPaymentMethod("cash");
    setNotes("");
    setAutoSettle(true);
    setFormError("");
    setFieldErrors({});
    setAutoSettleBanner(null);

    if (student?.user_id && !walletsByUserId[student.user_id]) {
      setWalletLoading(true);
      await loadChildWallet(student.user_id);
      setWalletLoading(false);
    }
  };

  const closeWalletDialog = () => {
    setSelectedStudent(null);
    setAutoSettleBanner(null);
    setFormError("");
    setFieldErrors({});
  };

  const selectedWallet = selectedStudent?.user_id
    ? walletsByUserId[selectedStudent.user_id]
    : null;

  const handleToggleAutoCheckout = async () => {
    if (!selectedWallet?.id || togglingAuto) return;
    setTogglingAuto(true);
    try {
      const nextVal = !selectedWallet.auto_checkout;
      const res = await updateWalletSettings(selectedWallet.id, {
        auto_checkout: nextVal,
      });
      const updated = res?.wallet ?? res;
      if (selectedStudent?.user_id) {
        setWalletsByUserId((prev) => ({
          ...prev,
          [selectedStudent.user_id]: updated,
        }));
      }
      notifySuccess(t("walletAutoCheckoutUpdated"));
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    } finally {
      setTogglingAuto(false);
    }
  };

  const handleDepositSubmit = async (e) => {
    e.preventDefault();
    if (!selectedStudent || submitting) return;

    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setFieldErrors({ amount: t("walletAmountInvalid") });
      setFormError(t("walletAmountInvalid"));
      return;
    }

    setSubmitting(true);
    setFormError("");
    setFieldErrors({});
    setAutoSettleBanner(null);

    try {
      const res = await depositToWallet({
        student_id: selectedStudent.id,
        student_user_id: selectedStudent.user_id,
        amount: numericAmount,
        payment_method: paymentMethod,
        notes: notes.trim() || undefined,
        auto_settle: autoSettle,
      });
      if (res?.wallet && selectedStudent?.user_id) {
        setWalletsByUserId((prev) => ({
          ...prev,
          [selectedStudent.user_id]: res.wallet,
        }));
      }
      if (res?.auto_settlement?.settled_count > 0) {
        setAutoSettleBanner(res.auto_settlement);
      }
      notifySuccess(t("walletDepositSuccess"));
      students.reload?.();
    } catch (err) {
      const parsed = extractApiErrors(err);
      setFormError(parsed.message);
      setFieldErrors(parsed.fieldErrors);
      notifyError(parsed.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSort = (column) => {
    if (sortBy === column) {
      setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortBy(column);
      setSortDirection("asc");
    }
  };

  const visibleStudents = useMemo(() => {
    const term = search.trim().toLowerCase();
    const filtered = term
      ? students.filter((student) => {
          const name = getStudentName(student).toLowerCase();
          const email = (student.user?.email || "").toLowerCase();
          const level = getStudentLevel(student).toLowerCase();
          const phone = formatPhones(student.user?.phone_numbers).toLowerCase();
          return (
            name.includes(term) ||
            email.includes(term) ||
            level.includes(term) ||
            phone.includes(term)
          );
        })
      : [...students];

    const dir = sortDirection === "asc" ? 1 : -1;
    return filtered.sort((a, b) => {
      const valA =
        sortBy === "email"
          ? a.user?.email || ""
          : sortBy === "level"
            ? getStudentLevel(a)
            : getStudentName(a);
      const valB =
        sortBy === "email"
          ? b.user?.email || ""
          : sortBy === "level"
            ? getStudentLevel(b)
            : getStudentName(b);
      return valA.localeCompare(valB, undefined, { sensitivity: "base" }) * dir;
    });
  }, [students, search, sortBy, sortDirection]);

  const columns = [
    {
      key: "name",
      header: t("colName"),
      sortable: true,
      render: (student) => (
        <div className="min-w-0">
          <div className="truncate font-semibold capitalize text-foreground">
            {getStudentName(student) || "—"}
          </div>
          <div className="truncate text-xs text-muted">
            {student.user?.email || "—"}
          </div>
        </div>
      ),
    },
    {
      key: "level",
      header: t("level"),
      sortable: true,
      cellClassName: "max-w-[190px] truncate text-xs text-muted",
      render: (student) => getStudentLevel(student) || "—",
    },
    {
      key: "phone",
      header: t("phone"),
      mono: true,
      cellClassName: "text-xs text-muted whitespace-nowrap",
      render: (student) => formatPhones(student.user?.phone_numbers) || "—",
    },
    {
      key: "wallet",
      header: t("walletColumnHeader"),
      mono: true,
      render: (student) => {
        const w = student.user_id ? walletsByUserId[student.user_id] : null;
        if (!w) {
          return <span className="text-xs text-muted">—</span>;
        }
        return (
          <div className="inline-flex flex-wrap items-center gap-1.5">
            <span className="font-semibold text-foreground whitespace-nowrap">
              {formatCurrency(w.balance ?? 0, "DZD")}
            </span>
            <StatusBadge tone={w.auto_checkout ? "primary" : "neutral"}>
              {w.auto_checkout
                ? t("walletAutoCheckoutOn")
                : t("walletAutoCheckoutOff")}
            </StatusBadge>
          </div>
        );
      },
    },
    {
      key: "status",
      header: t("statusLabel"),
      render: (student) => (
        <StatusBadge tone={student.active ? "success" : "danger"}>
          {student.active ? translateStatus("active") : t("inactive")}
        </StatusBadge>
      ),
    },
    {
      key: "actions",
      header: t("commonActions"),
      type: "actions",
      align: "end",
      skeletonActions: 2,
      render: (student) => (
        <div className="inline-flex shrink-0 items-center gap-1.5">
          {student.user_id ? (
            <ActionButton
              type="button"
              variant="secondary"
              size="xs"
              dataLabel="open-wallet-deposit"
              onClick={(e) => {
                e.stopPropagation();
                openWalletDialog(student);
              }}
            >
              <Wallet className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t("wallet", { defaultValue: t("walletColumnHeader", { defaultValue: "Wallet" }) })}</span>
            </ActionButton>
          ) : null}
          {student.user_id ? (
            <IconButton
              tone="neutral"
              size="md"
              aria-label={t("viewStudent")}
              onClick={(e) => {
                e.stopPropagation();
                navigate(`/users/${student.user_id}`);
              }}
            >
              <i className="fa-solid fa-info" aria-hidden="true" />
            </IconButton>
          ) : null}
        </div>
      ),
    },
  ];

  return (
    <SafeBoundary>
      <Dialog
        open={Boolean(selectedStudent)}
        onClose={closeWalletDialog}
        size="md"
        title={t("walletDepositAndAutoCheckout")}
        subtitle={
          selectedStudent
            ? [getStudentName(selectedStudent), getStudentLevel(selectedStudent)]
                .filter(Boolean)
                .join(" — ")
            : undefined
        }
        loading={walletLoading}
        dataLabel="wallet-deposit-dialog"
      >
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-[20px] border border-md-outline-variant bg-md-surface-low p-4">
            <div>
              <p className="text-xs font-medium text-muted">
                {t("walletBalance")}
              </p>
              <p className="font-mono-num mt-1 text-2xl font-bold text-foreground">
                {formatCurrency(selectedWallet?.balance ?? 0, "DZD")}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="text-end">
                <p className="text-xs font-medium text-foreground">
                  {t("walletAutoCheckoutLabel")}
                </p>
                <p className="text-[11px] text-muted">
                  {selectedWallet?.auto_checkout
                    ? t("walletAutoCheckoutOn")
                    : t("walletAutoCheckoutOff")}
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={Boolean(selectedWallet?.auto_checkout)}
                aria-label={t("walletAutoCheckoutLabel")}
                data-label="wallet-auto-checkout-toggle"
                disabled={!selectedWallet?.id || togglingAuto}
                onClick={handleToggleAutoCheckout}
                className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:cursor-not-allowed disabled:opacity-55 ${
                  selectedWallet?.auto_checkout
                    ? "border-primary bg-primary"
                    : "border-md-outline-variant bg-md-surface-highest"
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                    selectedWallet?.auto_checkout
                      ? "translate-x-6 rtl:-translate-x-6"
                      : "translate-x-1 rtl:-translate-x-1"
                  }`}
                />
              </button>
            </div>
          </div>

          <p className="text-xs text-muted">{t("walletAutoCheckoutDesc")}</p>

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

          <form onSubmit={handleDepositSubmit} className="space-y-4" noValidate>
            <FormErrorBanner
              message={!Object.keys(fieldErrors).length ? formError : ""}
            />

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="parent-wallet-deposit-amount"
                  className="text-xs font-medium text-foreground"
                >
                  {t("amount")}
                </label>
                <div className="flex flex-wrap items-center gap-1.5">
                  {QUICK_AMOUNTS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      data-label={`wallet-preset-${preset}`}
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
                id="parent-wallet-deposit-amount"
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
                className={INPUT_CLS}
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
                      data-label={`wallet-method-${pm}`}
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
                htmlFor="parent-wallet-deposit-notes"
                className="block text-xs font-medium text-foreground"
              >
                {t("walletDepositNotes")}
              </label>
              <input
                id="parent-wallet-deposit-notes"
                type="text"
                data-label="wallet-deposit-notes"
                disabled={submitting}
                value={notes}
                placeholder={t("walletDepositNotesPlaceholder")}
                onChange={(e) => setNotes(e.target.value)}
                className="mt-1.5 h-10 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 text-sm text-foreground placeholder:text-placeholder transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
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
                onClick={closeWalletDialog}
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
        </div>
      </Dialog>

      <DataTable
        title={t("myStudentsTitle")}
        subtitle={t("parentStudentsSubtitle")}
        search={search}
        onSearchChange={setSearch}
        searchPlaceholder={t("searchStudentsPlaceholder")}
        searchId="parent-students-search"
        error={students.error}
        onRetry={students.reload}
        retryLabel={t("commonRetry")}
        loading={students.isLoading}
        skeletonRows={5}
        sortBy={sortBy}
        sortDirection={sortDirection}
        onSort={handleSort}
        columns={columns}
        data={visibleStudents}
        rowKey={(student, idx) => student.id ?? idx}
        getRowTone={(student) => (student.active ? "default" : "danger")}
        onRowClick={(student) => {
          if (student?.user_id) {
            navigate(`/users/${student.user_id}`);
          }
        }}
        emptyMessage={
          search.trim() ? t("noMatchingStudents") : t("noStudentsFound")
        }
      />
    </SafeBoundary>
  );
}
