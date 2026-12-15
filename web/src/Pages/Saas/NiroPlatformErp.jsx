import React, { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAtomValue } from "jotai";
import {
  Building2,
  CheckCircle2,
  CreditCard,
  DollarSign,
  Plus,
  Receipt,
  ShieldCheck,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import { userAtom } from "@/Components/Atoms/AuthAtoms";
import {
  ActionButton,
  CardGridSkeleton,
  FormErrorBanner,
  SafeBoundary,
} from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import {
  EmptyState,
  SectionHeader,
  SegmentedTabs,
  StatusBadge,
} from "@/Components/UI/Primitives";
import { extractApiErrors } from "@/config/axios.js";
import {
  createNiroEmployee,
  createNiroExpense,
  createNiroPlan,
  fetchNiroEmployees,
  fetchNiroExpenses,
  fetchNiroFinancials,
  fetchNiroPlans,
  payNiroExpense,
  syncNiroEmployeeAssignments,
  updateNiroPlan,
} from "@/services/niroPlatform.js";
import { fetchSchools } from "@/services/schools.js";
import { notifyError, notifySuccess } from "@/utils/feedback.js";
import { formatCurrency } from "@/utils/i18nDynamic.js";

const PLATFORM_PERMISSION_OPTIONS = [
  "saas_clients",
  "saas_plans",
  "saas_expenses",
  "saas_financials",
  "saas_employees",
];

export function NiroPlatformErp() {
  const { t } = useTranslation();
  const currentUser = useAtomValue(userAtom);
  const isSuperAdmin = (currentUser?.role || window.localStorage.getItem("role")) === "admin";

  const [activeTab, setActiveTab] = useState("financials");
  const [plans, setPlans] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [financials, setFinancials] = useState(null);
  const [schools, setSchools] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Plan modal
  const [planOpen, setPlanOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState(null);
  const [planForm, setPlanForm] = useState({
    code: "",
    name: "",
    description: "",
    monthly_price: "0",
    annual_discount_percent: "20",
    max_departments: "3",
    max_students: "500",
    max_groups: "50",
    max_products: "200",
    max_dawarat: "20",
  });

  // Expense modal
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [expenseForm, setExpenseForm] = useState({
    title: "",
    category: "operations",
    recurrence: "one_time",
    amount: "",
    due_date: new Date().toISOString().slice(0, 10),
    status: "pending",
    employee_user_id: "",
    payment_method: "bank_transfer",
    notes: "",
  });

  // Employee modal & assignment modal
  const [employeeOpen, setEmployeeOpen] = useState(false);
  const [empForm, setEmpForm] = useState({
    firstname: "",
    lastname: "",
    email: "",
    password: "",
    permissions: ["saas_clients", "saas_financials"],
    assigned_school_ids: [],
    role_note: "Account Manager",
  });
  const [assignTarget, setAssignTarget] = useState(null);
  const [assignPerms, setAssignPerms] = useState([]);
  const [assignSchools, setAssignSchools] = useState([]);
  const [saving, setSaving] = useState(false);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [finData, planRows, expRows, empRows, schoolRes] = await Promise.all([
        fetchNiroFinancials(),
        fetchNiroPlans(),
        fetchNiroExpenses(),
        fetchNiroEmployees(),
        fetchSchools({ perPage: "all" }),
      ]);
      setFinancials(finData);
      setPlans(planRows);
      setExpenses(expRows);
      setEmployees(empRows);
      setSchools(Array.isArray(schoolRes?.data) ? schoolRes.data : Array.isArray(schoolRes) ? schoolRes : []);
    } catch (err) {
      setError(extractApiErrors(err).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openPlanModal = (plan = null) => {
    setEditingPlan(plan);
    setPlanForm(
      plan
        ? {
            code: plan.code || "",
            name: plan.name || "",
            description: plan.description || "",
            monthly_price: String(plan.monthly_price ?? 0),
            annual_discount_percent: String(plan.annual_discount_percent ?? 20),
            max_departments: String(plan.max_departments ?? 3),
            max_students: String(plan.max_students ?? 500),
            max_groups: String(plan.max_groups ?? 50),
            max_products: String(plan.max_products ?? 200),
            max_dawarat: String(plan.max_dawarat ?? 20),
          }
        : {
            code: "",
            name: "",
            description: "",
            monthly_price: "0",
            annual_discount_percent: "20",
            max_departments: "3",
            max_students: "500",
            max_groups: "50",
            max_products: "200",
            max_dawarat: "20",
          }
    );
    setPlanOpen(true);
  };

  const handlePlanSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const payload = {
        ...planForm,
        monthly_price: Number(planForm.monthly_price || 0),
        annual_discount_percent: Number(planForm.annual_discount_percent || 20),
        max_departments: Number(planForm.max_departments || 1),
        max_students: Number(planForm.max_students || 100),
        max_groups: Number(planForm.max_groups || 20),
        max_products: Number(planForm.max_products || 50),
        max_dawarat: Number(planForm.max_dawarat || 5),
      };
      if (editingPlan) {
        await updateNiroPlan(editingPlan.id, payload);
        notifySuccess(t("niroPlanUpdated", { defaultValue: "Subscription plan updated." }));
      } else {
        await createNiroPlan(payload);
        notifySuccess(t("niroPlanCreated", { defaultValue: "Subscription plan created." }));
      }
      setPlanOpen(false);
      await loadAll();
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    } finally {
      setSaving(false);
    }
  };

  const handleExpenseSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await createNiroExpense({
        ...expenseForm,
        amount: Number(expenseForm.amount || 0),
        employee_user_id: expenseForm.employee_user_id || null,
      });
      notifySuccess(t("niroExpenseSaved", { defaultValue: "Niro expense recorded." }));
      setExpenseOpen(false);
      await loadAll();
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    } finally {
      setSaving(false);
    }
  };

  const handlePayExpense = async (expense) => {
    try {
      await payNiroExpense(expense.id, { payment_method: expense.payment_method || "bank_transfer" });
      notifySuccess(t("niroExpensePaid", { defaultValue: "Expense marked paid and ledger recorded." }));
      await loadAll();
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    }
  };

  const handleCreateEmployee = async (e) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await createNiroEmployee(empForm);
      notifySuccess(t("niroEmployeeCreated", { defaultValue: "Niro employee added." }));
      setEmployeeOpen(false);
      await loadAll();
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    } finally {
      setSaving(false);
    }
  };

  const openAssignModal = (emp) => {
    setAssignTarget(emp);
    setAssignPerms(Array.isArray(emp.permissions) ? emp.permissions : []);
    setAssignSchools((emp.assigned_schools || []).map((s) => String(s.id)));
  };

  const handleSaveAssignments = async (e) => {
    e.preventDefault();
    if (!assignTarget || saving) return;
    setSaving(true);
    try {
      await syncNiroEmployeeAssignments(assignTarget.id, {
        permissions: assignPerms,
        assigned_school_ids: assignSchools,
      });
      notifySuccess(t("niroAssignmentsUpdated", { defaultValue: "Employee assignments updated." }));
      setAssignTarget(null);
      await loadAll();
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    } finally {
      setSaving(false);
    }
  };

  const summary = financials?.summary || {};
  const recentTxs = financials?.recent_transactions || [];

  const tabs = [
    { id: "financials", label: t("niroTabFinancials", { defaultValue: "Platform Financials" }), icon: TrendingUp, dataLabel: "niro-tab-financials" },
    { id: "plans", label: `${t("niroTabPlans", { defaultValue: "Subscription Plans" })} (${plans.length})`, icon: CreditCard, dataLabel: "niro-tab-plans" },
    { id: "expenses", label: `${t("niroTabExpenses", { defaultValue: "Niro Expenses" })} (${expenses.length})`, icon: DollarSign, dataLabel: "niro-tab-expenses" },
    { id: "employees", label: `${t("niroTabEmployees", { defaultValue: "Niro Team & Clients" })} (${employees.length})`, icon: Users, dataLabel: "niro-tab-employees" },
  ];

  return (
    <SafeBoundary variant="section" onReset={loadAll}>
      <div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-6" data-label="niro-platform-erp">
        <SectionHeader
          title={t("niroPlatformErpTitle", { defaultValue: "Niro SaaS Platform ERP" })}
          description={t("niroPlatformErpDesc", {
            defaultValue: "Manage subscription plans, recurring team salaries and expenses, assigned school accounts, and SaaS financial analytics.",
          })}
          actions={
            <div className="flex flex-wrap items-center gap-2">
              {isSuperAdmin && (
                <>
                  <ActionButton
                    size="sm"
                    variant="secondary"
                    dataLabel="niro-new-plan-btn"
                    onClick={() => openPlanModal(null)}
                  >
                    <Plus className="h-4 w-4" />
                    <span>{t("addPlan", { defaultValue: "Add Plan" })}</span>
                  </ActionButton>
                  <ActionButton
                    size="sm"
                    variant="secondary"
                    dataLabel="niro-new-employee-btn"
                    onClick={() => setEmployeeOpen(true)}
                  >
                    <Users className="h-4 w-4" />
                    <span>{t("addEmployee", { defaultValue: "Add Niro Staff" })}</span>
                  </ActionButton>
                </>
              )}
              <ActionButton
                size="sm"
                variant="primary"
                dataLabel="niro-new-expense-btn"
                onClick={() => setExpenseOpen(true)}
              >
                <Plus className="h-4 w-4" />
                <span>{t("addExpense", { defaultValue: "Add Expense" })}</span>
              </ActionButton>
            </div>
          }
        />

        {error && <FormErrorBanner message={error} />}

        <SegmentedTabs items={tabs} activeId={activeTab} onChange={setActiveTab} />

        {loading ? (
          <CardGridSkeleton count={4} />
        ) : activeTab === "financials" ? (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {[
                { label: t("niroSaasRevenue", { defaultValue: "SaaS Revenue" }), val: formatCurrency(summary.saas_revenue ?? 0, "DZD"), icon: Receipt, tone: "text-success" },
                { label: t("niroEstimatedMrr", { defaultValue: "Estimated MRR" }), val: formatCurrency(summary.estimated_mrr ?? 0, "DZD"), icon: TrendingUp, tone: "text-primary" },
                { label: t("niroPaidExpenses", { defaultValue: "Platform Expenses Paid" }), val: formatCurrency(summary.paid_expenses ?? 0, "DZD"), icon: DollarSign, tone: "text-danger" },
                { label: t("niroNetProfit", { defaultValue: "Net Platform Profit" }), val: formatCurrency(summary.net_platform_profit ?? 0, "DZD"), icon: ShieldCheck, tone: "text-foreground" },
                { label: t("niroPlatformWallet", { defaultValue: "Platform Wallet" }), val: formatCurrency(summary.platform_wallet_balance ?? 0, "DZD"), icon: Wallet, tone: "text-primary", dataLabel: "niro-platform-wallet-kpi" },
              ].map((kpi) => {
                const Icon = kpi.icon;
                return (
                  <div
                    key={kpi.label}
                    data-label={kpi.dataLabel}
                    className="rounded-[22px] border border-md-outline-variant bg-md-surface-lowest p-4"
                  >
                    <div className="flex items-center justify-between text-xs text-muted">
                      <span>{kpi.label}</span>
                      <Icon className="h-4 w-4 text-primary" />
                    </div>
                    <div className={`mt-2 font-mono-num text-xl font-bold ${kpi.tone}`}>
                      {kpi.val}
                    </div>
                  </div>
                );
              })}
            </div>

            <DataTable
              dataLabel="niro-platform-ledger-table"
              data={recentTxs}
              columns={[
                { key: "occurred_at", header: t("date", { defaultValue: "Date" }), render: (tx) => String(tx.occurred_at || tx.created_at || "").slice(0, 10) },
                { key: "type", header: t("type", { defaultValue: "Type" }), render: (tx) => <StatusBadge tone={tx.direction === "in" ? "success" : "danger"}>{tx.type}</StatusBadge> },
                { key: "school", header: t("school", { defaultValue: "School / Scope" }), render: (tx) => tx.school?.name || "Niro Platform" },
                { key: "amount", header: t("amount", { defaultValue: "Amount" }), mono: true, render: (tx) => formatCurrency(Math.abs(tx.amount ?? 0), "DZD") },
                { key: "notes", header: t("notes", { defaultValue: "Notes" }), render: (tx) => tx.notes || "—" },
              ]}
            />
          </div>
        ) : activeTab === "plans" ? (
          <DataTable
            dataLabel="niro-plans-table"
            data={plans}
            columns={[
              { key: "name", header: t("plan", { defaultValue: "Plan" }), render: (p) => <div><div className="font-semibold">{p.name}</div><div className="text-xs text-muted">{p.code}</div></div> },
              { key: "monthly_price", header: t("monthlyPrice", { defaultValue: "Monthly" }), mono: true, render: (p) => formatCurrency(p.monthly_price, "DZD") },
              { key: "annual_price", header: t("annualPrice", { defaultValue: "Annual (-%)" }), mono: true, render: (p) => `${formatCurrency(p.annual_price, "DZD")} (-${p.annual_discount_percent}%)` },
              { key: "quotas", header: t("quotas", { defaultValue: "Quotas (Dept / Stud / Grp)" }), render: (p) => `${p.max_departments ?? "∞"} / ${p.max_students ?? "∞"} / ${p.max_groups ?? "∞"}` },
              {
                key: "actions",
                header: t("actions", { defaultValue: "Actions" }),
                render: (p) =>
                  isSuperAdmin ? (
                    <ActionButton size="xs" variant="secondary" onClick={() => openPlanModal(p)}>
                      {t("edit", { defaultValue: "Edit" })}
                    </ActionButton>
                  ) : null,
              },
            ]}
          />
        ) : activeTab === "expenses" ? (
          <DataTable
            dataLabel="niro-expenses-table"
            data={expenses}
            columns={[
              { key: "title", header: t("title", { defaultValue: "Title" }), render: (ex) => <div><div className="font-semibold">{ex.title}</div><div className="text-xs text-muted">{ex.notes || "—"}</div></div> },
              { key: "category", header: t("category", { defaultValue: "Category / Recurrence" }), render: (ex) => <StatusBadge tone="neutral">{ex.category} · {ex.recurrence}</StatusBadge> },
              { key: "amount", header: t("amount", { defaultValue: "Amount" }), mono: true, render: (ex) => formatCurrency(ex.amount, "DZD") },
              { key: "due_date", header: t("dueDate", { defaultValue: "Due Date" }), render: (ex) => String(ex.due_date || "").slice(0, 10) },
              { key: "status", header: t("status", { defaultValue: "Status" }), render: (ex) => <StatusBadge tone={ex.status === "paid" ? "success" : "warning"}>{ex.status}</StatusBadge> },
              {
                key: "actions",
                header: t("actions", { defaultValue: "Actions" }),
                render: (ex) =>
                  ex.status !== "paid" ? (
                    <ActionButton size="xs" variant="primary" dataLabel={`niro-pay-expense-${ex.id}`} onClick={() => handlePayExpense(ex)}>
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>{t("markPaid", { defaultValue: "Mark Paid" })}</span>
                    </ActionButton>
                  ) : (
                    <span className="text-xs text-muted">{String(ex.paid_at || "").slice(0, 10)}</span>
                  ),
              },
            ]}
          />
        ) : (
          <DataTable
            dataLabel="niro-employees-table"
            data={employees}
            columns={[
              { key: "name", header: t("employee", { defaultValue: "Employee" }), render: (emp) => <div><div className="font-semibold">{emp.firstname} {emp.lastname}</div><div className="text-xs text-muted">{emp.email}</div></div> },
              { key: "role", header: t("role", { defaultValue: "Role" }), render: (emp) => <StatusBadge tone={emp.role === "admin" ? "warning" : "primary"}>{emp.role}</StatusBadge> },
              { key: "permissions", header: t("permissions", { defaultValue: "Permissions" }), render: (emp) => (emp.permissions || []).join(", ") || "—" },
              { key: "schools", header: t("assignedSchools", { defaultValue: "Assigned Client Schools" }), render: (emp) => emp.role === "admin" ? t("allSchools", { defaultValue: "All Schools" }) : (emp.assigned_schools || []).map((s) => s.name).join(", ") || "—" },
              {
                key: "actions",
                header: t("actions", { defaultValue: "Actions" }),
                render: (emp) =>
                  isSuperAdmin && emp.role !== "admin" ? (
                    <ActionButton size="xs" variant="secondary" dataLabel={`niro-assign-emp-${emp.id}`} onClick={() => openAssignModal(emp)}>
                      <Building2 className="h-3.5 w-3.5" />
                      <span>{t("assignClients", { defaultValue: "Assign" })}</span>
                    </ActionButton>
                  ) : null,
              },
            ]}
          />
        )}

        <Dialog open={planOpen} onClose={() => setPlanOpen(false)} size="md" title={editingPlan ? t("editPlan", { defaultValue: "Edit Plan" }) : t("addPlan", { defaultValue: "Create Plan" })}>
          <form onSubmit={handlePlanSubmit} className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <input disabled={Boolean(editingPlan)} placeholder="Code (e.g. elearn)" value={planForm.code} onChange={(e) => setPlanForm((p) => ({ ...p, code: e.target.value }))} className="h-9 rounded-xl border border-md-outline-variant px-3" required />
              <input placeholder="Plan Name" value={planForm.name} onChange={(e) => setPlanForm((p) => ({ ...p, name: e.target.value }))} className="h-9 rounded-xl border border-md-outline-variant px-3" required />
              <input type="number" placeholder="Monthly DZD" value={planForm.monthly_price} onChange={(e) => setPlanForm((p) => ({ ...p, monthly_price: e.target.value }))} className="h-9 rounded-xl border border-md-outline-variant px-3" required />
              <input type="number" placeholder="Annual Discount %" value={planForm.annual_discount_percent} onChange={(e) => setPlanForm((p) => ({ ...p, annual_discount_percent: e.target.value }))} className="h-9 rounded-xl border border-md-outline-variant px-3" />
              <input type="number" placeholder="Max Departments" value={planForm.max_departments} onChange={(e) => setPlanForm((p) => ({ ...p, max_departments: e.target.value }))} className="h-9 rounded-xl border border-md-outline-variant px-3" />
              <input type="number" placeholder="Max Students" value={planForm.max_students} onChange={(e) => setPlanForm((p) => ({ ...p, max_students: e.target.value }))} className="h-9 rounded-xl border border-md-outline-variant px-3" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <ActionButton type="button" variant="secondary" size="sm" onClick={() => setPlanOpen(false)}>{t("cancel")}</ActionButton>
              <ActionButton type="submit" variant="primary" size="sm" loading={saving}>{t("save")}</ActionButton>
            </div>
          </form>
        </Dialog>

        <Dialog open={expenseOpen} onClose={() => setExpenseOpen(false)} size="md" title={t("addExpense", { defaultValue: "Record Niro Expense" })}>
          <form onSubmit={handleExpenseSubmit} className="space-y-3 text-xs">
            <input placeholder={t("title", { defaultValue: "Title" })} value={expenseForm.title} onChange={(e) => setExpenseForm((p) => ({ ...p, title: e.target.value }))} className="h-9 w-full rounded-xl border border-md-outline-variant px-3" required />
            <div className="grid grid-cols-2 gap-3">
              <select value={expenseForm.category} onChange={(e) => setExpenseForm((p) => ({ ...p, category: e.target.value }))} className="h-9 rounded-xl border border-md-outline-variant px-3">
                <option value="operations">Operations</option>
                <option value="salary">Employee Salary</option>
                <option value="infrastructure">Infrastructure / Servers</option>
                <option value="marketing">Marketing</option>
                <option value="legal">Legal</option>
              </select>
              <select value={expenseForm.recurrence} onChange={(e) => setExpenseForm((p) => ({ ...p, recurrence: e.target.value }))} className="h-9 rounded-xl border border-md-outline-variant px-3">
                <option value="one_time">One Time</option>
                <option value="monthly">Monthly Recurring</option>
                <option value="yearly">Yearly</option>
              </select>
              <input type="number" min="1" placeholder="Amount (DZD)" value={expenseForm.amount} onChange={(e) => setExpenseForm((p) => ({ ...p, amount: e.target.value }))} className="h-9 rounded-xl border border-md-outline-variant px-3" required />
              <input type="date" value={expenseForm.due_date} onChange={(e) => setExpenseForm((p) => ({ ...p, due_date: e.target.value }))} className="h-9 rounded-xl border border-md-outline-variant px-3" required />
              <select value={expenseForm.status} onChange={(e) => setExpenseForm((p) => ({ ...p, status: e.target.value }))} className="h-9 rounded-xl border border-md-outline-variant px-3">
                <option value="pending">Pending</option>
                <option value="paid">Paid Immediately</option>
              </select>
              <select value={expenseForm.payment_method} onChange={(e) => setExpenseForm((p) => ({ ...p, payment_method: e.target.value }))} className="h-9 rounded-xl border border-md-outline-variant px-3">
                <option value="bank_transfer">Bank Transfer</option>
                <option value="ccp">CCP</option>
                <option value="cash">Cash</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <ActionButton type="button" variant="secondary" size="sm" onClick={() => setExpenseOpen(false)}>{t("cancel")}</ActionButton>
              <ActionButton type="submit" variant="primary" size="sm" loading={saving}>{t("save")}</ActionButton>
            </div>
          </form>
        </Dialog>

        <Dialog open={employeeOpen} onClose={() => setEmployeeOpen(false)} size="md" title={t("addEmployee", { defaultValue: "Add Niro Team Employee" })}>
          <form onSubmit={handleCreateEmployee} className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <input placeholder={t("firstname", { defaultValue: "First Name" })} value={empForm.firstname} onChange={(e) => setEmpForm((p) => ({ ...p, firstname: e.target.value }))} className="h-9 rounded-xl border border-md-outline-variant px-3" required />
              <input placeholder={t("lastname", { defaultValue: "Last Name" })} value={empForm.lastname} onChange={(e) => setEmpForm((p) => ({ ...p, lastname: e.target.value }))} className="h-9 rounded-xl border border-md-outline-variant px-3" required />
              <input type="email" placeholder={t("email", { defaultValue: "Email" })} value={empForm.email} onChange={(e) => setEmpForm((p) => ({ ...p, email: e.target.value }))} className="h-9 rounded-xl border border-md-outline-variant px-3" required />
              <input type="password" placeholder={t("password", { defaultValue: "Password" })} value={empForm.password} onChange={(e) => setEmpForm((p) => ({ ...p, password: e.target.value }))} className="h-9 rounded-xl border border-md-outline-variant px-3" required />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <ActionButton type="button" variant="secondary" size="sm" onClick={() => setEmployeeOpen(false)}>{t("cancel")}</ActionButton>
              <ActionButton type="submit" variant="primary" size="sm" loading={saving}>{t("save")}</ActionButton>
            </div>
          </form>
        </Dialog>

        <Dialog open={Boolean(assignTarget)} onClose={() => setAssignTarget(null)} size="md" title={`${t("assignClients", { defaultValue: "Assign Clients" })} — ${assignTarget?.firstname || ""}`}>
          <form onSubmit={handleSaveAssignments} className="space-y-4 text-xs">
            <div>
              <p className="mb-1.5 font-semibold text-foreground">{t("permissions", { defaultValue: "Platform Permissions" })}</p>
              <div className="flex flex-wrap gap-2">
                {PLATFORM_PERMISSION_OPTIONS.map((perm) => (
                  <label key={perm} className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-md-outline-variant px-2.5 py-1.5">
                    <input
                      type="checkbox"
                      checked={assignPerms.includes(perm)}
                      onChange={(e) =>
                        setAssignPerms((prev) =>
                          e.target.checked ? [...prev, perm] : prev.filter((p) => p !== perm)
                        )
                      }
                    />
                    <span>{perm}</span>
                  </label>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-1.5 font-semibold text-foreground">{t("assignedSchools", { defaultValue: "Assigned Client Schools" })}</p>
              <div className="max-h-48 space-y-1.5 overflow-y-auto rounded-xl border border-md-outline-variant p-2.5">
                {schools.length === 0 ? (
                  <EmptyState title={t("noSchoolsFound", { defaultValue: "No schools available" })} />
                ) : (
                  schools.map((sc) => (
                    <label key={sc.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 hover:bg-md-surface-low">
                      <input
                        type="checkbox"
                        checked={assignSchools.includes(String(sc.id))}
                        onChange={(e) =>
                          setAssignSchools((prev) =>
                            e.target.checked ? [...prev, String(sc.id)] : prev.filter((id) => id !== String(sc.id))
                          )
                        }
                      />
                      <span className="font-medium">{sc.name}</span>
                      <StatusBadge tone="neutral">{sc.plan}</StatusBadge>
                    </label>
                  ))
                )}
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <ActionButton type="button" variant="secondary" size="sm" onClick={() => setAssignTarget(null)}>{t("cancel")}</ActionButton>
              <ActionButton type="submit" variant="primary" size="sm" loading={saving}>{t("save")}</ActionButton>
            </div>
          </form>
        </Dialog>
      </div>
    </SafeBoundary>
  );
}

export default NiroPlatformErp;
