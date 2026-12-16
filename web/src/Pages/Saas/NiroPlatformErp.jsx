import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { useAtomValue } from "jotai";
import {
  BarChart3,
  Building2,
  CheckCircle2,
  CreditCard,
  DollarSign,
  Plus,
  Receipt,
  ShieldCheck,
  Trash2,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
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
  adjustNiroPlatformWallet,
  createNiroEmployee,
  createNiroExpense,
  createNiroPlan,
  deleteNiroExpense,
  deleteNiroPlan,
  fetchNiroClients,
  fetchNiroEmployees,
  fetchNiroExpenses,
  fetchNiroFinancials,
  fetchNiroPlans,
  payNiroExpense,
  syncNiroEmployeeAssignments,
  updateNiroPlan,
} from "@/services/niroPlatform.js";
import { recordSaasSubscription } from "@/services/saasGlobal.js";
import { fetchSchools } from "@/services/schools.js";
import { confirmAction, notifyError, notifySuccess } from "@/utils/feedback.js";
import { formatCurrency, translatePlan, translateRole, translateStatus } from "@/utils/i18nDynamic.js";

const PLATFORM_PERMISSION_OPTIONS = [
  "saas_clients",
  "saas_plans",
  "saas_expenses",
  "saas_financials",
  "saas_employees",
];

function extractPlatformPerms(user, financials) {
  if (user?.role === "admin") return ["*"];
  const fromApi = Array.isArray(financials?.permissions) ? financials.permissions : [];
  const fromUserPlat = Array.isArray(user?.platform_permissions) ? user.platform_permissions : [];
  const fromUserPerms = Array.isArray(user?.permissions)
    ? user.permissions
        .filter((p) => typeof p === "string" || !p?.school_id)
        .map((p) => (typeof p === "string" ? p : p?.name))
    : [];
  const merged = [...new Set([...fromApi, ...fromUserPlat, ...fromUserPerms].filter(Boolean))];
  return merged;
}

