import { lazy, useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";
import {
	ArrowRight,
	Building2,
	CreditCard,
	Download,
	Globe,
	GraduationCap,
	Landmark,
	RefreshCw,
	ShieldCheck,
	TrendingDown,
	TrendingUp,
	Wallet,
} from "lucide-react";
import { userAtom } from "@/Components/Atoms/AuthAtoms";
import { activeSchoolIdAtom, schoolsAtom } from "@/config/tenantAtoms.js";
import { extractApiErrors } from "@/config/axios.js";
import { useSwitchSchool } from "@/hooks/useSchools.js";
import {
	exportGlobalSaasCsv,
	fetchGlobalSaasOverview,
	recordSaasSubscription,
} from "@/services/saasGlobal.js";
import { notifyError, notifySuccess } from "@/utils/feedback.js";
import {
	formatCurrency,
	translatePlan,
	translateStatus,
} from "@/utils/i18nDynamic.js";
import {
	ActionButton,
	CalendarSkeleton,
	DetailSkeleton,
	FieldError,
	FormErrorBanner,
	SafeBoundary,
} from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import {
	IconButton,
	KpiCard,
	SectionHeader,
	SegmentedTabs,
	StatusBadge,
} from "@/Components/UI/Primitives";

const EmployeeDashboard = lazy(() =>
	import("./EmployeeDashboard").then((m) => ({ default: m.EmployeeDashboard }))
);
const Cards = lazy(() =>
	import("@/Components/Cards/Cards").then((m) => ({
		default: m.Cards ?? m.default,
	}))
);
const ProgramCalendar = lazy(() =>
	import("@/Management/Sessions/ProgramCalendar").then((m) => ({
		default: m.ProgramCalendar,
	}))
);
const User = lazy(() =>
	import("@/Management/Users/Users/User").then((m) => ({ default: m.User }))
);

const PLAN_TONES = {
	starter: "neutral",
	pro: "primary",
	elearn: "info",
	enterprise: "warning",
};

const STATUS_TONES = {
	active: "success",
	trial: "info",
	pending: "warning",
	suspended: "danger",
	rejected: "danger",
};

function SuperAdminGlobalHub({ onManagedSchool, isPlatformEmployee = false, platformPermissions = [] }) {
	const { t, i18n } = useTranslation();
	const dateLocale =
		i18n.language === "ar" ? "ar-DZ" : i18n.language === "fr" ? "fr-FR" : "en-US";
	const { switchSchool, isPending: isSwitching } = useSwitchSchool();

	const [overview, setOverview] = useState(null);
	const [isLoading, setIsLoading] = useState(true);
	const [error, setError] = useState("");
	const [search, setSearch] = useState("");
	const [exportingCsv, setExportingCsv] = useState(false);
	const [switchingId, setSwitchingId] = useState(null);

	// Subscription modal state
	const [subModalOpen, setSubModalOpen] = useState(false);
	const [subSchoolId, setSubSchoolId] = useState("");
	const [subPlan, setSubPlan] = useState("pro");
	const [subCycle, setSubCycle] = useState("monthly");
	const [subDiscount, setSubDiscount] = useState("0");
	const [subAmount, setSubAmount] = useState("");
	const [subMethod, setSubMethod] = useState("bank_transfer");
	const [subNotes, setSubNotes] = useState("");
	const [subSaving, setSubSaving] = useState(false);
	const [subError, setSubError] = useState("");
	const [subFieldErrors, setSubFieldErrors] = useState({});

	const loadOverview = useCallback(async () => {
		setIsLoading(true);
		setError("");
		try {
			const data = await fetchGlobalSaasOverview();
			setOverview(data);
		} catch (err) {
			setError(extractApiErrors(err).message);
		} finally {
			setIsLoading(false);
		}
	}, []);

	useEffect(() => {
		loadOverview();
	}, [loadOverview]);

	const totals = overview?.totals ?? {};
	const allSchools = useMemo(() => overview?.schools ?? [], [overview]);
	const saasTransactions = useMemo(
		() => overview?.saas_transactions ?? [],
		[overview]
	);

	const filteredSchools = useMemo(() => {
		const q = search.trim().toLowerCase();
		if (!q) return allSchools;
		return allSchools.filter((s) => {
			const ownerName = [s.owner?.firstname, s.owner?.lastname, s.owner?.email]
				.filter(Boolean)
				.join(" ");
			const haystack = [s.name, s.slug, s.plan, s.status, ownerName]
				.filter(Boolean)
				.join(" ")
				.toLowerCase();
			return haystack.includes(q);
		});
	}, [allSchools, search]);

	const openSubscriptionModal = useCallback(
		(school = null) => {
			const target = school || allSchools[0] || null;
			setSubSchoolId(target?.id || "");
			setSubPlan(target?.plan || "pro");
			setSubCycle(target?.billing_cycle || "monthly");
			setSubDiscount("0");
			setSubAmount("");
			setSubMethod("bank_transfer");
			setSubNotes("");
			setSubError("");
			setSubFieldErrors({});
			setSubModalOpen(true);
		},
		[allSchools]
	);

	const closeSubscriptionModal = () => {
		if (subSaving) return;
		setSubModalOpen(false);
	};

	const handleSubmitSubscription = async (event) => {
		event.preventDefault();
		if (subSaving) return;

		const nextErrors = {};
		if (!subSchoolId) nextErrors.school_id = t("saasSubSchoolRequired");
		const numAmount = Number(subAmount);
		if (!Number.isFinite(numAmount) || numAmount <= 0) {
			nextErrors.amount = t("expenseAmountPositiveError");
		}
		if (Object.keys(nextErrors).length > 0) {
			setSubFieldErrors(nextErrors);
			setSubError(Object.values(nextErrors)[0]);
			return;
		}

		setSubSaving(true);
		setSubError("");
		setSubFieldErrors({});
		try {
			await recordSaasSubscription({
				school_id: subSchoolId,
				amount: numAmount,
				plan: subPlan,
				billing_cycle: subCycle,
				applied_discount_percent: Number(subDiscount || 0),
				payment_method: subMethod,
				notes: subNotes.trim() || null,
			});
			notifySuccess(t("subscriptionPaymentRecorded"));
			setSubModalOpen(false);
			await loadOverview();
		} catch (err) {
			const extracted = extractApiErrors(err);
			setSubError(extracted.message);
			setSubFieldErrors(extracted.fieldErrors);
			notifyError(extracted.message);
		} finally {
			setSubSaving(false);
		}
	};

	const handleExportCsv = async () => {
		if (exportingCsv) return;
		setExportingCsv(true);
		try {
			await exportGlobalSaasCsv();
			notifySuccess(t("globalCsvExported"));
		} catch (err) {
			notifyError(extractApiErrors(err).message || t("globalCsvExportFailed"));
		} finally {
			setExportingCsv(false);
		}
	};

	const handleManageSchool = useCallback(
		async (school) => {
			if (!school?.id || isSwitching) return;
			setSwitchingId(school.id);
			try {
				const res = await switchSchool(school.id);
				if (res?.success !== false) {
					onManagedSchool?.(school);
				}
			} finally {
				setSwitchingId(null);
			}
		},
		[isSwitching, switchSchool, onManagedSchool]
	);

	const schoolColumns = useMemo(
		() => [
			{
				key: "name",
				header: t("colSchool"),
				nowrap: false,
				render: (s) => (
					<div className="min-w-[160px]">
						<div className="font-semibold text-foreground">{s.name}</div>
						<div className="font-mono text-xs text-muted">
							<span dir="ltr">/{s.slug}</span>
							{s.owner
								? ` · ${[s.owner.firstname, s.owner.lastname].filter(Boolean).join(" ") || s.owner.email}`
								: ""}
						</div>
					</div>
				),
			},
			{
				key: "plan",
				header: t("saasPlan"),
				render: (s) => (
					<div className="flex flex-wrap items-center gap-1.5">
						<StatusBadge tone={PLAN_TONES[(s.plan || "starter").toLowerCase()] || "neutral"}>
							{translatePlan(s.plan || "starter")}
						</StatusBadge>
						<StatusBadge tone={STATUS_TONES[(s.status || "active").toLowerCase()] || "success"}>
							{translateStatus(s.status || "active")}
						</StatusBadge>
					</div>
				),
			},
			{
				key: "students_count",
				header: t("colStudentCapacity"),
				mono: true,
				render: (s) => {
					const max = Number(s.max_students || 0);
					const count = Number(s.students_count || 0);
					const pct = max > 0 ? Math.min(100, Math.round((count / max) * 100)) : 0;
					return (
						<div className="min-w-[110px] space-y-1">
							<div className="text-xs font-medium text-foreground">
								{count} / {max || "∞"}
							</div>
							{max > 0 ? (
								<div className="h-1.5 w-full overflow-hidden rounded-full bg-md-surface-container">
									<div
										className="h-full rounded-full bg-primary transition-all"
										style={{ width: `${pct}%` }}
									/>
								</div>
							) : null}
						</div>
					);
				},
			},
			{
				key: "academics",
				header: t("colAcademicsSummary"),
				mono: true,
				render: (s) => (
					<span className="text-xs text-muted">
						{s.teachers_count ?? 0}T · {s.groups_count ?? 0}G · {s.dawarats_count ?? 0}D
					</span>
				),
			},
			{
				key: "money_in",
				header: t("colMoneyIn"),
				align: "end",
				mono: true,
				cellClassName: "font-medium text-emerald-700 dark:text-emerald-400",
				render: (s) => formatCurrency(s.money_in ?? 0, "DZD"),
			},
			{
				key: "expenses_total",
				header: t("expensesTitle"),
				align: "end",
				mono: true,
				cellClassName: "text-muted",
				render: (s) => formatCurrency(s.expenses_total ?? 0, "DZD"),
			},
			{
				key: "payouts_total",
				header: t("colPayouts"),
				align: "end",
				mono: true,
				render: (s) => (
					<div className="flex flex-col items-end">
						<span className="font-medium text-foreground">
							{formatCurrency(s.payouts_total ?? 0, "DZD")}
						</span>
						{Number(s.unpaid_payouts_total || 0) > 0 ? (
							<span className="text-xs text-amber-700 dark:text-amber-400">
								{t("unpaidLabel")}: {formatCurrency(s.unpaid_payouts_total, "DZD")}
							</span>
						) : null}
					</div>
				),
			},
			{
				key: "net_balance",
				header: t("colNetBalance"),
				align: "end",
				mono: true,
				cellClassName: "font-semibold",
				render: (s) => (
					<span
						className={
							Number(s.net_balance || 0) >= 0
								? "text-emerald-700 dark:text-emerald-400"
								: "text-red-700 dark:text-red-400"
						}
					>
						{formatCurrency(s.net_balance ?? 0, "DZD")}
					</span>
				),
			},
			{
				key: "actions",
				header: t("commonActions"),
				type: "actions",
				align: "end",
				render: (s) => (
					<>
						{!isPlatformEmployee && String(s.status || "").toLowerCase() === "pending" && (
							<Link
								to="/saas/schools?status=pending"
								data-label={`hub-validate-school-${s.id}`}
								className="inline-flex h-7 items-center gap-1 rounded-full bg-warning/15 px-2.5 text-xs font-semibold text-warning hover:bg-warning/25"
							>
								<ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
								<span>{t("validateSchoolAction", { defaultValue: "Validate" })}</span>
							</Link>
						)}
						{(!isPlatformEmployee || platformPermissions.includes("saas_clients")) && (
							<IconButton
								tone="primary"
								size="sm"
								aria-label={t("recordSubscriptionPayment")}
								data-label={`record-sub-${s.id}`}
								onClick={() => openSubscriptionModal(s)}
							>
								<CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
							</IconButton>
						)}
						<ActionButton
							type="button"
							variant="secondary"
							size="xs"
							loading={switchingId === s.id}
							disabled={isSwitching}
							data-label={`manage-school-${s.id}`}
							onClick={() => handleManageSchool(s)}
						>
							<span>{t("manageSchoolAction")}</span>
							<ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
						</ActionButton>
					</>
				),
			},
		],
		[t, switchingId, isSwitching, handleManageSchool, openSubscriptionModal, isPlatformEmployee, platformPermissions]
	);

	const saasTxColumns = useMemo(
		() => [
			{
				key: "occurred_at",
				header: t("colDate"),
				mono: true,
				render: (tx) =>
					tx.occurred_at || tx.created_at
						? new Date(tx.occurred_at || tx.created_at).toLocaleDateString(dateLocale, {
								year: "numeric",
								month: "short",
								day: "2-digit",
							})
						: "—",
			},
			{
				key: "school",
				header: t("colSchool"),
				cellClassName: "font-semibold",
				render: (tx) => tx.school?.name || "—",
			},
			{
				key: "payment_method",
				header: t("paymentMethodLabel"),
				render: (tx) => (
					<StatusBadge tone="neutral">{tx.payment_method || "cash"}</StatusBadge>
				),
			},
			{
				key: "notes",
				header: t("colDescription"),
				nowrap: false,
				cellClassName: "text-muted",
				render: (tx) => tx.notes || "—",
			},
			{
				key: "amount",
				header: t("amount"),
				align: "end",
				mono: true,
				cellClassName: "font-semibold text-emerald-700 dark:text-emerald-400",
				render: (tx) => formatCurrency(tx.amount ?? 0, "DZD"),
			},
		],
		[t, dateLocale]
	);

	const inputCls =
		"mt-1.5 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3.5 py-2.5 text-sm text-foreground placeholder:text-placeholder transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";

	return (
		<div className="space-y-6">
			<SectionHeader
				title={t("globalNiroPlatformTitle")}
				subtitle={t("globalNiroPlatformSubtitle")}
				action={
					<div className="flex flex-wrap items-center gap-2">
						<IconButton
							tone="neutral"
							size="md"
							loading={isLoading}
							disabled={isLoading}
							aria-label={t("refreshLabel")}
							data-label="refresh-global-overview-btn"
							onClick={loadOverview}
						>
							<RefreshCw className="h-4 w-4" aria-hidden="true" />
						</IconButton>
						<ActionButton
							type="button"
							variant="secondary"
							size="sm"
							loading={exportingCsv}
							data-label="export-all-schools-csv-btn"
							onClick={handleExportCsv}
						>
							<Download className="h-3.5 w-3.5" aria-hidden="true" />
							<span>{t("exportAllSchoolsCsv")}</span>
						</ActionButton>
						{(!isPlatformEmployee || platformPermissions.includes("saas_clients")) && (
							<ActionButton
								type="button"
								variant="primary"
								size="sm"
								data-label="record-subscription-btn"
								onClick={() => openSubscriptionModal(null)}
							>
								<CreditCard className="h-3.5 w-3.5" aria-hidden="true" />
								<span>{t("recordSubscriptionPayment")}</span>
							</ActionButton>
						)}
						<Link
							to="/saas/platform"
							data-label="hub-open-platform-erp-link"
							className="inline-flex h-9 items-center gap-1.5 rounded-full border border-md-outline-variant bg-md-surface-lowest px-4 text-xs font-semibold text-foreground hover:bg-md-surface-high"
						>
							<ShieldCheck className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
							<span>{t("navSaasPlatform", { defaultValue: "Niro Platform ERP" })}</span>
						</Link>
					</div>
				}
			/>

			{error ? <FormErrorBanner message={error} /> : null}

			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
				<KpiCard
					dataLabel="kpi-total-schools"
					label={t("kpiActiveSchools")}
					value={`${totals.active_schools ?? 0} / ${totals.total_schools ?? 0}`}
					detail={`${t("kpiTrialSchoolsDetail", { count: totals.trial_schools ?? 0 })}${Number(totals.pending_schools ?? 0) > 0 ? ` · ${totals.pending_schools} ${translateStatus("pending")}` : ""}`}
					detailTone={Number(totals.pending_schools ?? 0) > 0 ? "warning" : "primary"}
					icon={Building2}
				/>
				<KpiCard
					label={t("kpiTotalStudentsAcrossSchools")}
					value={totals.total_students ?? 0}
					detail={t("kpiTeachersGroupsDetail", {
						teachers: totals.total_teachers ?? 0,
						groups: totals.total_groups ?? 0,
						dawarats: totals.total_dawarats ?? 0,
					})}
					icon={GraduationCap}
				/>
				<KpiCard
					label={t("kpiPlatformMoneyIn")}
					value={formatCurrency(totals.platform_money_in ?? 0, "DZD")}
					detail={t("kpiPlatformMoneyInDetail")}
					detailTone="success"
					icon={TrendingUp}
				/>
				<KpiCard
					label={t("kpiPlatformMoneyOut")}
					value={formatCurrency(totals.platform_money_out ?? 0, "DZD")}
					detail={t("kpiExpensesPayoutsDetail", {
						expenses: formatCurrency(totals.platform_expenses ?? 0, "DZD"),
						payouts: formatCurrency(totals.platform_payouts ?? 0, "DZD"),
					})}
					detailTone="warning"
					icon={TrendingDown}
				/>
				<KpiCard
					label={t("kpiPlatformNet")}
					value={formatCurrency(totals.platform_net ?? 0, "DZD")}
					detailTone={Number(totals.platform_net || 0) >= 0 ? "success" : "danger"}
					icon={Wallet}
				/>
				<KpiCard
					label={t("kpiNiroSubscriptionRevenue")}
					value={formatCurrency(totals.platform_saas_revenue ?? 0, "DZD")}
					detail={t("kpiSaasTransactionsCount", { count: saasTransactions.length })}
					detailTone="primary"
					icon={Landmark}
				/>
			</div>

			<DataTable
				title={t("allSchoolsComparisonTitle")}
				subtitle={t("allSchoolsComparisonSubtitle")}
				dataLabel="global-schools-comparison-table"
				search={search}
				onSearchChange={setSearch}
				searchPlaceholder={t("saasSearchSchoolsPlaceholder")}
				searchId="global-schools-search"
				loading={isLoading && allSchools.length === 0}
				error={error}
				onRetry={loadOverview}
				columns={schoolColumns}
				data={filteredSchools}
				rowKey={(s, idx) => s.id ?? idx}
				emptyTitle={t("saasNoMatchingSchools")}
				emptyDescription={t("saasNoMatchingSchoolsDesc")}
			/>

			<DataTable
				title={t("niroSaasLedgerTitle")}
				subtitle={t("niroSaasLedgerSubtitle")}
				dataLabel="global-saas-subscriptions-table"
				loading={isLoading && saasTransactions.length === 0}
				columns={saasTxColumns}
				data={saasTransactions}
				rowKey={(tx, idx) => tx.id ?? idx}
				emptyTitle={t("noSaasSubscriptionsYet")}
				emptyDescription={t("noSaasSubscriptionsDesc")}
			/>

			<Dialog
				open={subModalOpen}
				onClose={closeSubscriptionModal}
				size="md"
				dataLabel="record-subscription-dialog"
				title={t("recordSubscriptionPayment")}
				subtitle={t("recordSubscriptionPaymentSubtitle")}
				closeLabel={t("close")}
			>
				<form onSubmit={handleSubmitSubscription} noValidate className="space-y-4">
					<FormErrorBanner message={subError} />

					<div>
						<label
							htmlFor="sub-school-id"
							className="block text-xs font-medium text-foreground"
						>
							{t("colSchool")}
						</label>
						<select
							id="sub-school-id"
							data-label="subscription-school-select"
							value={subSchoolId}
							onChange={(e) => {
								const sid = e.target.value;
								setSubSchoolId(sid);
								const found = allSchools.find((s) => String(s.id) === String(sid));
								if (found?.plan) setSubPlan(found.plan);
								setSubFieldErrors((prev) => ({ ...prev, school_id: undefined }));
							}}
							className={inputCls}
						>
							<option value="">{t("selectSchool")}</option>
							{allSchools.map((s) => (
								<option key={s.id} value={s.id}>
									{s.name} (/{s.slug})
								</option>
							))}
						</select>
						<FieldError error={subFieldErrors.school_id} />
					</div>

					<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
						<div>
							<label
								htmlFor="sub-amount"
								className="block text-xs font-medium text-foreground"
							>
								{t("amount")}
							</label>
							<input
								id="sub-amount"
								type="number"
								min="1"
								step="any"
								data-label="subscription-amount-input"
								value={subAmount}
								onChange={(e) => {
									setSubAmount(e.target.value);
									setSubFieldErrors((prev) => ({ ...prev, amount: undefined }));
								}}
								placeholder="15000"
								className={`font-mono-num ${inputCls}`}
							/>
							<FieldError error={subFieldErrors.amount} />
						</div>

						<div>
							<label
								htmlFor="sub-plan"
								className="block text-xs font-medium text-foreground"
							>
								{t("saasPlan")}
							</label>
							<select
								id="sub-plan"
								data-label="subscription-plan-select"
								value={subPlan}
								onChange={(e) => setSubPlan(e.target.value)}
								className={inputCls}
							>
								<option value="starter">{translatePlan("starter")}</option>
								<option value="pro">{translatePlan("pro")}</option>
								<option value="elearn">{translatePlan("elearn")}</option>
								<option value="enterprise">{translatePlan("enterprise")}</option>
							</select>
						</div>
					</div>

					<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
						<div>
							<label
								htmlFor="sub-cycle"
								className="block text-xs font-medium text-foreground"
							>
								{t("billingCycle", { defaultValue: "Billing Cycle" })}
							</label>
							<select
								id="sub-cycle"
								data-label="subscription-cycle-select"
								value={subCycle}
								onChange={(e) => setSubCycle(e.target.value)}
								className={inputCls}
							>
								<option value="monthly">{t("billingMonthly")}</option>
								<option value="yearly">{t("billingAnnual")}</option>
							</select>
						</div>
						<div>
							<label
								htmlFor="sub-discount"
								className="block text-xs font-medium text-foreground"
							>
								{t("discountPercent", { defaultValue: "Discount %" })}
							</label>
							<input
								id="sub-discount"
								type="number"
								min="0"
								max="90"
								data-label="subscription-discount-input"
								value={subDiscount}
								onChange={(e) => setSubDiscount(e.target.value)}
								className={`font-mono-num ${inputCls}`}
							/>
						</div>
					</div>

					<div>
						<label
							htmlFor="sub-method"
							className="block text-xs font-medium text-foreground"
						>
							{t("paymentMethodLabel")}
						</label>
						<select
							id="sub-method"
							data-label="subscription-method-select"
							value={subMethod}
							onChange={(e) => setSubMethod(e.target.value)}
							className={inputCls}
						>
							<option value="bank_transfer">{t("paymentMethodBankTransfer")}</option>
							<option value="cash">{t("paymentMethodCash")}</option>
							<option value="card">{t("paymentMethodCard")}</option>
							<option value="check">{t("paymentMethodCheck")}</option>
						</select>
					</div>

					<div>
						<label
							htmlFor="sub-notes"
							className="block text-xs font-medium text-foreground"
						>
							{t("colDescription")}
						</label>
						<textarea
							id="sub-notes"
							rows={3}
							data-label="subscription-notes-input"
							value={subNotes}
							onChange={(e) => setSubNotes(e.target.value)}
							placeholder={t("subscriptionNotesPlaceholder")}
							className={inputCls}
						/>
					</div>

					<div className="flex items-center justify-end gap-2 border-t border-md-outline-variant pt-4">
						<ActionButton
							type="button"
							variant="secondary"
							size="md"
							onClick={closeSubscriptionModal}
							disabled={subSaving}
						>
							{t("cancel")}
						</ActionButton>
						<ActionButton
							type="submit"
							variant="primary"
							size="md"
							loading={subSaving}
							loadingText={t("saving")}
							data-label="submit-subscription-btn"
						>
							{t("recordSubscriptionPayment")}
						</ActionButton>
					</div>
				</form>
			</Dialog>
		</div>
	);
}

export function Dashboard() {
	const { t } = useTranslation();
	const user = useAtomValue(userAtom);
	const activeSchoolId = useAtomValue(activeSchoolIdAtom);
	const schools = useAtomValue(schoolsAtom);
	const role = user?.role || localStorage.getItem("role");
	const id = user?.id || localStorage.getItem("user_id");
	const [adminViewMode, setAdminViewMode] = useState("global");

	const activeSchool = useMemo(
		() =>
			(schools || []).find((s) => String(s.id) === String(activeSchoolId)) ||
			(schools || [])[0] ||
			null,
		[schools, activeSchoolId]
	);

	const modeTabs = useMemo(
		() => [
			{
				id: "global",
				label: t("globalNiroPlatform"),
				icon: Globe,
				dataLabel: "dashboard-mode-global",
			},
			{
				id: "school",
				label: activeSchool?.name
					? t("activeSchoolView", { school: activeSchool.name })
					: t("activeSchoolViewFallback"),
				icon: Building2,
				dataLabel: "dashboard-mode-school",
			},
		],
		[t, activeSchool?.name]
	);

	if (role === "admin") {
		return (
			<div className="min-w-0 space-y-6">
				<div className="flex flex-wrap items-center justify-between gap-3">
					<SegmentedTabs
						items={modeTabs}
						activeId={adminViewMode}
						onChange={setAdminViewMode}
					/>
				</div>

				{adminViewMode === "global" ? (
					<SafeBoundary
						variant="section"
						title={t("globalHubUnavailable")}
						fallback={<DetailSkeleton />}
					>
						<SuperAdminGlobalHub
							onManagedSchool={() => setAdminViewMode("school")}
						/>
					</SafeBoundary>
				) : (
					<SafeBoundary
						variant="section"
						title={t("employeeWorkspaceUnavailable")}
						description={t("employeeWorkspaceUnavailableDesc")}
						fallback={<DetailSkeleton />}
						resetKeys={[activeSchoolId]}
					>
						<div className="space-y-6">
							<Cards />
							<EmployeeDashboard />
						</div>
					</SafeBoundary>
				)}
			</div>
		);
	}

	if (role === "student" || role === "parent" || role === "supervisor" || role === "teacher") {
		return (
			<div className="min-w-0 space-y-6">
				<SafeBoundary
					variant="section"
					title={t("scheduleUnavailable")}
					description={t("scheduleUnavailableDesc")}
					fallback={<CalendarSkeleton />}
				>
					<div className="w-full min-w-0 overflow-x-auto">
						<ProgramCalendar />
					</div>
				</SafeBoundary>

				<SafeBoundary
					variant="section"
					title={t("profileUnavailable")}
					description={t("profileUnavailableDesc")}
					fallback={<DetailSkeleton />}
					resetKeys={[id]}
				>
					<User userId={id} />
				</SafeBoundary>
			</div>
		);
	}

	if (role === "employee") {
		const userPermNames = new Set(
			(Array.isArray(user?.permissions) ? user.permissions : []).map((p) =>
				typeof p === "string" ? p : p?.name
			)
		);
		const canViewFinancialCards =
			userPermNames.has("statistics") || userPermNames.has("financials");

		const platformPerms = [
			...(Array.isArray(user?.platform_permissions) ? user.platform_permissions : []),
			...(Array.isArray(user?.permissions)
				? user.permissions
						.filter((p) => typeof p === "string" || !p?.school_id)
						.map((p) => (typeof p === "string" ? p : p?.name))
				: []),
		].filter((p) => String(p).startsWith("saas_"));

		if (platformPerms.length > 0 && !user?.school_id) {
			return (
				<div className="min-w-0 space-y-6">
					<div className="flex flex-wrap items-center justify-between gap-3">
						<SegmentedTabs
							items={modeTabs}
							activeId={adminViewMode}
							onChange={setAdminViewMode}
						/>
					</div>

					{adminViewMode === "global" ? (
						<SafeBoundary
							variant="section"
							title={t("globalHubUnavailable")}
							fallback={<DetailSkeleton />}
						>
							<SuperAdminGlobalHub
								isPlatformEmployee={true}
								platformPermissions={[...new Set(platformPerms)]}
								onManagedSchool={() => setAdminViewMode("school")}
							/>
						</SafeBoundary>
					) : (
						<SafeBoundary
							variant="section"
							title={t("employeeWorkspaceUnavailable")}
							description={t("employeeWorkspaceUnavailableDesc")}
							fallback={<DetailSkeleton />}
							resetKeys={[activeSchoolId]}
						>
							<div className="space-y-6">
								{canViewFinancialCards ? <Cards /> : null}
								<EmployeeDashboard />
							</div>
						</SafeBoundary>
					)}
				</div>
			);
		}

		return (
			<SafeBoundary
				variant="section"
				title={t("employeeWorkspaceUnavailable")}
				description={t("employeeWorkspaceUnavailableDesc")}
				fallback={<DetailSkeleton />}
			>
				<EmployeeDashboard />
			</SafeBoundary>
		);
	}

	if (role === "owner" || role === "sub-admin") {
		return (
			<SafeBoundary
				variant="section"
				title={t("employeeWorkspaceUnavailable")}
				description={t("employeeWorkspaceUnavailableDesc")}
				fallback={<DetailSkeleton />}
				resetKeys={[activeSchoolId]}
			>
				<EmployeeDashboard />
			</SafeBoundary>
		);
	}

	if (role === "client") {
		return (
			<SafeBoundary
				variant="section"
				title={t("profileUnavailable")}
				description={t("profileUnavailableDesc")}
				fallback={<DetailSkeleton />}
				resetKeys={[id]}
			>
				<User userId={id} />
			</SafeBoundary>
		);
	}

	return null;
}
