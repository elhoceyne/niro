import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowRight, ArrowUpRight, Check } from "lucide-react";
import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import { Footer } from "@/Components/Footers/Footer";
import { ActionButton, FormErrorBanner } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { SafeImage, StatusBadge } from "@/Components/UI/Primitives";
import { sendContact } from "@/services/contacts.js";
import { extractApiErrors } from "@/config/axios.js";
import { notifyError, notifySuccess } from "@/utils/feedback.js";
import {
  amphiWorkshop,
  campusHero,
  languageLab,
  libraryBooks,
} from "@/assets/images";

const COMPARISON_ROWS_EN = [
  { metric: "Multi-Tenant Isolation (X-School-Id)", single: "1 School", complex: "1 Complex + 3 Annexes", enterprise: "Unlimited Complexes" },
  { metric: "Departments & Module Sharing Scope", single: "Up to 2 Depts (Per-Dept / Global)", complex: "Up to 6 Depts (Full Rules)", enterprise: "Unlimited (Cross-Campus)" },
  { metric: "Active Students & Cohorts", single: "500 students", complex: "2,500 students", enterprise: "Unlimited" },
  { metric: "Visual Landing Studio & Portals", single: "1 Portal + 3 Revisions", complex: "School + Dept Portals", enterprise: "Multi-Domain White-Label" },
  { metric: "AI Concierge & Cost Guardrails", single: "50k tokens/day + FAQ Filter", complex: "250k tokens/day + 3-Tier Kill", enterprise: "2M+ tokens/day + Custom Cap" },
  { metric: "RBAC Permissions & Reverb Alerts", single: "5 Roles (Preset)", complex: "81 Editable Keys + Reverb", enterprise: "81 Keys + Dedicated Worker" },
];

const COMPARISON_ROWS_AR = [
  { metric: "عزل المجمعات (X-School-Id)", single: "مدرسة واحدة", complex: "مجمع + 3 ملحقات", enterprise: "مجمعات غير محدودة" },
  { metric: "الأقسام ونطاق المشاركة", single: "حتى قسمين (قسمي / مشترك)", complex: "حتى 6 أقسام (تحكم كامل)", enterprise: "غير محدودة عبر الفروع" },
  { metric: "الطلبة النشطون والأفواج", single: "500 طالب", complex: "2,500 طالب", enterprise: "غير محدود" },
  { metric: "مصمم الصفحات والبوابات", single: "بوابة واحدة + 3 مراجعات", complex: "بوابة المجمع + الأقسام", enterprise: "نطاقات متعددة مخصصة" },
  { metric: "المساعد الذكي وحماية التكلفة", single: "50 ألف توكن + مرشح صفري", complex: "250 ألف + إيقاف ثلاثي", enterprise: "2 مليون+ توكن وسقف مخصص" },
  { metric: "صلاحيات RBAC وتنبيهات Reverb", single: "5 أدوار جاهزة", complex: "81 صلاحية + Reverb فوري", enterprise: "81 صلاحية + خادم مخصص" },
];

function SegmentedToggle({ options, value, onChange, ariaLabel, mono = false }) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="inline-flex items-center gap-1 rounded-lg border border-border bg-surface-elevated p-1"
    >
      {options.map((opt) => {
        const active = value === opt.value;
        return (
          <ActionButton
            key={opt.value}
            type="button"
            variant={active ? "outline" : "ghost"}
            size="xs"
            aria-pressed={active}
            onClick={() => onChange(opt.value)}
            className={`${mono ? "font-mono-num" : ""} ${
              active ? "hover:bg-surface" : "hover:bg-surface/70"
            }`}
          >
            <span className={active ? "text-foreground" : "text-muted"}>
              {opt.label}
            </span>
          </ActionButton>
        );
      })}
    </div>
  );
}

