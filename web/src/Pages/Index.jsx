import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowRight, ArrowUpRight, Check } from "lucide-react";
import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import { Footer } from "@/Components/Footers/Footer";
import { NIRO_SLOGAN } from "@/Components/Brand/NiroBrand";
import { SafeImage } from "@/Components/UI/Primitives";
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
  { metric: "Isolated School Tenants (X-School-Id)", single: "1 School", complex: "1 Complex + 3 Annexes", enterprise: "Unlimited Complexes" },
  { metric: "Active Academic Departments", single: "Up to 2", complex: "Up to 6", enterprise: "Unlimited" },
  { metric: "Enrolled Student Capacity", single: "500 students", complex: "2,500 students", enterprise: "Unlimited" },
  { metric: "Visual Landing Builder Studio", single: "1 Portal + 3 Revisions", complex: "School + Dept Portals", enterprise: "Multi-Domain White-Label" },
  { metric: "AI Concierge Daily Token Quota", single: "50,000 / day", complex: "250,000 / day", enterprise: "2,000,000+ / day" },
  { metric: "3-Tier Cost Kill Switches & Pre-Filter", single: "School + FAQ Filter", complex: "All 3 Tiers + Trace Lab", enterprise: "Global + Custom Quotas" },
  { metric: "Amphitheater Dawarat & QR Seating Map", single: "Add-on available", complex: "Included (Unlimited)", enterprise: "Included (Multi-Venue)" },
  { metric: "Institutional Library & Bookstore POS", single: "Add-on available", complex: "Included (Full POS)", enterprise: "Included (Multi-Branch)" },
  { metric: "RBAC Granular Permissions", single: "5 Roles (Preset)", complex: "All 81 Keys Editable", enterprise: "81 Keys + Audit Export" },
  { metric: "Real-Time Reverb WebSockets & RTL", single: "Included", complex: "Included", enterprise: "Dedicated Reverb Worker" },
];

