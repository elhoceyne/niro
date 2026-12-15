import { useEffect, useMemo, useState } from "react";
import { useAtomValue } from "jotai";
import moment from "moment";
import { useTranslation } from "react-i18next";
import { Lock, Plus, Receipt } from "lucide-react";
import { userAtom } from "@/Components/Atoms/AuthAtoms";
import { ActionButton } from "@/Components/Resilience";
import { extractApiErrors } from "@/config/axios.js";
import { createExpense } from "@/services/financials.js";
import { notifyError, notifySuccess } from "@/utils/feedback.js";
import { formatCurrency } from "@/utils/i18nDynamic.js";

const EXPENSE_TYPES = [
  { value: "supplies", labelKey: "deskExpTypeSupplies", fallback: "Supplies" },
  { value: "utilities", labelKey: "deskExpTypeUtilities", fallback: "Utilities" },
  { value: "maintenance", labelKey: "deskExpTypeMaintenance", fallback: "Maintenance" },
  { value: "salary", labelKey: "deskExpTypeSalary", fallback: "Salary" },
  { value: "other", labelKey: "deskExpTypeOther", fallback: "Other" },
];

export function DeskQuickExpenseCard({
  todayExpenses,
  departments = [],
  activeDepartmentId,
  selectedDate,
  permissions = [],
  onAdded,
}) {
  const { t } = useTranslation();
  const user = useAtomValue(userAtom);
  const role = user?.role || window.localStorage.getItem("role") || "";

  const [amount, setAmount] = useState("");
  const [type, setType] = useState("supplies");
  const [departmentId, setDepartmentId] = useState(activeDepartmentId || "");
  const [description, setDescription] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  useEffect(() => {
    setDepartmentId(activeDepartmentId || "");
  }, [activeDepartmentId]);

  const canCreateExpense = useMemo(() => {
    if (
      role === "admin" ||
      role === "owner" ||
      permissions.includes("*") ||
      permissions.includes("financials") ||
      permissions.includes("expenses")
    ) {
      return true;
    }
    return false;
  }, [role, permissions]);

  const isEmployeeScope = todayExpenses?.scope === "employee";
  const displayAmount = isEmployeeScope
    ? todayExpenses?.employee_total ?? 0
    : todayExpenses?.global_department_total ?? 0;

  const activeDepartmentName = useMemo(() => {
    if (!activeDepartmentId) {
      return t("deskAllSchool", { defaultValue: "All School" });
    }
    const found = (departments || []).find(
      (d) => String(d.id) === String(activeDepartmentId)
    );
    return found?.name || t("deskAllSchool", { defaultValue: "All School" });
  }, [activeDepartmentId, departments, t]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (isSubmitting || !canCreateExpense) return;

    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setFormError(
        t("expenseAmountPositiveError", {
          defaultValue: "Amount must be greater than 0.",
        })
      );
      return;
    }

    const trimmedDesc = description.trim();
    if (!trimmedDesc) {
      setFormError(
        t("expenseDescriptionRequired", {
          defaultValue: "Description is required.",
        })
      );
      return;
    }

    setFormError("");
    setIsSubmitting(true);
    try {
      await createExpense({
        total: numericAmount,
        type: type || "other",
        date: selectedDate || moment().format("YYYY-MM-DD"),
        description: trimmedDesc,
        department_id: departmentId || null,
      });
      notifySuccess(
        t("deskExpenseAdded", { defaultValue: "Expense recorded successfully." })
      );
      setAmount("");
      setDescription("");
      await onAdded?.();
    } catch (err) {
      const { message } = extractApiErrors(err);
      setFormError(message);
      notifyError(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section
      data-label="desk-quick-expense-card"
      className="flex shrink-0 flex-col gap-2 rounded-[20px] border border-md-outline-variant bg-md-surface-lowest p-2.5"
    >
      {/* Today's Total Expenses KPI Strip */}
      <div
        data-label="desk-expenses-kpi"
        className="flex items-center justify-between gap-2 rounded-2xl border border-md-outline-variant/80 bg-md-surface-low px-3 py-2"
      >
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <Receipt className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <span className="truncate text-[11px] font-medium text-muted">
              {isEmployeeScope
                ? t("deskMyExpensesToday", { defaultValue: "My Expenses Today" })
                : t("deskSchoolDeptExpensesToday", {
                    defaultValue: "Department / School Expenses Today",
                  })}
            </span>
          </div>
          {!isEmployeeScope ? (
            <span className="mt-0.5 inline-block max-w-full truncate rounded-full border border-md-outline-variant bg-md-surface-lowest px-2 py-0.5 text-[10px] font-medium text-foreground">
              {activeDepartmentName}
            </span>
          ) : null}
        </div>
        <div className="font-mono-num shrink-0 text-sm font-bold text-foreground">
          {formatCurrency(displayAmount)}
        </div>
      </div>

      {/* Inline Quick Add Expense Form */}
      {canCreateExpense ? (
        <form onSubmit={handleSubmit} noValidate className="space-y-1.5">
          {formError ? (
            <p
              role="alert"
              className="rounded-lg bg-danger/10 px-2 py-1 text-[11px] font-medium text-danger"
            >
              {formError}
            </p>
          ) : null}

          <div className="grid grid-cols-2 gap-1.5">
            <input
              type="number"
              min="0"
              step="any"
              value={amount}
              onWheel={(e) => e.target.blur()}
              onChange={(e) => {
                setAmount(e.target.value);
                if (formError) setFormError("");
              }}
              placeholder={t("amount", { defaultValue: "Amount" })}
              aria-label={t("amount", { defaultValue: "Amount" })}
              data-label="desk-expense-amount"
              className="font-mono-num h-8 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-2.5 text-xs text-foreground placeholder:text-placeholder focus:border-primary focus:ring-2 focus:ring-primary/15 focus:outline-none"
            />

            <select
              value={type}
              onChange={(e) => setType(e.target.value)}
              aria-label={t("colType", { defaultValue: "Type" })}
              data-label="desk-expense-type"
              className="h-8 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-2 text-xs text-foreground focus:border-primary focus:ring-2 focus:ring-primary/15 focus:outline-none"
            >
              {EXPENSE_TYPES.map((item) => (
                <option key={item.value} value={item.value}>
                  {t(item.labelKey, { defaultValue: item.fallback })}
                </option>
              ))}
            </select>
          </div>

          <select
            value={departmentId}
            onChange={(e) => setDepartmentId(e.target.value)}
            aria-label={t("expenseScopeLabel", { defaultValue: "Department Scope" })}
            data-label="desk-expense-department"
            className="h-8 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-2 text-xs text-foreground focus:border-primary focus:ring-2 focus:ring-primary/15 focus:outline-none"
          >
            <option value="">
              {t("expenseScopeSchoolWide", { defaultValue: "School-Wide" })}
            </option>
            {(departments || []).map((dept) => (
              <option key={dept.id} value={dept.id}>
                {dept.name}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1.5">
            <input
              type="text"
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (formError) setFormError("");
              }}
              placeholder={t("colDescription", { defaultValue: "Description" })}
              aria-label={t("colDescription", { defaultValue: "Description" })}
              data-label="desk-expense-description"
              className="h-8 min-w-0 flex-1 rounded-xl border border-md-outline-variant bg-md-surface-lowest px-2.5 text-xs text-foreground placeholder:text-placeholder focus:border-primary focus:ring-2 focus:ring-primary/15 focus:outline-none"
            />
            <ActionButton
              type="submit"
              variant="primary"
              size="sm"
              loading={isSubmitting}
              loadingText={t("saving", { defaultValue: "Saving..." })}
              data-label="desk-expense-submit"
              className="h-8 shrink-0 px-3"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t("deskAddShort", { defaultValue: "Add" })}</span>
            </ActionButton>
          </div>
        </form>
      ) : (
        <div
          data-label="desk-expense-no-permission"
          className="flex items-center gap-2 rounded-xl border border-dashed border-md-outline-variant bg-md-surface-low/60 px-2.5 py-2 text-[11px] text-muted"
        >
          <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>
            {t("deskNoExpensePermission", {
              defaultValue: "Expense entry requires financials permission.",
            })}
          </span>
        </div>
      )}
    </section>
  );
}

export default DeskQuickExpenseCard;