export function Index() {
  const { t, i18n } = useTranslation();
  const isAr = i18n.language === "ar";
  const isAuthenticated =
    typeof window !== "undefined" &&
    Boolean(
      window.localStorage.getItem("token") &&
        window.localStorage.getItem("token") !== "null" &&
        window.localStorage.getItem("token") !== "undefined"
    );

  const [billing, setBilling] = useState("annual");
  const [planMode, setPlanMode] = useState("school_tiers");
  const [currency, setCurrency] = useState("DZD");

  // Walkthrough / Deployment request form state
  const [selectedPlanLabel, setSelectedPlanLabel] = useState("");
  const effectiveSelectedPlan = selectedPlanLabel || t("tier2Name");
  const [orgName, setOrgName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [deptCount, setDeptCount] = useState("3-5");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const schoolTiers = useMemo(
    () => [
      {
        id: "single-school",
        name: t("tier1Name"),
        audience: t("tier1Audience"),
        monthlyDzd: 14500,
        annualDzd: 11600,
        monthlyUsd: 79,
        annualUsd: 63,
        limits: {
          schools: t("tier1Schools"),
          departments: t("tier1Depts"),
          students: t("tier1Students"),
          aiTokensDaily: t("tier1Ai"),
          portal: t("tier1Portal"),
        },
        included: isAr
          ? [
              "الأفواج والمستويات ونسب الأساتذة وجدول FullCalendar",
              "كشوف الحضور وتحصيل الأقساط والوصولات القابلة للطباعة",
              "اختيار مشاركة المكتبة والدورات (قسمي أو عالمي)",
              "مصمم الصفحات المرئي مع قوالب جاهزة ومساعد ذكي مضبوط",
            ]
          : [
              "Academic levels, groups, teacher % splits & FullCalendar",
              "Attendance flags, tuition checkouts & printable receipts",
              "Per-department or global Library & Dawarat scope toggle",
              "Visual Landing Studio + FAQ-filtered per-school AI assistant",
            ],
        cta: t("tier1Cta"),
      },
      {
        id: "school-complex",
        name: t("tier2Name"),
        audience: t("tier2Audience"),
        monthlyDzd: 32000,
        annualDzd: 25600,
        monthlyUsd: 189,
        annualUsd: 151,
        featured: true,
        limits: {
          schools: t("tier2Schools"),
          departments: t("tier2Depts"),
          students: t("tier2Students"),
          aiTokensDaily: t("tier2Ai"),
          portal: t("tier2Portal"),
        },
        included: isAr
          ? [
              "جميع أنظمة نيرو الخمسة في منصة واحدة لكل قسم",
              "مكتبة عالمية مشتركة أو مخزون مستقل لكل قسم",
              "دورات مكثفة بمخطط المدرجات وتذاكر QR وباركود",
              "امتحانات إلكترونية تلقائية وكشوف نقاط الطلبة",
              "مصمم صفحات غير محدود المراجعات مع 81 صلاحية RBAC",
            ]
          : [
              "All campus systems unlocked across up to 6 departments",
              "Global shared bookstore/library or isolated branch inventory",
              "Dawarat amphitheater seating grids & QR gate check-in",
              "Online MCQ exams with auto-scoring & student mark sheets",
              "Full Landing Studio + 3-tier AI kill switches + 81 RBAC keys",
            ],
        cta: t("tier2Cta"),
      },
      {
        id: "enterprise-group",
        name: t("tier3Name"),
        audience: t("tier3Audience"),
        monthlyDzd: 68000,
        annualDzd: 54400,
        monthlyUsd: 399,
        annualUsd: 319,
        limits: {
          schools: t("tier3Schools"),
          departments: t("tier3Depts"),
          students: t("tier3Students"),
          aiTokensDaily: t("tier3Ai"),
          portal: t("tier3Portal"),
        },
        included: isAr
          ? [
              "تبديل فوري بين المجمعات المعزولة عبر X-School-Id",
              "تقارير مالية مجمّعة وتوزيع عوائد الأساتذة والموظفين",
              "سياسات مشاركة موحدة ومفاتيح إيقاف ذكاء على كل المستويات",
              "خادم Reverb مخصص مع تسجيل Google SSO وOAuth2",
            ]
          : [
              "Strict X-School-Id switching across unlimited school tenants",
              "Consolidated cross-campus revenue & teacher payout reporting",
              "Enterprise-wide Global / Per-Dept policies & AI kill switches",
              "Dedicated Reverb WebSocket workers + Google SSO & OAuth2 API",
            ],
        cta: t("tier3Cta"),
      },
    ],
    [t, isAr]
  );

  const systemModules = useMemo(
    () => [
      {
        id: "sys-school",
        name: t("sys1Name"),
        idealFor: t("sys1Ideal"),
        capacity: t("sys1Cap"),
        monthlyDzd: 12000,
        annualDzd: 9600,
        monthlyUsd: 65,
        annualUsd: 52,
        to: "/school",
        highlights: isAr
          ? [
              "مستويات دراسية (BEM / BAC) ومجموعات وأفواج فردية",
              "توزيع تلقائي لحصص الأساتذة (%) مع كل عملية دفع",
              "تتبع الحضور، التنبيهات المالية، والامتحانات الإلكترونية",
            ]
          : [
              "Level & subject catalog with normal, special, and 1-on-1 groups",
              "Automated teacher split % payouts calculated on every checkout",
              "Daily attendance flags, debt alerts, MCQ exams & transcripts",
            ],
      },
      {
        id: "sys-languages",
        name: t("sys2Name"),
        idealFor: t("sys2Ideal"),
        capacity: t("sys2Cap"),
        monthlyDzd: 11000,
        annualDzd: 8800,
        monthlyUsd: 59,
        annualUsd: 47,
        to: "/academy",
        highlights: isAr
          ? [
              "مسارات لغوية متدرجة CEFR ودبلومات تكوين مهني",
              "رسوم التسجيل، تتبع الأقساط، وتخفيضات الإخوة",
              "بوابة عامة مخصصة لكل قسم مع جدول الأفواج المتاحة",
            ]
          : [
              "Small-cohort CEFR / diploma tracks with placement diagnostics",
              "Automated fee inscriptions, installment ledger & sibling discounts",
              "Branded department portal with live open-cohort schedule table",
            ],
      },
      {
        id: "sys-dawarat",
        name: t("sys3Name"),
        idealFor: t("sys3Ideal"),
        capacity: t("sys3Cap"),
        monthlyDzd: 8500,
        annualDzd: 6800,
        monthlyUsd: 45,
        annualUsd: 36,
        to: "/dawarat",
        highlights: isAr
          ? [
              "خريطة مدرجات مرقمة بالصفوف والأعمدة والفئات السعرية",
              "إصدار تذاكر مدفوعة أو قائمة انتظار مع تخفيضات مرنة",
              "طباعة بطاقات QR/باركود ومسح مباشر عند بوابة القاعة",
            ]
          : [
              "Configurable row-by-column amphitheater grids & tiered sections",
              "Paid seat booking versus waiting list holds with custom discounts",
              "Printable QR & barcode tickets with live gate check-in desk",
            ],
      },
      {
        id: "sys-library",
        name: t("sys4Name"),
        idealFor: t("sys4Ideal"),
        capacity: t("sys4Cap"),
        monthlyDzd: 7500,
        annualDzd: 6000,
        monthlyUsd: 39,
        annualUsd: 31,
        to: "/library",
        highlights: isAr
          ? [
              "مخزون الكتب والحقائب مع تتبع سعر الشراء وهامش الربح",
              "كتالوج عام للطلبة مع سلة مشتريات وطلبات أونلاين",
              "وصولات بيع رسمية مرتبطة مباشرة بسجل المحاسبة",
            ]
          : [
              "Textbook, workbook & kit inventory with purchase cost vs. margin",
              "Public catalog browsing & POS shopping cart fulfillment",
              "Official itemized bookstore receipts synced to campus accounting",
            ],
      },
      {
        id: "sys-ai-cms",
        name: t("sys5Name"),
        idealFor: t("sys5Ideal"),
        capacity: t("sys5Cap"),
        monthlyDzd: 9000,
        annualDzd: 7200,
        monthlyUsd: 49,
        annualUsd: 39,
        to: isAuthenticated ? "/saas/pages" : "/about",
        highlights: isAr
          ? [
              "مصمم صفحات مرئي بنظام الأقسام والأعمدة مع سجل التعديلات",
              "مكونات حية متصلة بالأقسام والأفواج والدورات والمكتبة",
              "مرشح صفري ومفاتيح إيقاف لحماية استهلاك Gemini AI",
            ]
          : [
              "Elementor-style Section -> Column -> Widget editor & revisions",
              "Live widgets bound to departments, cohorts, dawarat & library",
              "Zero-token pre-filter & 3-tier cost-protection kill switches",
            ],
      },
    ],
    [t, isAr, isAuthenticated]
  );

  const branches = useMemo(
    () => [
      {
        key: "school",
        title: t("branchSchoolTitle"),
        lead: t("branchSchoolLead"),
        desc: t("branchSchoolDesc"),
        to: "/school",
        image: campusHero,
      },
      {
        key: "academy",
        title: t("branchAcademyTitle"),
        lead: t("branchAcademyLead"),
        desc: t("branchAcademyDesc"),
        to: "/academy",
        image: languageLab,
      },
      {
        key: "profession",
        title: t("branchProfessionTitle"),
        lead: t("branchProfessionLead"),
        desc: t("branchProfessionDesc"),
        to: "/profession",
        image: amphiWorkshop,
      },
      {
        key: "library",
        title: t("branchLibraryTitle"),
        lead: t("branchLibraryLead"),
        desc: t("branchLibraryDesc"),
        to: "/library",
        image: libraryBooks,
      },
      {
        key: "dawarat",
        title: t("branchDawaratTitle"),
        lead: t("branchDawaratLead"),
        desc: t("branchDawaratDesc"),
        to: "/dawarat",
        image: amphiWorkshop,
        wide: true,
      },
    ],
    [t]
  );

  const comparisonRows = isAr ? COMPARISON_ROWS_AR : COMPARISON_ROWS_EN;

  const heroStats = useMemo(
    () => [
      { value: t("statSystemsVal"), desc: t("statSystemsDesc") },
      { value: t("statRbacVal"), desc: t("statRbacDesc") },
      { value: t("statAiVal"), desc: t("statAiDesc") },
      { value: t("statRtlVal"), desc: t("statRtlDesc") },
    ],
    [t]
  );

  const comparisonColumns = useMemo(
    () => [
      {
        key: "metric",
        header: t("matrixColCap"),
        accessor: "metric",
        cellClassName: "font-medium",
      },
      {
        key: "single",
        header: t("matrixColSingle"),
        accessor: "single",
        mono: true,
        cellClassName: "text-muted",
      },
      {
        key: "complex",
        header: t("matrixColComplex"),
        headerClassName: "text-primary",
        accessor: "complex",
        mono: true,
        cellClassName: "font-semibold",
      },
      {
        key: "enterprise",
        header: t("matrixColEnterprise"),
        accessor: "enterprise",
        mono: true,
        cellClassName: "text-muted",
      },
    ],
    [t]
  );

  const planModeOptions = useMemo(
    () => [
      { value: "school_tiers", label: t("plansModeSchool") },
      { value: "by_system", label: t("plansModeSystem") },
    ],
    [t]
  );

  const billingOptions = useMemo(
    () => [
      { value: "monthly", label: t("billingMonthly") },
      { value: "annual", label: t("billingAnnual") },
    ],
    [t]
  );

  const currencyOptions = useMemo(
    () => [
      { value: "DZD", label: "DZD" },
      { value: "USD", label: "USD" },
    ],
    []
  );

  const formatPrice = (dzd, usd) =>
    currency === "DZD" ? `${dzd.toLocaleString("en-US")} DZD` : `$${usd}`;

  const pickPlan = (name) => {
    const cycleLabel = billing === "annual" ? t("billingAnnual") : t("billingMonthly");
    setSelectedPlanLabel(`${name} (${cycleLabel})`);
    setSubmitted(false);
    document.getElementById("niro-contact")?.scrollIntoView({ behavior: "smooth" });
  };

  const handleLeadSubmit = async (e) => {
    e.preventDefault();
    if (!orgName.trim()) {
      setFormError(
        isAr
          ? "يرجى إدخال اسم المدرسة أو المؤسسة التعليمية."
          : "Please enter your school or institution name."
      );
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFormError(
        isAr
          ? "يرجى إدخال بريد إلكتروني صالح."
          : "Please enter a valid institutional email address."
      );
      return;
    }
    if (phone.trim().length < 7) {
      setFormError(
        isAr
          ? "يرجى إدخال رقم هاتف صالح."
          : "Please enter a valid contact phone number."
      );
      return;
    }

    setFormError("");
    setSubmitting(true);
    try {
      await sendContact(
        {
          name: orgName.trim(),
          email: email.trim(),
          phone_number: phone.trim(),
          message: `Campus Provisioning Walkthrough | Plan: ${effectiveSelectedPlan} | Departments: ${deptCount}`,
        },
        { silent: true }
      );
      setSubmitted(true);
      notifySuccess(t("walkthroughSuccessTitle") + " " + orgName.trim());
    } catch (err) {
      const { message } = extractApiErrors(err);
      setFormError(message || "Unable to submit request right now.");
      notifyError(message || "Unable to submit request right now.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen w-full flex-col bg-canvas text-foreground">
      <IndexNavbar />

      <main id="niro-top" className="flex-1">
        {/* SECTION 1: PROPOSITION HERO + 4-COLUMN QUANTITATIVE ARCHITECTURE STRIP */}
        <section className="border-b border-border bg-surface">
          <div className="mx-auto max-w-6xl space-y-12 px-4 pt-12 pb-14 sm:px-6">
            <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12">
              <div className="flex flex-col justify-between gap-8 py-2 lg:col-span-6">
                <div className="space-y-5">
                  <h1 className="font-display text-[clamp(2.1rem,3.8vw,3.35rem)] font-bold leading-[1.1] tracking-tight text-foreground">
                    {t("heroHeadline")}
                  </h1>
                  <p className="max-w-xl text-sm leading-relaxed text-muted sm:text-base">
                    {t("heroBody")}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    to={isAuthenticated ? "/dashboard" : "/register"}
                    className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-primary bg-primary px-5 text-sm font-medium leading-none text-on-primary whitespace-nowrap transition-colors hover:border-primary-hover hover:bg-primary-hover"
                  >
                    <span>
                      {isAuthenticated ? t("heroDashboardCta") : t("heroPrimaryCta")}
                    </span>
                    <ArrowRight className="h-4 w-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
                  </Link>
                  <a
                    href="#niro-plans"
                    className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-border bg-surface-elevated px-4 text-sm font-medium leading-none text-foreground whitespace-nowrap transition-colors hover:border-border-strong hover:bg-accent"
                  >
                    {t("heroSecondaryCta")}
                  </a>
                </div>
              </div>

              <div className="lg:col-span-6">
                <SafeImage
                  src={campusHero}
                  alt={t("heroImageAlt")}
                  loading="eager"
                  fetchPriority="high"
                  className="h-full min-h-[300px] w-full rounded-lg border border-border object-cover lg:min-h-[400px]"
                />
              </div>
            </div>

            {/* 4-Column Quantitative Architecture Strip */}
            <div className="grid grid-cols-2 gap-6 border-t border-border pt-8 lg:grid-cols-4">
              {heroStats.map((stat) => (
                <div key={stat.desc}>
                  <div className="font-mono-num text-2xl font-bold text-foreground">
                    {stat.value}
                  </div>
                  <div className="mt-1 text-xs text-muted">{stat.desc}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 2: ASYMMETRIC CAPABILITIES BENTO */}
        <section id="niro-capabilities" className="scroll-mt-20 border-b border-border py-16">
          <div className="mx-auto max-w-6xl space-y-10 px-4 sm:px-6">
            <div className="max-w-2xl space-y-2">
              <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                {t("capTitle")}
              </h2>
              <p className="text-sm leading-relaxed text-muted">{t("capSubtitle")}</p>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Card 01 (col-span-7) */}
              <div className="flex flex-col justify-between gap-6 rounded-lg border border-border bg-surface p-6 lg:col-span-7">
                <div className="space-y-2.5">
                  <h3 className="font-display text-lg font-semibold text-foreground">
                    {t("cap1Title")}
                  </h3>
                  <p className="text-sm leading-relaxed text-muted">{t("cap1Body")}</p>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-xs">
                  <span className="text-muted">{t("cap1Foot")}</span>
                  <Link
                    to={isAuthenticated ? "/saas/pages" : "/program"}
                    className="inline-flex items-center gap-1 font-medium text-primary whitespace-nowrap hover:underline"
                  >
                    <span>{t("cap1Cta")}</span>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 rtl:-scale-x-100" aria-hidden="true" />
                  </Link>
                </div>
              </div>

              {/* Card 02 (col-span-5) */}
              <div className="flex flex-col justify-between gap-6 rounded-lg border border-border bg-surface p-6 lg:col-span-5">
                <div className="space-y-2.5">
                  <h3 className="font-display text-lg font-semibold text-foreground">
                    {t("cap2Title")}
                  </h3>
                  <p className="text-sm leading-relaxed text-muted">{t("cap2Body")}</p>
                </div>
                <div className="flex items-center justify-between border-t border-border pt-4 text-xs">
                  <span className="font-mono-num font-medium text-emerald-700 dark:text-emerald-400">
                    {t("cap2Foot")}
                  </span>
                  <Link
                    to={isAuthenticated ? "/saas/ai-agent" : "/about"}
                    className="inline-flex items-center gap-1 font-medium text-primary whitespace-nowrap hover:underline"
                  >
                    <span>{t("cap2Cta")}</span>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 rtl:-scale-x-100" aria-hidden="true" />
                  </Link>
                </div>
              </div>

              {/* Card 03 (col-span-5) with Photo */}
              <div className="flex flex-col justify-between overflow-hidden rounded-lg border border-border bg-surface lg:col-span-5">
                <div className="h-44 overflow-hidden border-b border-border bg-canvas">
                  <SafeImage
                    src={amphiWorkshop}
                    alt={t("cap3Title")}
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="space-y-4 p-6">
                  <div className="space-y-1.5">
                    <h3 className="font-display text-lg font-semibold text-foreground">
                      {t("cap3Title")}
                    </h3>
                    <p className="text-sm text-muted">{t("cap3Body")}</p>
                  </div>
                  <Link
                    to="/dawarat"
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                  >
                    <span>{t("cap3Cta")}</span>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 rtl:-scale-x-100" aria-hidden="true" />
                  </Link>
                </div>
              </div>

              {/* Card 04 (col-span-7) */}
              <div className="grid grid-cols-1 items-stretch gap-6 rounded-lg border border-border bg-surface p-6 md:grid-cols-12 lg:col-span-7">
                <div className="flex flex-col justify-between gap-4 md:col-span-7">
                  <div className="space-y-2">
                    <h3 className="font-display text-lg font-semibold text-foreground">
                      {t("cap4Title")}
                    </h3>
                    <p className="text-sm leading-relaxed text-muted">{t("cap4Body")}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-4 border-t border-border pt-3 text-xs">
                    <Link to="/program" className="font-medium text-primary hover:underline">
                      {t("cap4LinkSchedule")}
                    </Link>
                    <Link to="/library" className="font-medium text-primary hover:underline">
                      {t("cap4LinkLibrary")}
                    </Link>
                    <Link to="/our-teachers" className="font-medium text-primary hover:underline">
                      {t("cap4LinkFaculty")}
                    </Link>
                  </div>
                </div>
                <div className="md:col-span-5">
                  <SafeImage
                    src={libraryBooks}
                    alt={t("branchLibraryTitle")}
                    className="h-full min-h-[190px] w-full rounded-md border border-border object-cover"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 3: PLANS FOR SCHOOL COMPLEXES & MODULAR ADD-ONS */}
        <section id="niro-plans" className="scroll-mt-20 border-b border-border bg-surface py-20">
          <div className="mx-auto max-w-6xl space-y-12 px-4 sm:px-6">
            <div className="space-y-6">
              <div className="max-w-2xl space-y-2.5">
                <h2 className="font-display text-3xl font-semibold tracking-tight text-foreground sm:text-4xl">
                  {t("plansTitle")}
                </h2>
                <p className="text-sm leading-relaxed text-muted sm:text-base">
                  {t("plansSubtitle")}
                </p>
              </div>

              <div className="flex flex-col justify-between gap-4 border-b border-border pb-4 sm:flex-row sm:items-center">
                {/* Clean Editorial Mode Tabs */}
                <div role="tablist" aria-label={t("plansTitle")} className="flex items-center gap-6">
                  {planModeOptions.map((opt) => {
                    const active = planMode === opt.value;
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setPlanMode(opt.value)}
                        className={`relative -mb-[17px] cursor-pointer border-b-2 pb-4 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                          active
                            ? "border-primary text-foreground"
                            : "border-transparent text-muted hover:text-foreground"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>

                {/* Billing + Currency Controls */}
                <div className="flex flex-wrap items-center gap-4">
                  <SegmentedToggle
                    options={billingOptions}
                    value={billing}
                    onChange={setBilling}
                    ariaLabel={t("billingAnnual")}
                  />
                  <SegmentedToggle
                    options={currencyOptions}
                    value={currency}
                    onChange={setCurrency}
                    ariaLabel="Currency"
                    mono
                  />
                </div>
              </div>
            </div>

            {planMode === "school_tiers" ? (
              <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-3">
                {schoolTiers.map((tier) => {
                  const dzd = billing === "annual" ? tier.annualDzd : tier.monthlyDzd;
                  const usd = billing === "annual" ? tier.annualUsd : tier.monthlyUsd;
                  return (
                    <div
                      key={tier.id}
                      className={`flex flex-col justify-between gap-8 rounded-lg border p-7 sm:p-8 ${
                        tier.featured
                          ? "border-primary bg-canvas"
                          : "border-border bg-canvas/40"
                      }`}
                    >
                      <div className="space-y-6">
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-medium text-muted">
                              {tier.limits.schools}
                            </span>
                            {tier.featured ? (
                              <StatusBadge tone="primary">{t("mostPopular")}</StatusBadge>
                            ) : null}
                          </div>
                          <h3 className="font-display text-2xl font-semibold tracking-tight text-foreground">
                            {tier.name}
                          </h3>
                          <p className="text-sm leading-relaxed text-muted">
                            {tier.audience}
                          </p>
                        </div>

                        <div className="flex items-baseline gap-2">
                          <span className="font-mono-num text-4xl font-semibold tracking-tight text-foreground">
                            {formatPrice(dzd, usd)}
                          </span>
                          <span className="text-sm text-muted">{t("perMonth")}</span>
                        </div>

                        <dl className="divide-y divide-border border-y border-border text-sm">
                          <div className="flex items-center justify-between gap-3 py-2.5">
                            <dt className="text-muted">{t("departmentsLabel")}</dt>
                            <dd className="font-mono-num text-end font-medium text-foreground whitespace-nowrap">
                              {tier.limits.departments}
                            </dd>
                          </div>
                          <div className="flex items-center justify-between gap-3 py-2.5">
                            <dt className="text-muted">{t("studentsLabel")}</dt>
                            <dd className="font-mono-num text-end font-medium text-foreground whitespace-nowrap">
                              {tier.limits.students}
                            </dd>
                          </div>
                          <div className="flex items-center justify-between gap-3 py-2.5">
                            <dt className="text-muted">{t("aiQuotaLabel")}</dt>
                            <dd className="font-mono-num text-end font-medium text-foreground whitespace-nowrap">
                              {tier.limits.aiTokensDaily}
                            </dd>
                          </div>
                        </dl>

                        <ul className="space-y-3 text-sm text-foreground">
                          {tier.included.map((item, idx) => (
                            <li key={idx} className="flex items-start gap-2.5">
                              <Check className="mt-1 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                              <span className="leading-snug">{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <ActionButton
                        type="button"
                        variant={tier.featured ? "primary" : "secondary"}
                        size="lg"
                        onClick={() => pickPlan(tier.name)}
                        className="w-full"
                      >
                        {tier.cta}
                      </ActionButton>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-8">
                <div className="flex flex-col justify-between gap-3 border-b border-border pb-4 text-sm text-muted sm:flex-row sm:items-center">
                  <span>{t("bundleNotice")}</span>
                  <span className="font-medium text-primary whitespace-nowrap">
                    {t("bundleHighlight")}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                  {systemModules.map((sys) => {
                    const dzd = billing === "annual" ? sys.annualDzd : sys.monthlyDzd;
                    const usd = billing === "annual" ? sys.annualUsd : sys.monthlyUsd;
                    return (
                      <div
                        key={sys.id}
                        className="flex flex-col justify-between gap-6 rounded-lg border border-border bg-canvas/40 p-7"
                      >
                        <div className="space-y-5">
                          <div className="flex items-start justify-between gap-4">
                            <div className="space-y-1.5">
                              <h3 className="font-display text-xl font-semibold text-foreground">
                                {sys.name}
                              </h3>
                              <p className="text-sm leading-relaxed text-muted">{sys.idealFor}</p>
                              <div className="text-xs font-medium text-primary">{sys.capacity}</div>
                            </div>
                            <div className="shrink-0 text-end">
                              <div className="font-mono-num text-2xl font-semibold text-foreground">
                                {formatPrice(dzd, usd)}
                              </div>
                              <div className="text-xs text-muted">{t("perMonth")}</div>
                            </div>
                          </div>

                          <ul className="space-y-2.5 border-t border-border pt-4 text-sm text-foreground">
                            {sys.highlights.map((h, i) => (
                              <li key={i} className="flex items-start gap-2.5">
                                <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                                <span>{h}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="flex items-center justify-between gap-3 border-t border-border pt-4">
                          <Link
                            to={sys.to}
                            className="inline-flex items-center gap-1.5 text-sm font-medium text-muted whitespace-nowrap hover:text-primary"
                          >
                            <span>{t("previewLiveModule")}</span>
                            <ArrowUpRight className="h-4 w-4 shrink-0 rtl:-scale-x-100" aria-hidden="true" />
                          </Link>
                          <ActionButton
                            type="button"
                            variant="primary"
                            size="md"
                            onClick={() => pickPlan(sys.name)}
                          >
                            {t("selectThisSystem")}
                          </ActionButton>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Concrete Specification Matrix */}
            <div id="niro-matrix" className="border-t border-border pt-10">
              <DataTable
                bare
                title={
                  <h3 className="font-display text-xl font-semibold text-foreground">
                    {t("matrixTitle")}
                  </h3>
                }
                subtitle={t("matrixSubtitle")}
                columns={comparisonColumns}
                data={comparisonRows}
                rowKey={(row) => row.metric}
              />
            </div>
          </div>
        </section>

        {/* SECTION 4: LIVE EXAMPLE MULTI-DEPARTMENT DEPLOYMENT */}
        <section id="niro-proof" className="scroll-mt-20 border-b border-border py-16">
          <div className="mx-auto max-w-6xl space-y-8 px-4 sm:px-6">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div className="max-w-2xl space-y-2">
                <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                  {t("branchesTitle")}
                </h2>
                <p className="text-sm leading-relaxed text-muted">{t("branchesSubtitle")}</p>
              </div>
              <Link
                to="/program"
                className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-border bg-surface-elevated px-4 text-xs font-medium leading-none text-foreground transition-colors hover:border-border-strong hover:bg-accent"
              >
                <span>{t("branchesCta")}</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
              </Link>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {branches.map((branch) => (
                <Link
                  key={branch.key}
                  to={branch.to}
                  className={`group overflow-hidden rounded-lg border border-border bg-surface transition-colors hover:border-primary/50 ${
                    branch.wide ? "md:col-span-2 lg:col-span-2" : ""
                  }`}
                >
                  <div className="overflow-hidden border-b border-border bg-canvas">
                    <SafeImage
                      src={branch.image}
                      alt={branch.title}
                      className={`w-full object-cover transition-transform duration-300 group-hover:scale-[1.02] ${
                        branch.wide ? "h-48 sm:h-52" : "h-44"
                      }`}
                    />
                  </div>
                  <div className="flex items-start justify-between gap-4 p-5">
                    <div className="space-y-1">
                      <h3 className="font-display text-base font-semibold text-foreground">
                        {branch.title}
                      </h3>
                      <div className="text-xs font-medium text-primary">{branch.lead}</div>
                      <p className="text-xs leading-relaxed text-muted">{branch.desc}</p>
                    </div>
                    <span className="mt-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-elevated leading-none text-foreground transition-colors group-hover:border-primary group-hover:bg-primary group-hover:text-on-primary">
                      <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 5: CAMPUS PROVISIONING & WALKTHROUGH FORM */}
        <section id="niro-contact" className="scroll-mt-20 bg-surface py-16">
          <div className="mx-auto grid max-w-6xl grid-cols-1 items-start gap-10 px-4 sm:px-6 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-5">
              <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                {t("walkthroughTitle")}
              </h2>
              <p className="text-sm leading-relaxed text-muted">{t("walkthroughBody")}</p>
              <div className="space-y-2 border-t border-border pt-4 text-xs text-muted">
                <div>{t("walkthroughStack")}</div>
                <div>{t("walkthroughHosting")}</div>
                <div className="font-mono-num">
                  {import.meta.env.VITE_EMAIL || "onboarding@niro.kodotiq.com"}
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              <form
                onSubmit={handleLeadSubmit}
                noValidate
                className="space-y-4 rounded-lg border border-border bg-surface-elevated/45 p-6 text-xs sm:p-8"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                  <span className="text-sm font-semibold text-foreground">
                    {t("walkthroughFormTitle")}
                  </span>
                  <span className="font-mono-num font-medium text-primary">
                    {t("walkthroughSelected")}: {effectiveSelectedPlan}
                  </span>
                </div>

                {submitted ? (
                  <div className="space-y-4 py-4">
                    <div className="flex items-start gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4 text-emerald-800 dark:text-emerald-200">
                      <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <div className="space-y-1">
                        <div className="font-semibold">
                          {t("walkthroughSuccessTitle")} {orgName}
                        </div>
                        <p className="opacity-85">{t("walkthroughSuccessBody")}</p>
                      </div>
                    </div>
                    <ActionButton
                      type="button"
                      variant="secondary"
                      size="md"
                      onClick={() => {
                        setSubmitted(false);
                        setOrgName("");
                        setEmail("");
                        setPhone("");
                      }}
                    >
                      {t("walkthroughSubmitAnother")}
                    </ActionButton>
                  </div>
                ) : (
                  <>
                    <FormErrorBanner message={formError} className="text-xs" />

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <label className="space-y-1.5">
                        <span className="block text-xs font-medium text-foreground">
                          {t("walkthroughOrgLabel")}
                        </span>
                        <input
                          required
                          value={orgName}
                          onChange={(e) => setOrgName(e.target.value)}
                          placeholder={t("walkthroughOrgPlaceholder")}
                          className="h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm text-foreground placeholder:text-placeholder transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                        />
                      </label>
                      <label className="space-y-1.5">
                        <span className="block text-xs font-medium text-foreground">
                          {t("walkthroughEmailLabel")}
                        </span>
                        <input
                          required
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder={t("walkthroughEmailPlaceholder")}
                          className="h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm text-foreground placeholder:text-placeholder transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                        />
                      </label>
                      <label className="space-y-1.5">
                        <span className="block text-xs font-medium text-foreground">
                          {t("walkthroughPhoneLabel")}
                        </span>
                        <input
                          required
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+213 550 00 00 00"
                          className="font-mono-num h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm text-foreground placeholder:text-placeholder transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                        />
                      </label>
                      <label className="space-y-1.5">
                        <span className="block text-xs font-medium text-foreground">
                          {t("walkthroughDeptLabel")}
                        </span>
                        <select
                          value={deptCount}
                          onChange={(e) => setDeptCount(e.target.value)}
                          className="h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm text-foreground transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                        >
                          <option value="1-2">1–2</option>
                          <option value="3-5">3–5</option>
                          <option value="6+">6+</option>
                        </select>
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                      <span className="text-xs text-muted">
                        {t("walkthroughFootnote")}
                      </span>
                      <ActionButton
                        type="submit"
                        variant="primary"
                        size="lg"
                        loading={submitting}
                        loadingText={t("walkthroughSending")}
                      >
                        {t("walkthroughSubmit")}
                      </ActionButton>
                    </div>
                  </>
                )}
              </form>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