export function NiroPlatformErp() {
  const { t } = useTranslation();
  const currentUser = useAtomValue(userAtom);
  const isSuperAdmin = (currentUser?.role || window.localStorage.getItem("role")) === "admin";

  const [activeTab, setActiveTab] = useState("financials");
  const [plans, setPlans] = useState([]);
  const [clients, setClients] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [financials, setFinancials] = useState(null);
  const [schools, setSchools] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [ledgerTypeFilter, setLedgerTypeFilter] = useState("all");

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

  // Platform Wallet Adjust modal
  const [walletOpen, setWalletOpen] = useState(false);
  const [walletForm, setWalletForm] = useState({
    direction: "in",
    amount: "",
    payment_method: "bank_transfer",
    notes: "",
  });

  // Record Subscription Payment modal (from Clients tab)
  const [subTarget, setSubTarget] = useState(null);
  const [subForm, setSubForm] = useState({
    plan: "pro",
    billing_cycle: "monthly",
    amount: "",
    applied_discount_percent: "0",
    payment_method: "bank_transfer",
    notes: "",
  });

  const [saving, setSaving] = useState(false);

  const initialPerms = useMemo(() => extractPlatformPerms(currentUser, financials), [currentUser, financials]);
  const hasPerm = useCallback(
    (perm) => isSuperAdmin || initialPerms.includes("*") || initialPerms.includes(perm),
    [isSuperAdmin, initialPerms]
  );

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const localPerms = extractPlatformPerms(currentUser, null);
      const canLocally = (perm) => isSuperAdmin || localPerms.includes("*") || localPerms.includes(perm);

      const canFin = canLocally("saas_financials") || canLocally("saas_clients");
      const canClients = canLocally("saas_clients") || canLocally("saas_financials");
      const canPlans = canLocally("saas_plans");
      const canExpenses = canLocally("saas_expenses");
      const canEmployees = canLocally("saas_employees");

      const tasks = [
        { run: () => (canFin ? fetchNiroFinancials() : Promise.resolve(null)), fallback: null },
        { run: () => (canClients ? fetchNiroClients() : Promise.resolve({ data: [] })), fallback: { data: [] } },
        { run: () => (canPlans ? fetchNiroPlans() : Promise.resolve([])), fallback: [] },
        { run: () => (canExpenses ? fetchNiroExpenses() : Promise.resolve([])), fallback: [] },
        { run: () => (canEmployees ? fetchNiroEmployees() : Promise.resolve([])), fallback: [] },
        { run: () => (isSuperAdmin ? fetchSchools({ perPage: "all" }) : Promise.resolve([])), fallback: [] },
      ];

      const settled = await Promise.allSettled(tasks.map((task) => task.run()));
      const firstRejected = settled.find((item) => item.status === "rejected");
      if (firstRejected) {
        setError(extractApiErrors(firstRejected.reason).message);
      }

      const [finRes, clientRes, planRes, expRes, empRes, schoolRes] = settled.map((item, idx) =>
        item.status === "fulfilled" ? item.value : tasks[idx].fallback
      );

      setFinancials(finRes);
      setClients(Array.isArray(clientRes?.data) ? clientRes.data : []);
      setPlans(Array.isArray(planRes) ? planRes : []);
      setExpenses(Array.isArray(expRes) ? expRes : []);
      setEmployees(Array.isArray(empRes) ? empRes : []);
      setSchools(Array.isArray(schoolRes?.data) ? schoolRes.data : Array.isArray(schoolRes) ? schoolRes : []);
    } catch (err) {
      setError(extractApiErrors(err).message);
    } finally {
      setLoading(false);
    }
  }, [currentUser, isSuperAdmin]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const canFinancials = hasPerm("saas_financials") || hasPerm("saas_clients");
  const canClients = hasPerm("saas_clients") || hasPerm("saas_financials");
  const canPlans = hasPerm("saas_plans");
  const canExpenses = hasPerm("saas_expenses");
  const canEmployees = hasPerm("saas_employees");
  const canWalletAdjust = hasPerm("saas_financials");

  const tabs = useMemo(() => {
    const list = [];
    if (canFinancials) {
      list.push({ id: "financials", label: t("niroTabFinancials", { defaultValue: "Platform Financials" }), icon: TrendingUp, dataLabel: "niro-tab-financials" });
    }
    if (canClients) {
      list.push({ id: "clients", label: `${t("niroTabClients", { defaultValue: "Assigned Clients" })} (${clients.length})`, icon: Building2, dataLabel: "niro-tab-clients" });
    }
    if (canPlans) {
      list.push({ id: "plans", label: `${t("niroTabPlans", { defaultValue: "Subscription Plans" })} (${plans.length})`, icon: CreditCard, dataLabel: "niro-tab-plans" });
    }
    if (canExpenses) {
      list.push({ id: "expenses", label: `${t("niroTabExpenses", { defaultValue: "Niro Expenses" })} (${expenses.length})`, icon: DollarSign, dataLabel: "niro-tab-expenses" });
    }
    if (canEmployees) {
      list.push({ id: "employees", label: `${t("niroTabEmployees", { defaultValue: "Niro Team & Clients" })} (${employees.length})`, icon: Users, dataLabel: "niro-tab-employees" });
    }
    return list;
  }, [canFinancials, canClients, canPlans, canExpenses, canEmployees, clients.length, plans.length, expenses.length, employees.length, t]);

  useEffect(() => {
    if (tabs.length > 0 && !tabs.some((tab) => tab.id === activeTab)) {
      setActiveTab(tabs[0].id);
    }
  }, [tabs, activeTab]);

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

  const handleTogglePlanActive = async (plan) => {
    try {
      await updateNiroPlan(plan.id, { is_active: !plan.is_active });
      notifySuccess(t("niroPlanUpdated", { defaultValue: "Subscription plan updated." }));
      await loadAll();
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    }
  };

  const handleDeletePlan = async (plan) => {
    const confirmed = await confirmAction({
      title: t("deletePlanTitle", { defaultValue: "Delete Plan" }),
      text: t("deletePlanConfirm", { defaultValue: "Delete subscription plan {{name}}?", name: plan.name }),
      confirmText: t("delete", { defaultValue: "Delete" }),
      cancelText: t("cancel", { defaultValue: "Cancel" }),
      confirmTone: "danger",
    });
    if (!confirmed) return;
    try {
      await deleteNiroPlan(plan.id);
      notifySuccess(t("niroPlanDeleted", { defaultValue: "Subscription plan deleted." }));
      await loadAll();
    } catch (err) {
      notifyError(extractApiErrors(err).message);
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
      setExpenseForm({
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

  const handleDeleteExpense = async (expense) => {
    const confirmed = await confirmAction({
      title: t("deleteExpenseTitle", { defaultValue: "Delete Expense" }),
      text: t("deleteExpenseConfirm", {
        defaultValue: "Delete pending expense \"{{title}}\"?",
        title: expense.title,
      }),
      confirmText: t("delete", { defaultValue: "Delete" }),
      cancelText: t("cancel", { defaultValue: "Cancel" }),
      confirmTone: "danger",
    });
    if (!confirmed) return;
    try {
      await deleteNiroExpense(expense.id);
      notifySuccess(t("niroExpenseDeleted", { defaultValue: "Pending expense deleted." }));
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
      setEmpForm({
        firstname: "",
        lastname: "",
        email: "",
        password: "",
        permissions: ["saas_clients", "saas_financials"],
        assigned_school_ids: [],
        role_note: "Account Manager",
      });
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

  const handleWalletAdjustSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      await adjustNiroPlatformWallet({
        direction: walletForm.direction,
        amount: Number(walletForm.amount || 0),
        payment_method: walletForm.payment_method,
        notes: walletForm.notes.trim() || null,
      });
      notifySuccess(t("niroWalletAdjustedToast", { defaultValue: "Platform wallet updated." }));
      setWalletOpen(false);
      setWalletForm({ direction: "in", amount: "", payment_method: "bank_transfer", notes: "" });
      await loadAll();
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    } finally {
      setSaving(false);
    }
  };

  const resolvePlanAmount = useCallback(
    (planCode, cycle) => {
      const normalizedCode = String(planCode || "pro").toLowerCase();
      const normalizedCycle = cycle === "yearly" ? "yearly" : "monthly";
      const match = plans.find((p) => String(p.code || "").toLowerCase() === normalizedCode);
      if (match) {
        const price =
          normalizedCycle === "yearly"
            ? match.annual_price ??
              Math.round(
                Number(match.monthly_price ?? 0) *
                  12 *
                  (100 - Number(match.annual_discount_percent ?? 20)) /
                  100
              )
            : match.monthly_price ?? 0;
        return price ? String(price) : "";
      }
      const fallbackAmounts = {
        starter: { monthly: 14500, yearly: 139200 },
        pro: { monthly: 32000, yearly: 307200 },
        elearn: { monthly: 44000, yearly: 422400 },
        enterprise: { monthly: 45000, yearly: 432000 },
      };
      const fallback = fallbackAmounts[normalizedCode] || fallbackAmounts.pro;
      return String(fallback[normalizedCycle]);
    },
    [plans]
  );

  const openClientSubModal = (client) => {
    const plan = client.plan || "pro";
    const cycle = client.billing_cycle || "monthly";
    setSubTarget(client);
    setSubForm({
      plan,
      billing_cycle: cycle,
      amount: resolvePlanAmount(plan, cycle),
      applied_discount_percent: "0",
      payment_method: "bank_transfer",
      notes: "",
    });
  };

  const handleClientSubSubmit = async (e) => {
    e.preventDefault();
    if (!subTarget || saving) return;
    setSaving(true);
    try {
      await recordSaasSubscription({
        school_id: subTarget.id,
        plan: subForm.plan,
        billing_cycle: subForm.billing_cycle,
        amount: Number(subForm.amount || 0),
        applied_discount_percent: Number(subForm.applied_discount_percent || 0),
        payment_method: subForm.payment_method,
        notes: subForm.notes.trim() || null,
      });
      notifySuccess(t("subscriptionPaymentRecorded", { defaultValue: "Subscription payment recorded." }));
      setSubTarget(null);
      await loadAll();
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    } finally {
      setSaving(false);
    }
  };

  const summary = useMemo(() => financials?.summary || {}, [financials?.summary]);
  const charts = useMemo(() => financials?.charts || {}, [financials?.charts]);
  const recentTxs = useMemo(() => {
    const raw = financials?.recent_transactions || [];
    if (ledgerTypeFilter === "all") return raw;
    return raw.filter((tx) => tx.type === ledgerTypeFilter);
  }, [financials?.recent_transactions, ledgerTypeFilter]);

  const kpiCards = useMemo(() => {
    const list = [
      { label: t("niroSaasRevenue", { defaultValue: "SaaS Revenue" }), val: formatCurrency(summary.saas_revenue ?? 0, "DZD"), icon: Receipt, tone: "text-success", dataLabel: "niro-saas-revenue-kpi" },
      { label: t("niroEstimatedMrr", { defaultValue: "Estimated MRR" }), val: formatCurrency(summary.estimated_mrr ?? 0, "DZD"), icon: TrendingUp, tone: "text-primary", dataLabel: "niro-mrr-kpi" },
    ];
    if (canExpenses) {
      list.push({ label: t("niroPaidExpenses", { defaultValue: "Platform Expenses Paid" }), val: formatCurrency(summary.paid_expenses ?? 0, "DZD"), icon: DollarSign, tone: "text-danger", dataLabel: "niro-paid-expenses-kpi" });
    }
    list.push({ label: t("niroNetProfit", { defaultValue: "Net Platform Profit" }), val: formatCurrency(summary.net_platform_profit ?? 0, "DZD"), icon: ShieldCheck, tone: "text-foreground", dataLabel: "niro-net-profit-kpi" });
    if (canWalletAdjust) {
      list.push({ label: t("niroPlatformWallet", { defaultValue: "Platform Wallet" }), val: formatCurrency(summary.platform_wallet_balance ?? 0, "DZD"), icon: Wallet, tone: "text-primary", dataLabel: "niro-platform-wallet-kpi" });
    }
    return list;
  }, [summary, canExpenses, canWalletAdjust, t]);

  return (
    <SafeBoundary variant="section" onReset={loadAll}>
      <div className="mx-auto w-full max-w-7xl space-y-6 p-4 md:p-6" data-label="niro-platform-erp">
        <SectionHeader
          title={t("niroPlatformErpTitle", { defaultValue: "Niro SaaS Platform ERP" })}
          subtitle={
            <span className="flex flex-wrap items-center gap-2">
              <span>
                {t("niroPlatformErpDesc", {
                  defaultValue: "Manage subscription plans, recurring team salaries and expenses, assigned school accounts, and SaaS financial analytics.",
                })}
              </span>
              <StatusBadge
                data-label="niro-scope-badge"
                tone={financials?.scope === "assigned_clients" ? "info" : "primary"}
              >
                {financials?.scope === "assigned_clients"
                  ? t("niroScopeAssigned", { defaultValue: "Assigned Clients ({{count}})", count: summary.clients_count ?? clients.length })
                  : t("niroScopeGlobal", { defaultValue: "Global Platform ({{count}} Clients)", count: summary.clients_count ?? clients.length })}
              </StatusBadge>
            </span>
          }
          action={
            <div className="flex flex-wrap items-center gap-2">
              {canWalletAdjust && (
                <ActionButton
                  size="sm"
                  variant="outline"
                  dataLabel="niro-wallet-adjust-btn"
                  onClick={() => setWalletOpen(true)}
                >
                  <Wallet className="h-4 w-4" />
                  <span>{t("niroAdjustWallet", { defaultValue: "Adjust Wallet" })}</span>
                </ActionButton>
              )}
              {canPlans && (
                <ActionButton
                  size="sm"
                  variant="secondary"
                  dataLabel="niro-new-plan-btn"
                  onClick={() => openPlanModal(null)}
                >
                  <Plus className="h-4 w-4" />
                  <span>{t("addPlan", { defaultValue: "Add Plan" })}</span>
                </ActionButton>
              )}
              {canEmployees && (
                <ActionButton
                  size="sm"
                  variant="secondary"
                  dataLabel="niro-new-employee-btn"
                  onClick={() => setEmployeeOpen(true)}
                >
                  <Users className="h-4 w-4" />
                  <span>{t("addEmployee", { defaultValue: "Add Niro Staff" })}</span>
                </ActionButton>
              )}
              {canExpenses && (
                <ActionButton
                  size="sm"
                  variant="primary"
                  dataLabel="niro-new-expense-btn"
                  onClick={() => setExpenseOpen(true)}
                >
                  <Plus className="h-4 w-4" />
                  <span>{t("addExpense", { defaultValue: "Add Expense" })}</span>
                </ActionButton>
              )}
            </div>
          }
        />

        {error && <FormErrorBanner message={error} />}

        <SegmentedTabs items={tabs} activeId={activeTab} onChange={setActiveTab} />

        {loading ? (
          <CardGridSkeleton count={4} />
        ) : activeTab === "financials" && canFinancials ? (
          <div className="space-y-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {kpiCards.map((kpi) => {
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

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2" data-label="niro-financial-charts">
              <div className="rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5" data-label="niro-cashflow-chart">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">
                      {t("niroMonthlyCashflowTitle", { defaultValue: "Monthly SaaS Revenue vs Expenses" })}
                    </h3>
                    <p className="text-xs text-muted">{t("niroLast6Months", { defaultValue: "Last 6 months performance" })}</p>
                  </div>
                  <BarChart3 className="h-4 w-4 text-primary" />
                </div>
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%" minWidth={200}>
                    <BarChart data={charts.monthly_cashflow || []} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} width={56} />
                      <Tooltip />
                      <Bar dataKey="revenue" name={t("niroSaasRevenue", { defaultValue: "SaaS Revenue" })} fill="#2563eb" radius={[6, 6, 0, 0]} />
                      {canExpenses && (
                        <Bar dataKey="expenses" name={t("niroPaidExpenses", { defaultValue: "Expenses" })} fill="#ef4444" radius={[6, 6, 0, 0]} />
                      )}
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5" data-label="niro-plan-chart">
                <div className="mb-4 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-semibold text-foreground">
                      {t("niroPlanDistributionTitle", { defaultValue: "Collected Revenue & MRR by Plan" })}
                    </h3>
                    <p className="text-xs text-muted">
                      {t("niroPendingSalariesNote", {
                        defaultValue: "Monthly Salaries: {{sal}} · Pending Expenses: {{pend}}",
                        sal: formatCurrency(summary.recurring_monthly_salaries ?? 0, "DZD"),
                        pend: formatCurrency(summary.pending_expenses ?? 0, "DZD"),
                      })}
                    </p>
                  </div>
                  <CreditCard className="h-4 w-4 text-primary" />
                </div>
                <div className="h-56 w-full">
                  <ResponsiveContainer width="100%" height="100%" minWidth={200}>
                    <BarChart data={charts.revenue_by_plan || []} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                      <XAxis dataKey="plan" tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fontSize: 11, fill: "#64748b" }} axisLine={false} tickLine={false} width={56} />
                      <Tooltip />
                      <Bar dataKey="collected" name={t("niroSaasRevenue", { defaultValue: "Collected" })} fill="#10b981" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="mrr" name={t("niroEstimatedMrr", { defaultValue: "MRR" })} fill="#6366f1" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-foreground">
                  {t("niroLedgerHistory", { defaultValue: "Platform Financial Ledger" })}
                </h3>
                <select
                  data-label="niro-ledger-type-filter"
                  value={ledgerTypeFilter}
                  onChange={(e) => setLedgerTypeFilter(e.target.value)}
                  className="h-8 rounded-full border border-md-outline-variant bg-md-surface-lowest px-3 text-xs"
                >
                  <option value="all">{t("all", { defaultValue: "All Transactions" })}</option>
                  <option value="saas_subscription">{t("niroTxTypeSaasSub", { defaultValue: "SaaS Subscription" })}</option>
                  {canExpenses && <option value="niro_expense">{t("niroTxTypeExpense", { defaultValue: "Niro Expense" })}</option>}
                  {canExpenses && <option value="platform_wallet_deposit">{t("niroTxTypeWalletDeposit", { defaultValue: "Wallet Deposit" })}</option>}
                  {canExpenses && <option value="platform_wallet_withdrawal">{t("niroTxTypeWalletWithdrawal", { defaultValue: "Wallet Withdrawal" })}</option>}
                </select>
              </div>
              <DataTable
                dataLabel="niro-platform-ledger-table"
                data={recentTxs}
                columns={[
                  { key: "occurred_at", header: t("date", { defaultValue: "Date" }), render: (tx) => String(tx.occurred_at || tx.created_at || "").slice(0, 10) },
                  { key: "type", header: t("type", { defaultValue: "Type" }), render: (tx) => <StatusBadge tone={tx.direction === "in" ? "success" : "danger"}>{tx.type}</StatusBadge> },
                  { key: "school", header: t("school", { defaultValue: "School / Scope" }), render: (tx) => tx.school?.name || t("niroPlatformFallback", { defaultValue: "Niro Platform" }) },
                  { key: "amount", header: t("amount", { defaultValue: "Amount" }), mono: true, render: (tx) => formatCurrency(Math.abs(tx.amount ?? 0), "DZD") },
                  { key: "notes", header: t("notes", { defaultValue: "Notes" }), render: (tx) => tx.notes || "—" },
                ]}
              />
            </div>
          </div>
        ) : activeTab === "clients" && canClients ? (
          <DataTable
            dataLabel="niro-clients-table"
            data={clients}
            columns={[
              {
                key: "name",
                header: t("colSchool", { defaultValue: "Client School" }),
                render: (c) => (
                  <div>
                    <div className="font-semibold text-foreground">{c.name}</div>
                    <div className="font-mono text-xs text-muted">/{c.slug} {c.owner ? `· ${c.owner.email}` : ""}</div>
                  </div>
                ),
              },
              {
                key: "plan",
                header: t("saasPlan", { defaultValue: "Plan" }),
                render: (c) => (
                  <div className="flex items-center gap-1.5">
                    <StatusBadge tone="primary">{translatePlan(c.plan)}</StatusBadge>
                    <span className="font-mono text-xs text-muted">{c.billing_cycle}</span>
                  </div>
                ),
              },
              {
                key: "status",
                header: t("status", { defaultValue: "Status" }),
                render: (c) => <StatusBadge tone={c.status === "active" ? "success" : c.status === "trial" ? "info" : "warning"}>{translateStatus(c.status)}</StatusBadge>,
              },
              {
                key: "subscription_ends_at",
                header: t("niroSubExpiry", { defaultValue: "Period Ends" }),
                mono: true,
                render: (c) => c.subscription_ends_at || "—",
              },
              {
                key: "saas_revenue_collected",
                header: t("niroCollected", { defaultValue: "Collected" }),
                mono: true,
                render: (c) => formatCurrency(c.saas_revenue_collected ?? 0, "DZD"),
              },
              {
                key: "actions",
                header: t("actions", { defaultValue: "Actions" }),
                render: (c) => (
                  <ActionButton
                    size="xs"
                    variant="primary"
                    dataLabel={`niro-client-record-sub-${c.id}`}
                    onClick={() => openClientSubModal(c)}
                  >
                    <CreditCard className="h-3.5 w-3.5" />
                    <span>{t("recordSubscriptionPayment", { defaultValue: "Record Payment" })}</span>
                  </ActionButton>
                ),
              },
            ]}
          />
        ) : activeTab === "plans" && canPlans ? (
          <DataTable
            dataLabel="niro-plans-table"
            data={plans}
            columns={[
              { key: "name", header: t("plan", { defaultValue: "Plan" }), render: (p) => <div><div className="font-semibold">{p.name}</div><div className="text-xs text-muted">{p.code}</div></div> },
              { key: "monthly_price", header: t("monthlyPrice", { defaultValue: "Monthly" }), mono: true, render: (p) => formatCurrency(p.monthly_price, "DZD") },
              { key: "annual_price", header: t("annualPrice", { defaultValue: "Annual (-%)" }), mono: true, render: (p) => `${formatCurrency(p.annual_price, "DZD")} (-${p.annual_discount_percent}%)` },
              { key: "quotas", header: t("quotas", { defaultValue: "Quotas (Dept / Stud / Grp)" }), render: (p) => `${p.max_departments ?? "∞"} / ${p.max_students ?? "∞"} / ${p.max_groups ?? "∞"}` },
              { key: "is_active", header: t("status", { defaultValue: "Status" }), render: (p) => <StatusBadge tone={p.is_active ? "success" : "neutral"}>{p.is_active ? translateStatus("active") : t("inactive", { defaultValue: "Inactive" })}</StatusBadge> },
              {
                key: "actions",
                header: t("actions", { defaultValue: "Actions" }),
                render: (p) => (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <ActionButton size="xs" variant="secondary" dataLabel={`niro-edit-plan-${p.id}`} onClick={() => openPlanModal(p)}>
                      {t("edit", { defaultValue: "Edit" })}
                    </ActionButton>
                    <ActionButton size="xs" variant="outline" dataLabel={`niro-toggle-plan-${p.id}`} onClick={() => handleTogglePlanActive(p)}>
                      {p.is_active ? t("disable", { defaultValue: "Disable" }) : t("enable", { defaultValue: "Enable" })}
                    </ActionButton>
                    <ActionButton size="xs" variant="danger-subtle" dataLabel={`niro-delete-plan-${p.id}`} onClick={() => handleDeletePlan(p)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </ActionButton>
                  </div>
                ),
              },
            ]}
          />
        ) : activeTab === "expenses" && canExpenses ? (
          <DataTable
            dataLabel="niro-expenses-table"
            data={expenses}
            columns={[
              {
                key: "title",
                header: t("title", { defaultValue: "Title" }),
                render: (ex) => (
                  <div>
                    <div className="font-semibold">{ex.title}</div>
                    <div className="text-xs text-muted">
                      {ex.employee ? `${ex.employee.firstname} ${ex.employee.lastname} · ` : ""}
                      {ex.notes || "—"}
                    </div>
                  </div>
                ),
              },
              {
                key: "category",
                header: t("category", { defaultValue: "Category / Recurrence" }),
                render: (ex) => (
                  <StatusBadge tone="neutral">
                    {t(`niroExpCat_${ex.category}`, { defaultValue: ex.category })} ·{" "}
                    {t(`niroExpRec_${ex.recurrence}`, { defaultValue: ex.recurrence })}
                  </StatusBadge>
                ),
              },
              { key: "amount", header: t("amount", { defaultValue: "Amount" }), mono: true, render: (ex) => formatCurrency(ex.amount, "DZD") },
              { key: "due_date", header: t("dueDate", { defaultValue: "Due Date" }), render: (ex) => String(ex.due_date || "").slice(0, 10) },
              { key: "status", header: t("status", { defaultValue: "Status" }), render: (ex) => <StatusBadge tone={ex.status === "paid" ? "success" : "warning"}>{translateStatus(ex.status)}</StatusBadge> },
              {
                key: "actions",
                header: t("actions", { defaultValue: "Actions" }),
                render: (ex) =>
                  ex.status !== "paid" ? (
                    <div className="flex items-center gap-1.5">
                      <ActionButton size="xs" variant="primary" dataLabel={`niro-pay-expense-${ex.id}`} onClick={() => handlePayExpense(ex)}>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>{t("markPaid", { defaultValue: "Mark Paid" })}</span>
                      </ActionButton>
                      <ActionButton size="xs" variant="danger-subtle" dataLabel={`niro-delete-expense-${ex.id}`} onClick={() => handleDeleteExpense(ex)}>
                        <Trash2 className="h-3.5 w-3.5" />
                      </ActionButton>
                    </div>
                  ) : (
                    <span className="text-xs text-muted">{String(ex.paid_at || "").slice(0, 10)}</span>
                  ),
              },
            ]}
          />
        ) : activeTab === "employees" && canEmployees ? (
          <DataTable
            dataLabel="niro-employees-table"
            data={employees}
            columns={[
              { key: "name", header: t("employee", { defaultValue: "Employee" }), render: (emp) => <div><div className="font-semibold">{emp.firstname} {emp.lastname}</div><div className="text-xs text-muted">{emp.email}</div></div> },
              { key: "role", header: t("role", { defaultValue: "Role" }), render: (emp) => <StatusBadge tone={emp.role === "admin" ? "warning" : "primary"}>{translateRole(emp.role)}</StatusBadge> },
              { key: "permissions", header: t("permissions", { defaultValue: "Permissions" }), render: (emp) => (emp.permissions || []).join(", ") || "—" },
              { key: "schools", header: t("assignedSchools", { defaultValue: "Assigned Client Schools" }), render: (emp) => emp.role === "admin" ? t("allSchools", { defaultValue: "All Schools" }) : (emp.assigned_schools || []).map((s) => s.name).join(", ") || "—" },
              {
                key: "actions",
                header: t("actions", { defaultValue: "Actions" }),
                render: (emp) =>
                  emp.role !== "admin" ? (
                    <ActionButton size="xs" variant="secondary" dataLabel={`niro-assign-emp-${emp.id}`} onClick={() => openAssignModal(emp)}>
                      <Building2 className="h-3.5 w-3.5" />
                      <span>{t("assignClients", { defaultValue: "Assign" })}</span>
                    </ActionButton>
                  ) : null,
              },
            ]}
          />
        ) : (
          <EmptyState title={t("noAccessTitle", { defaultValue: "No Niro platform module enabled" })} />
        )}

        <Dialog open={planOpen} onClose={() => setPlanOpen(false)} size="md" dataLabel="niro-plan-dialog" title={editingPlan ? t("editPlan", { defaultValue: "Edit Plan" }) : t("addPlan", { defaultValue: "Create Plan" })}>
          <form onSubmit={handlePlanSubmit} className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <input disabled={Boolean(editingPlan)} data-label="niro-plan-code" placeholder={t("niroPlanCodePlaceholder", { defaultValue: "Code (e.g. elearn)" })} value={planForm.code} onChange={(e) => setPlanForm((p) => ({ ...p, code: e.target.value }))} className="h-9 rounded-xl border border-md-outline-variant px-3" required />
              <input data-label="niro-plan-name" placeholder={t("niroPlanNamePlaceholder", { defaultValue: "Plan Name" })} value={planForm.name} onChange={(e) => setPlanForm((p) => ({ ...p, name: e.target.value }))} className="h-9 rounded-xl border border-md-outline-variant px-3" required />
              <input type="number" data-label="niro-plan-monthly" placeholder={t("niroPlanMonthlyPlaceholder", { defaultValue: "Monthly DZD" })} value={planForm.monthly_price} onChange={(e) => setPlanForm((p) => ({ ...p, monthly_price: e.target.value }))} className="h-9 rounded-xl border border-md-outline-variant px-3" required />
              <input type="number" data-label="niro-plan-discount" placeholder={t("niroPlanDiscountPlaceholder", { defaultValue: "Annual Discount %" })} value={planForm.annual_discount_percent} onChange={(e) => setPlanForm((p) => ({ ...p, annual_discount_percent: e.target.value }))} className="h-9 rounded-xl border border-md-outline-variant px-3" />
              <input type="number" data-label="niro-plan-depts" placeholder={t("saasMaxDepartments", { defaultValue: "Max Departments" })} value={planForm.max_departments} onChange={(e) => setPlanForm((p) => ({ ...p, max_departments: e.target.value }))} className="h-9 rounded-xl border border-md-outline-variant px-3" />
              <input type="number" data-label="niro-plan-students" placeholder={t("saasMaxStudents", { defaultValue: "Max Students" })} value={planForm.max_students} onChange={(e) => setPlanForm((p) => ({ ...p, max_students: e.target.value }))} className="h-9 rounded-xl border border-md-outline-variant px-3" />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <ActionButton type="button" variant="secondary" size="sm" onClick={() => setPlanOpen(false)}>{t("cancel")}</ActionButton>
              <ActionButton type="submit" variant="primary" size="sm" dataLabel="niro-plan-save" loading={saving}>{t("save")}</ActionButton>
            </div>
          </form>
        </Dialog>

        <Dialog open={expenseOpen} onClose={() => setExpenseOpen(false)} size="md" dataLabel="niro-expense-dialog" title={t("addExpense", { defaultValue: "Record Niro Expense" })}>
          <form onSubmit={handleExpenseSubmit} className="space-y-3 text-xs">
            <input data-label="niro-expense-title" placeholder={t("title", { defaultValue: "Title" })} value={expenseForm.title} onChange={(e) => setExpenseForm((p) => ({ ...p, title: e.target.value }))} className="h-9 w-full rounded-xl border border-md-outline-variant px-3" required />
            <div className="grid grid-cols-2 gap-3">
              <select data-label="niro-expense-category" value={expenseForm.category} onChange={(e) => setExpenseForm((p) => ({ ...p, category: e.target.value }))} className="h-9 rounded-xl border border-md-outline-variant px-3">
                <option value="operations">{t("niroExpCat_operations", { defaultValue: "Operations" })}</option>
                <option value="salary">{t("niroExpCat_salary", { defaultValue: "Employee Salary" })}</option>
                <option value="infrastructure">{t("niroExpCat_infrastructure", { defaultValue: "Infrastructure / Servers" })}</option>
                <option value="marketing">{t("niroExpCat_marketing", { defaultValue: "Marketing" })}</option>
                <option value="legal">{t("niroExpCat_legal", { defaultValue: "Legal" })}</option>
              </select>
              <select data-label="niro-expense-recurrence" value={expenseForm.recurrence} onChange={(e) => setExpenseForm((p) => ({ ...p, recurrence: e.target.value }))} className="h-9 rounded-xl border border-md-outline-variant px-3">
                <option value="one_time">{t("niroExpRec_one_time", { defaultValue: "One Time" })}</option>
                <option value="monthly">{t("niroExpRec_monthly", { defaultValue: "Monthly Recurring" })}</option>
                <option value="yearly">{t("niroExpRec_yearly", { defaultValue: "Yearly" })}</option>
              </select>
              <input type="number" min="1" data-label="niro-expense-amount" placeholder={t("niroAmountDzdPlaceholder", { defaultValue: "Amount (DZD)" })} value={expenseForm.amount} onChange={(e) => setExpenseForm((p) => ({ ...p, amount: e.target.value }))} className="h-9 rounded-xl border border-md-outline-variant px-3" required />
              <input type="date" data-label="niro-expense-date" value={expenseForm.due_date} onChange={(e) => setExpenseForm((p) => ({ ...p, due_date: e.target.value }))} className="h-9 rounded-xl border border-md-outline-variant px-3" required />
              <select data-label="niro-expense-status" value={expenseForm.status} onChange={(e) => setExpenseForm((p) => ({ ...p, status: e.target.value }))} className="h-9 rounded-xl border border-md-outline-variant px-3">
                <option value="pending">{translateStatus("pending")}</option>
                <option value="paid">{t("niroExpStatusPaid", { defaultValue: "Paid Immediately" })}</option>
              </select>
              <select data-label="niro-expense-method" value={expenseForm.payment_method} onChange={(e) => setExpenseForm((p) => ({ ...p, payment_method: e.target.value }))} className="h-9 rounded-xl border border-md-outline-variant px-3">
                <option value="bank_transfer">{t("paymentMethodBankTransfer", { defaultValue: "Bank Transfer" })}</option>
                <option value="ccp">{t("paymentMethodCcp", { defaultValue: "CCP" })}</option>
                <option value="cash">{t("paymentMethodCash", { defaultValue: "Cash" })}</option>
              </select>
            </div>
            {expenseForm.category === "salary" && employees.length > 0 && (
              <select data-label="niro-expense-employee" value={expenseForm.employee_user_id} onChange={(e) => setExpenseForm((p) => ({ ...p, employee_user_id: e.target.value }))} className="h-9 w-full rounded-xl border border-md-outline-variant px-3">
                <option value="">{t("selectEmployeeOptional", { defaultValue: "Link Niro Staff Member (Optional)" })}</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.firstname} {emp.lastname} ({emp.email})
                  </option>
                ))}
              </select>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <ActionButton type="button" variant="secondary" size="sm" onClick={() => setExpenseOpen(false)}>{t("cancel")}</ActionButton>
              <ActionButton type="submit" variant="primary" size="sm" dataLabel="niro-expense-save" loading={saving}>{t("save")}</ActionButton>
            </div>
          </form>
        </Dialog>

        <Dialog open={employeeOpen} onClose={() => setEmployeeOpen(false)} size="md" dataLabel="niro-employee-dialog" title={t("addEmployee", { defaultValue: "Add Niro Team Employee" })}>
          <form onSubmit={handleCreateEmployee} className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <input data-label="niro-emp-firstname" placeholder={t("firstname", { defaultValue: "First Name" })} value={empForm.firstname} onChange={(e) => setEmpForm((p) => ({ ...p, firstname: e.target.value }))} className="h-9 rounded-xl border border-md-outline-variant px-3" required />
              <input data-label="niro-emp-lastname" placeholder={t("lastname", { defaultValue: "Last Name" })} value={empForm.lastname} onChange={(e) => setEmpForm((p) => ({ ...p, lastname: e.target.value }))} className="h-9 rounded-xl border border-md-outline-variant px-3" required />
              <input type="email" data-label="niro-emp-email" placeholder={t("email", { defaultValue: "Email" })} value={empForm.email} onChange={(e) => setEmpForm((p) => ({ ...p, email: e.target.value }))} className="h-9 rounded-xl border border-md-outline-variant px-3" required />
              <input type="password" data-label="niro-emp-password" placeholder={t("password", { defaultValue: "Password" })} value={empForm.password} onChange={(e) => setEmpForm((p) => ({ ...p, password: e.target.value }))} className="h-9 rounded-xl border border-md-outline-variant px-3" required />
            </div>
            <div>
              <p className="mb-1.5 font-semibold text-foreground">{t("permissions", { defaultValue: "Platform Permissions" })}</p>
              <div className="flex flex-wrap gap-2">
                {PLATFORM_PERMISSION_OPTIONS.map((perm) => (
                  <label key={perm} className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-md-outline-variant px-2.5 py-1.5">
                    <input
                      type="checkbox"
                      data-label={`niro-emp-perm-${perm}`}
                      checked={empForm.permissions.includes(perm)}
                      onChange={(e) =>
                        setEmpForm((prev) => ({
                          ...prev,
                          permissions: e.target.checked
                            ? [...prev.permissions, perm]
                            : prev.permissions.filter((p) => p !== perm),
                        }))
                      }
                    />
                    <span>{perm}</span>
                  </label>
                ))}
              </div>
            </div>
            {schools.length > 0 && (
              <div>
                <p className="mb-1.5 font-semibold text-foreground">{t("assignedSchools", { defaultValue: "Assigned Client Schools" })}</p>
                <div className="max-h-36 space-y-1 overflow-y-auto rounded-xl border border-md-outline-variant p-2">
                  {schools.map((sc) => (
                    <label key={sc.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1 hover:bg-md-surface-low">
                      <input
                        type="checkbox"
                        data-label={`niro-emp-school-${sc.id}`}
                        checked={empForm.assigned_school_ids.includes(String(sc.id))}
                        onChange={(e) =>
                          setEmpForm((prev) => ({
                            ...prev,
                            assigned_school_ids: e.target.checked
                              ? [...prev.assigned_school_ids, String(sc.id)]
                              : prev.assigned_school_ids.filter((id) => id !== String(sc.id)),
                          }))
                        }
                      />
                      <span className="font-medium">{sc.name}</span>
                    </label>
                  ))}
                </div>
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <ActionButton type="button" variant="secondary" size="sm" onClick={() => setEmployeeOpen(false)}>{t("cancel")}</ActionButton>
              <ActionButton type="submit" variant="primary" size="sm" dataLabel="niro-emp-save" loading={saving}>{t("save")}</ActionButton>
            </div>
          </form>
        </Dialog>

        <Dialog open={Boolean(assignTarget)} onClose={() => setAssignTarget(null)} size="md" dataLabel="niro-assign-dialog" title={`${t("assignClients", { defaultValue: "Assign Clients" })} — ${assignTarget?.firstname || ""}`}>
          <form onSubmit={handleSaveAssignments} className="space-y-4 text-xs">
            <div>
              <p className="mb-1.5 font-semibold text-foreground">{t("permissions", { defaultValue: "Platform Permissions" })}</p>
              <div className="flex flex-wrap gap-2">
                {PLATFORM_PERMISSION_OPTIONS.map((perm) => (
                  <label key={perm} className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-md-outline-variant px-2.5 py-1.5">
                    <input
                      type="checkbox"
                      data-label={`niro-assign-perm-${perm}`}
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
                        data-label={`niro-assign-school-${sc.id}`}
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
              <ActionButton type="submit" variant="primary" size="sm" dataLabel="niro-assign-save" loading={saving}>{t("save")}</ActionButton>
            </div>
          </form>
        </Dialog>

        <Dialog open={walletOpen} onClose={() => setWalletOpen(false)} size="sm" dataLabel="niro-wallet-dialog" title={t("niroAdjustWallet", { defaultValue: "Adjust Niro Platform Wallet" })}>
          <form onSubmit={handleWalletAdjustSubmit} className="space-y-3 text-xs">
            <select data-label="niro-wallet-direction" value={walletForm.direction} onChange={(e) => setWalletForm((p) => ({ ...p, direction: e.target.value }))} className="h-9 w-full rounded-xl border border-md-outline-variant px-3">
              <option value="in">{t("niroWalletDepositOpt", { defaultValue: "Deposit / Capital In (+)" })}</option>
              <option value="out">{t("niroWalletWithdrawOpt", { defaultValue: "Withdrawal / Payout Out (-)" })}</option>
            </select>
            <input type="number" min="1" data-label="niro-wallet-amount" placeholder={t("niroAmountDzdPlaceholder", { defaultValue: "Amount (DZD)" })} value={walletForm.amount} onChange={(e) => setWalletForm((p) => ({ ...p, amount: e.target.value }))} className="font-mono-num h-9 w-full rounded-xl border border-md-outline-variant px-3" required />
            <select data-label="niro-wallet-method" value={walletForm.payment_method} onChange={(e) => setWalletForm((p) => ({ ...p, payment_method: e.target.value }))} className="h-9 w-full rounded-xl border border-md-outline-variant px-3">
              <option value="bank_transfer">{t("paymentMethodBankTransfer", { defaultValue: "Bank Transfer" })}</option>
              <option value="ccp">{t("paymentMethodCcp", { defaultValue: "CCP" })}</option>
              <option value="cash">{t("paymentMethodCash", { defaultValue: "Cash" })}</option>
            </select>
            <input data-label="niro-wallet-notes" placeholder={t("notes", { defaultValue: "Notes" })} value={walletForm.notes} onChange={(e) => setWalletForm((p) => ({ ...p, notes: e.target.value }))} className="h-9 w-full rounded-xl border border-md-outline-variant px-3" />
            <div className="flex justify-end gap-2 pt-2">
              <ActionButton type="button" variant="secondary" size="sm" onClick={() => setWalletOpen(false)}>{t("cancel")}</ActionButton>
              <ActionButton type="submit" variant="primary" size="sm" dataLabel="niro-wallet-save" loading={saving}>{t("confirm", { defaultValue: "Confirm" })}</ActionButton>
            </div>
          </form>
        </Dialog>

        <Dialog open={Boolean(subTarget)} onClose={() => setSubTarget(null)} size="md" dataLabel="niro-record-sub-dialog" title={`${t("recordSubscriptionPayment", { defaultValue: "Record Subscription" })} — ${subTarget?.name || ""}`}>
          <form onSubmit={handleClientSubSubmit} className="space-y-3 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <select
                data-label="niro-sub-plan"
                value={subForm.plan}
                onChange={(e) => {
                  const nextPlan = e.target.value;
                  setSubForm((p) => ({
                    ...p,
                    plan: nextPlan,
                    amount: resolvePlanAmount(nextPlan, p.billing_cycle),
                  }));
                }}
                className="h-9 rounded-xl border border-md-outline-variant px-3"
              >
                <option value="starter">{translatePlan("starter")}</option>
                <option value="pro">{translatePlan("pro")}</option>
                <option value="elearn">{translatePlan("elearn")}</option>
                <option value="enterprise">{translatePlan("enterprise")}</option>
              </select>
              <select
                data-label="niro-sub-cycle"
                value={subForm.billing_cycle}
                onChange={(e) => {
                  const nextCycle = e.target.value;
                  setSubForm((p) => ({
                    ...p,
                    billing_cycle: nextCycle,
                    amount: resolvePlanAmount(p.plan, nextCycle),
                  }));
                }}
                className="h-9 rounded-xl border border-md-outline-variant px-3"
              >
                <option value="monthly">{t("billingMonthly")}</option>
                <option value="yearly">{t("billingAnnual")}</option>
              </select>
              <input type="number" min="1" data-label="niro-sub-amount" placeholder={t("niroAmountDzdPlaceholder", { defaultValue: "Amount (DZD)" })} value={subForm.amount} onChange={(e) => setSubForm((p) => ({ ...p, amount: e.target.value }))} className="font-mono-num h-9 rounded-xl border border-md-outline-variant px-3" required />
              <input type="number" min="0" max="90" data-label="niro-sub-discount" placeholder={t("niroDiscountPlaceholder", { defaultValue: "Discount %" })} value={subForm.applied_discount_percent} onChange={(e) => setSubForm((p) => ({ ...p, applied_discount_percent: e.target.value }))} className="font-mono-num h-9 rounded-xl border border-md-outline-variant px-3" />
            </div>
            <select data-label="niro-sub-method" value={subForm.payment_method} onChange={(e) => setSubForm((p) => ({ ...p, payment_method: e.target.value }))} className="h-9 w-full rounded-xl border border-md-outline-variant px-3">
              <option value="bank_transfer">{t("paymentMethodBankTransfer", { defaultValue: "Bank Transfer" })}</option>
              <option value="ccp">{t("paymentMethodCcp", { defaultValue: "CCP" })}</option>
              <option value="cash">{t("paymentMethodCash", { defaultValue: "Cash" })}</option>
            </select>
            <input data-label="niro-sub-notes" placeholder={t("notes", { defaultValue: "Notes" })} value={subForm.notes} onChange={(e) => setSubForm((p) => ({ ...p, notes: e.target.value }))} className="h-9 w-full rounded-xl border border-md-outline-variant px-3" />
            <div className="flex justify-end gap-2 pt-2">
              <ActionButton type="button" variant="secondary" size="sm" onClick={() => setSubTarget(null)}>{t("cancel")}</ActionButton>
              <ActionButton type="submit" variant="primary" size="sm" dataLabel="niro-sub-save" loading={saving}>{t("confirm", { defaultValue: "Confirm" })}</ActionButton>
            </div>
          </form>
        </Dialog>
      </div>
    </SafeBoundary>
  );
}

export default NiroPlatformErp;