const COMPARISON_ROWS_AR = [
  { metric: "مجمعات معزولة (X-School-Id)", single: "مدرسة واحدة", complex: "مجمع + 3 ملحقات", enterprise: "مجمعات غير محدودة" },
  { metric: "الأقسام الأكاديمية النشطة", single: "حتى قسمين", complex: "حتى 6 أقسام", enterprise: "غير محدودة" },
  { metric: "سعة الطلبة المسجلين", single: "500 طالب", complex: "2,500 طالب", enterprise: "غير محدودة" },
  { metric: "مصمم صفحات الهبوط المرئي", single: "بوابة واحدة + 3 مراجعات", complex: "بوابة المجمع + الأقسام", enterprise: "نطاقات متعددة مخصصة" },
  { metric: "الحصة اليومية للمساعد الذكي", single: "50,000 / يوم", complex: "250,000 / يوم", enterprise: "2,000,000+ / يوم" },
  { metric: "مفاتيح الإيقاف والمرشح الصفري", single: "المجمع + الأسئلة الشائعة", complex: "المستويات الثلاثة + التتبع", enterprise: "إيقاف شامل + حصص مخصصة" },
  { metric: "تذاكر الدورات والمدرجات QR", single: "إضافة اختيارية", complex: "متضمن (غير محدود)", enterprise: "متضمن (متعدد القاعات)" },
  { metric: "المكتبة الأكاديمية ونقطة البيع", single: "إضافة اختيارية", complex: "متضمن (نظام كامل)", enterprise: "متضمن (متعدد الفروع)" },
  { metric: "صلاحيات RBAC الدقيقة", single: "5 أدوار جاهزة", complex: "81 صلاحية قابلة للتعديل", enterprise: "81 صلاحية + تصدير التدقيق" },
  { metric: "إشعارات Reverb الفورية ودعم RTL", single: "متضمن", complex: "متضمن", enterprise: "خادم Reverb مخصص" },
];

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
              "المستويات، الأفواج، نسب الأساتذة والجدول الأسبوعي FullCalendar",
              "كشوف الحضور والغياب مع تتبع حالة الدفع",
              "تسوية الأقساط، رسوم التسجيل والوصولات القابلة للطباعة",
              "مصمم الصفحات المرئي (صفحة منشورة + قوالب جاهزة)",
              "مساعد ذكي للمدرسة مع مرشح صفري للتحيات والأسئلة الشائعة",
              "واجهة عربية RTL وإنجليزية LTR مع لوحات حسب الدور",
            ]
          : [
              "Academic levels, groups, teacher % splits & weekly FullCalendar",
              "Session attendance sheets with paid/unpaid tracking",
              "Tuition checkouts, registration fees & printable receipts",
              "Visual Landing Builder (1 published page + starter templates)",
              "Per-school AI Concierge with zero-token FAQ & greeting router",
              "English + Arabic (RTL) interface with role-based dashboards",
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
              "كل مزايا المركز المستقل، مع تفعيل الأنظمة الخمسة بالكامل",
              "مخطط مقاعد المدرجات (الصفوف، الفئات، تذاكر QR/باركود)",
              "المكتبة الأكاديمية ونقطة البيع POS مع هوامش المخزون",
              "امتحانات إلكترونية بتصحيح تلقائي وكشوف نقاط الطلبة",
              "استوديو الصفحات المرئي الكامل مع سجل المراجعات وSEO",
              "مفاتيح إيقاف الذكاء ثلاثية المستويات ومتتبع التوجيه",
              "81 صلاحية RBAC دقيقة وتنبيهات Laravel Reverb الفورية",
            ]
          : [
              "Everything in Single Branch, plus all 5 campus systems unlocked",
              "Amphitheater seating maps (amphis, sections, QR/barcode tickets)",
              "Institutional Library & Bookstore POS, stock margins & orders",
              "Online MCQ Exams with auto-scoring & student term mark sheets",
              "Full Visual Studio with unlimited revisions & SEO metadata",
              "3-Tier AI Kill Switches, budget caps & live trace inspector",
              "81 granular RBAC permissions & Laravel Reverb push alerts",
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
              "مفاتيح إيقاف طارئة على مستوى المنصة والمجمع والزائر",
              "عنقود WebSockets مخصص عبر Reverb وعمال خلفية",
              "تسجيل دخول Google عبر Firebase + رموز OAuth2 Passport",
              "تهيئة إنتاجية نظيفة ودعم مباشر لنشر النطاقات الخاصة",
            ]
          : [
              "Strict X-School-Id multi-tenant switching from one executive console",
              "Consolidated cross-school financial & employee payout analytics",
              "Global + Per-School + Per-Visitor AI emergency kill switches",
              "Dedicated Reverb WebSocket cluster & background queue workers",
              "Firebase Google Sign-In SSO + OAuth2 Passport API token access",
              "Clean production seeder provisioning & custom onboarding SLA",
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
        index: "01.",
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
        index: "02.",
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
        index: "03.",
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
        index: "04.",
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
        index: "05.",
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
                  <div className="text-xs font-medium text-muted">
                    <span className="font-semibold text-primary">
                      {isAr ? NIRO_SLOGAN.ar : NIRO_SLOGAN.en}
                    </span>
                    <span className="mx-2 text-border">·</span>
                    <span>{t("heroEyebrowMeta")}</span>
                  </div>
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
                    className="inline-flex items-center gap-2 rounded-md bg-primary px-5 py-2.5 text-sm font-medium text-on-primary whitespace-nowrap transition-colors hover:bg-primary-hover"
                  >
                    <span>
                      {isAuthenticated ? t("heroDashboardCta") : t("heroPrimaryCta")}
                    </span>
                    <ArrowRight className="h-4 w-4 rtl:rotate-180" />
                  </Link>
                  <a
                    href="#niro-plans"
                    className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-4 py-2.5 text-sm font-medium text-foreground whitespace-nowrap transition-colors hover:bg-surface-elevated"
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
              <div>
                <div className="font-mono-num text-2xl font-bold text-foreground">
                  {t("statSystemsVal")}
                </div>
                <div className="mt-1 text-xs text-muted">{t("statSystemsDesc")}</div>
              </div>
              <div>
                <div className="font-mono-num text-2xl font-bold text-foreground">
                  {t("statRbacVal")}
                </div>
                <div className="mt-1 text-xs text-muted">{t("statRbacDesc")}</div>
              </div>
              <div>
                <div className="font-mono-num text-2xl font-bold text-foreground">
                  {t("statAiVal")}
                </div>
                <div className="mt-1 text-xs text-muted">{t("statAiDesc")}</div>
              </div>
              <div>
                <div className="font-mono-num text-2xl font-bold text-foreground">
                  {t("statRtlVal")}
                </div>
                <div className="mt-1 text-xs text-muted">{t("statRtlDesc")}</div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: ASYMMETRIC CAPABILITIES BENTO */}
        <section id="niro-capabilities" className="border-b border-border py-16">
          <div className="mx-auto max-w-6xl space-y-10 px-4 sm:px-6">
            <div className="max-w-2xl space-y-2">
              <div className="text-xs font-medium text-primary">{t("capEyebrow")}</div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                {t("capTitle")}
              </h2>
              <p className="text-sm leading-relaxed text-muted">{t("capSubtitle")}</p>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Card 01 (col-span-7) */}
              <div className="flex flex-col justify-between gap-6 rounded-lg border border-border bg-surface p-6 lg:col-span-7">
                <div className="space-y-2.5">
                  <div className="text-xs text-muted">{t("cap1Eyebrow")}</div>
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
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>

              {/* Card 02 (col-span-5) */}
              <div className="flex flex-col justify-between gap-6 rounded-lg border border-border bg-surface p-6 lg:col-span-5">
                <div className="space-y-2.5">
                  <div className="text-xs text-muted">{t("cap2Eyebrow")}</div>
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
                    <ArrowUpRight className="h-3.5 w-3.5" />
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
                    <div className="text-xs text-muted">{t("cap3Eyebrow")}</div>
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
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>

              {/* Card 04 (col-span-7) */}
              <div className="grid grid-cols-1 items-stretch gap-6 rounded-lg border border-border bg-surface p-6 md:grid-cols-12 lg:col-span-7">
                <div className="flex flex-col justify-between gap-4 md:col-span-7">
                  <div className="space-y-2">
                    <div className="text-xs text-muted">{t("cap4Eyebrow")}</div>
                    <h3 className="font-display text-lg font-semibold text-foreground">
                      {t("cap4Title")}
                    </h3>
                    <p className="text-sm leading-relaxed text-muted">{t("cap4Body")}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 border-t border-border pt-3 text-xs">
                    <Link to="/program" className="font-medium text-primary hover:underline">
                      {t("cap4LinkSchedule")}
                    </Link>
                    <span className="text-border">·</span>
                    <Link to="/library" className="font-medium text-primary hover:underline">
                      {t("cap4LinkLibrary")}
                    </Link>
                    <span className="text-border">·</span>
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

        {/* SECTION 3: PLANS FOR SCHOOL COMPLEXES & INDIVIDUAL SYSTEMS */}
        <section id="niro-plans" className="border-b border-border bg-surface py-16">
          <div className="mx-auto max-w-6xl space-y-10 px-4 sm:px-6">
            <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
              <div className="max-w-2xl space-y-2">
                <div className="text-xs font-medium text-primary">{t("plansEyebrow")}</div>
                <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                  {t("plansTitle")}
                </h2>
                <p className="text-sm text-muted">{t("plansSubtitle")}</p>
              </div>

              {/* Plan Mode + Billing + Currency Controls */}
              <div className="flex shrink-0 flex-wrap items-center gap-3">
                <div className="flex items-center gap-1 rounded-md border border-border bg-canvas p-1">
                  <button
                    type="button"
                    onClick={() => setPlanMode("school_tiers")}
                    className={`rounded-sm px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                      planMode === "school_tiers"
                        ? "bg-surface text-foreground shadow-2xs"
                        : "text-muted hover:text-foreground"
                    }`}
                  >
                    {t("plansModeSchool")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlanMode("by_system")}
                    className={`rounded-sm px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                      planMode === "by_system"
                        ? "bg-surface text-foreground shadow-2xs"
                        : "text-muted hover:text-foreground"
                    }`}
                  >
                    {t("plansModeSystem")}
                  </button>
                </div>

                <div className="flex items-center gap-1 rounded-md border border-border bg-canvas p-1">
                  <button
                    type="button"
                    onClick={() => setBilling("monthly")}
                    className={`rounded-sm px-2.5 py-1.5 text-xs font-medium whitespace-nowrap ${
                      billing === "monthly"
                        ? "bg-surface text-foreground shadow-2xs"
                        : "text-muted hover:text-foreground"
                    }`}
                  >
                    {t("billingMonthly")}
                  </button>
                  <button
                    type="button"
                    onClick={() => setBilling("annual")}
                    className={`rounded-sm px-2.5 py-1.5 text-xs font-medium whitespace-nowrap ${
                      billing === "annual"
                        ? "bg-surface text-foreground shadow-2xs"
                        : "text-muted hover:text-foreground"
                    }`}
                  >
                    {t("billingAnnual")}
                  </button>
                </div>

                <div className="flex items-center gap-1 rounded-md border border-border bg-canvas p-1">
                  {["DZD", "USD"].map((cur) => (
                    <button
                      key={cur}
                      type="button"
                      onClick={() => setCurrency(cur)}
                      className={`font-mono-num rounded-sm px-2.5 py-1.5 text-xs font-medium whitespace-nowrap ${
                        currency === cur
                          ? "bg-surface text-foreground shadow-2xs"
                          : "text-muted hover:text-foreground"
                      }`}
                    >
                      {cur}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {planMode === "school_tiers" ? (
              <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-3">
                {schoolTiers.map((tier) => {
                  const dzd = billing === "annual" ? tier.annualDzd : tier.monthlyDzd;
                  const usd = billing === "annual" ? tier.annualUsd : tier.monthlyUsd;
                  return (
                    <div
                      key={tier.id}
                      className={`flex flex-col justify-between gap-6 rounded-lg border p-6 ${
                        tier.featured
                          ? "border-primary bg-canvas/70 ring-1 ring-primary/20"
                          : "border-border bg-surface"
                      }`}
                    >
                      <div className="space-y-5">
                        <div>
                          <div className="flex items-center justify-between gap-2 text-xs text-muted">
                            <span>{tier.limits.schools}</span>
                            {tier.featured ? (
                              <span className="font-semibold text-primary">
                                {t("mostPopular")}
                              </span>
                            ) : null}
                          </div>
                          <h3 className="font-display mt-1 text-lg font-bold text-foreground">
                            {tier.name}
                          </h3>
                          <p className="mt-1 text-xs leading-relaxed text-muted">
                            {tier.audience}
                          </p>
                        </div>

                        <div className="border-y border-border py-4">
                          <div className="flex items-baseline gap-1.5">
                            <span className="font-mono-num text-3xl font-bold text-foreground">
                              {formatPrice(dzd, usd)}
                            </span>
                            <span className="text-xs text-muted">{t("perMonth")}</span>
                          </div>
                        </div>

                        <div className="space-y-2 rounded-md border border-border bg-canvas/50 p-3 text-[11px] text-muted">
                          <div className="flex justify-between gap-2">
                            <span>{t("departmentsLabel")}</span>
                            <span className="font-mono-num font-semibold text-foreground">
                              {tier.limits.departments}
                            </span>
                          </div>
                          <div className="flex justify-between gap-2">
                            <span>{t("studentsLabel")}</span>
                            <span className="font-mono-num font-semibold text-foreground">
                              {tier.limits.students}
                            </span>
                          </div>
                          <div className="flex justify-between gap-2">
                            <span>{t("aiQuotaLabel")}</span>
                            <span className="font-mono-num font-semibold text-foreground">
                              {tier.limits.aiTokensDaily}
                            </span>
                          </div>
                        </div>

                        <ul className="space-y-2 text-xs text-foreground">
                          {tier.included.map((item, idx) => (
                            <li key={idx} className="flex items-start gap-2">
                              <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <button
                        type="button"
                        onClick={() => pickPlan(tier.name)}
                        className={`w-full rounded-md py-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
                          tier.featured
                            ? "bg-primary text-on-primary hover:bg-primary-hover"
                            : "border border-border bg-surface text-foreground hover:bg-surface-elevated"
                        }`}
                      >
                        {tier.cta}
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-col justify-between gap-2 rounded-lg border border-border bg-canvas/60 p-4 text-xs text-muted sm:flex-row sm:items-center">
                  <span>{t("bundleNotice")}</span>
                  <span className="font-mono-num font-medium text-foreground whitespace-nowrap">
                    {t("bundleHighlight")}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                  {systemModules.map((sys) => {
                    const dzd = billing === "annual" ? sys.annualDzd : sys.monthlyDzd;
                    const usd = billing === "annual" ? sys.annualUsd : sys.monthlyUsd;
                    return (
                      <div
                        key={sys.id}
                        className="flex flex-col justify-between gap-5 rounded-lg border border-border bg-surface p-6"
                      >
                        <div className="space-y-4">
                          <div className="flex items-start justify-between gap-4">
                            <div>
                              <div className="font-mono-num text-xs text-muted">
                                {sys.index} {sys.capacity}
                              </div>
                              <h3 className="font-display mt-1 text-lg font-bold text-foreground">
                                {sys.name}
                              </h3>
                              <p className="mt-0.5 text-xs text-muted">{sys.idealFor}</p>
                            </div>
                            <div className="shrink-0 text-end">
                              <div className="font-mono-num text-xl font-bold text-foreground">
                                {formatPrice(dzd, usd)}
                              </div>
                              <div className="text-[11px] text-muted">{t("perMonth")}</div>
                            </div>
                          </div>

                          <ul className="space-y-2 border-t border-border pt-3 text-xs text-foreground">
                            {sys.highlights.map((h, i) => (
                              <li key={i} className="flex items-start gap-2">
                                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-primary" />
                                <span>{h}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="flex items-center justify-between gap-3 border-t border-border pt-4">
                          <Link
                            to={sys.to}
                            className="inline-flex items-center gap-1 text-xs font-medium text-muted whitespace-nowrap hover:text-primary"
                          >
                            <span>{t("previewLiveModule")}</span>
                            <ArrowUpRight className="h-3.5 w-3.5" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => pickPlan(sys.name)}
                            className="rounded-md bg-primary px-4 py-2 text-xs font-medium text-on-primary whitespace-nowrap transition-colors hover:bg-primary-hover"
                          >
                            {t("selectThisSystem")}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Concrete Feature & Quota Comparison Matrix */}
            <div id="niro-matrix" className="space-y-4 pt-6">
              <div>
                <h3 className="font-display text-lg font-semibold text-foreground">
                  {t("matrixTitle")}
                </h3>
                <p className="text-xs text-muted">{t("matrixSubtitle")}</p>
              </div>
              <div className="overflow-hidden rounded-lg border border-border">
                <div className="overflow-x-auto">
                  <table className="w-full text-start text-xs">
                    <thead className="border-b border-border bg-canvas text-muted">
                      <tr>
                        <th className="px-5 py-3 text-start font-semibold">{t("matrixColCap")}</th>
                        <th className="px-4 py-3 text-start font-semibold">{t("matrixColSingle")}</th>
                        <th className="px-4 py-3 text-start font-semibold text-primary">
                          {t("matrixColComplex")}
                        </th>
                        <th className="px-5 py-3 text-start font-semibold">{t("matrixColEnterprise")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border bg-surface">
                      {comparisonRows.map((row) => (
                        <tr key={row.metric} className="hover:bg-surface-elevated/40">
                          <td className="px-5 py-3 font-medium text-foreground">{row.metric}</td>
                          <td className="font-mono-num px-4 py-3 text-muted">{row.single}</td>
                          <td className="font-mono-num px-4 py-3 font-semibold text-foreground">
                            {row.complex}
                          </td>
                          <td className="font-mono-num px-5 py-3 text-muted">{row.enterprise}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 4: LIVE CAMPUS BRANCHES */}
        <section id="niro-proof" className="border-b border-border py-16">
          <div className="mx-auto max-w-6xl space-y-8 px-4 sm:px-6">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div className="max-w-2xl space-y-2">
                <div className="text-xs font-medium text-primary">{t("branchesEyebrow")}</div>
                <h2 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                  {t("branchesTitle")}
                </h2>
              </div>
              <Link
                to="/program"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-border bg-surface px-4 py-2 text-xs font-medium text-foreground transition-colors hover:bg-surface-elevated"
              >
                <span>{t("branchesCta")}</span>
                <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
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
                      <div className="text-[11px] font-medium text-muted">{branch.lead}</div>
                      <h3 className="font-display text-base font-semibold text-foreground">
                        {branch.title}
                      </h3>
                      <p className="text-xs leading-relaxed text-muted">{branch.desc}</p>
                    </div>
                    <span className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-border bg-canvas text-muted transition-colors group-hover:border-primary group-hover:bg-primary group-hover:text-on-primary">
                      <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 5: CAMPUS PROVISIONING & WALKTHROUGH FORM */}
        <section id="niro-contact" className="bg-surface py-16">
          <div className="mx-auto grid max-w-6xl grid-cols-1 items-start gap-10 px-4 sm:px-6 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-5">
              <div className="text-xs font-medium text-primary">{t("walkthroughEyebrow")}</div>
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
                className="space-y-4 rounded-lg border border-border bg-canvas/60 p-6 text-xs sm:p-8"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                  <span className="text-sm font-semibold text-foreground">
                    {t("walkthroughFormTitle")}
                  </span>
                  <span className="font-mono-num font-medium text-primary">
                    {t("walkthroughSelected")}: {selectedPlanLabel}
                  </span>
                </div>

                {submitted ? (
                  <div className="space-y-4 py-4">
                    <div className="flex items-start gap-3 rounded-md border border-emerald-500/30 bg-emerald-500/10 p-4 text-emerald-800 dark:text-emerald-200">
                      <Check className="mt-0.5 h-4 w-4 shrink-0" />
                      <div className="space-y-1">
                        <div className="font-semibold">
                          {t("walkthroughSuccessTitle")} {orgName}
                        </div>
                        <p className="opacity-85">{t("walkthroughSuccessBody")}</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSubmitted(false);
                        setOrgName("");
                        setEmail("");
                        setPhone("");
                      }}
                      className="rounded-md border border-border bg-surface px-4 py-2 text-xs font-medium text-foreground hover:bg-surface-elevated"
                    >
                      {t("walkthroughSubmitAnother")}
                    </button>
                  </div>
                ) : (
                  <>
                    {formError ? (
                      <div className="rounded-md border border-danger/30 bg-danger/10 p-3 font-medium text-danger">
                        {formError}
                      </div>
                    ) : null}

                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <label className="space-y-1.5">
                        <span className="block font-medium text-foreground">
                          {t("walkthroughOrgLabel")}
                        </span>
                        <input
                          required
                          value={orgName}
                          onChange={(e) => setOrgName(e.target.value)}
                          placeholder={t("walkthroughOrgPlaceholder")}
                          className="w-full rounded-md border border-border bg-surface px-3 py-2 text-foreground placeholder:text-placeholder focus:border-primary focus:outline-none"
                        />
                      </label>
                      <label className="space-y-1.5">
                        <span className="block font-medium text-foreground">
                          {t("walkthroughEmailLabel")}
                        </span>
                        <input
                          required
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder={t("walkthroughEmailPlaceholder")}
                          className="w-full rounded-md border border-border bg-surface px-3 py-2 text-foreground placeholder:text-placeholder focus:border-primary focus:outline-none"
                        />
                      </label>
                      <label className="space-y-1.5">
                        <span className="block font-medium text-foreground">
                          {t("walkthroughPhoneLabel")}
                        </span>
                        <input
                          required
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="+213 550 00 00 00"
                          className="font-mono-num w-full rounded-md border border-border bg-surface px-3 py-2 text-foreground placeholder:text-placeholder focus:border-primary focus:outline-none"
                        />
                      </label>
                      <label className="space-y-1.5">
                        <span className="block font-medium text-foreground">
                          {t("walkthroughDeptLabel")}
                        </span>
                        <select
                          value={deptCount}
                          onChange={(e) => setDeptCount(e.target.value)}
                          className="w-full rounded-md border border-border bg-surface px-3 py-2 text-foreground focus:border-primary focus:outline-none"
                        >
                          <option value="1-2">1–2</option>
                          <option value="3-5">3–5</option>
                          <option value="6+">6+</option>
                        </select>
                      </label>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                      <span className="text-[11px] text-muted">
                        {t("walkthroughFootnote")}
                      </span>
                      <button
                        type="submit"
                        disabled={submitting}
                        aria-busy={submitting}
                        className="rounded-md bg-primary px-5 py-2.5 text-xs font-medium text-on-primary whitespace-nowrap transition-colors hover:bg-primary-hover disabled:opacity-60"
                      >
                        {submitting ? t("walkthroughSending") : t("walkthroughSubmit")}
                      </button>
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
