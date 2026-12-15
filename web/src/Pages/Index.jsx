import React, { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowRight, ArrowUpRight, Check } from "lucide-react";
import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import { Footer } from "@/Components/Footers/Footer";
import { ActionButton, FormErrorBanner } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { SafeImage, StatusBadge } from "@/Components/UI/Primitives";
import { sendContact } from "@/services/contacts.js";
import { fetchPublicSchools } from "@/services/schools.js";
import { extractApiErrors } from "@/config/axios.js";
import { notifyError, notifySuccess } from "@/utils/feedback.js";
import {
  amphiWorkshop,
  campusHero,
  languageLab,
  libraryBooks,
} from "@/assets/images";

const COMPARISON_ROWS_EN = [
  { metric: "Departments", single: "1 Department", complex: "Up to 3 Departments", enterprise: "Unlimited / Custom" },
  { metric: "Active Students", single: "Up to 300", complex: "Up to 1,500", enterprise: "Custom Limit" },
  { metric: "Groups & Weekly Cohorts", single: "Up to 25", complex: "Up to 120", enterprise: "Custom Limit" },
  { metric: "Library Products", single: "Up to 100 SKUs", complex: "Up to 500 SKUs", enterprise: "Custom Catalog" },
  { metric: "Dawarat Workshops", single: "Up to 6 / year", complex: "Up to 24 / year", enterprise: "Custom Volume" },
  { metric: "Full Modules (Groups, Teachers, Finance, Library, Dawarat)", single: "All included", complex: "All + Per-Dept / Global toggle", enterprise: "Multi-Dept Policy & Custom SLA" },
];

const COMPARISON_ROWS_AR = [
  { metric: "الأقسام", single: "قسم واحد (1)", complex: "حتى 3 أقسام", enterprise: "غير محدود / مخصص" },
  { metric: "الطلبة النشطون", single: "حتى 300", complex: "حتى 1,500", enterprise: "سعة مخصصة" },
  { metric: "الأفواج والمجموعات", single: "حتى 25", complex: "حتى 120", enterprise: "عدد مخصص" },
  { metric: "منتجات المكتبة", single: "حتى 100 منتج", complex: "حتى 500 منتج", enterprise: "كتالوج مخصص" },
  { metric: "فعاليات الدورات", single: "حتى 6 / سنة", complex: "حتى 24 / سنة", enterprise: "حجم مخصص" },
  { metric: "جميع الوحدات (الأفواج، الأساتذة، المالية، المكتبة، الدورات)", single: "كل الوحدات مفعّلة", complex: "كل الوحدات + مشاركة مرنة", enterprise: "تعدد أقسام كامل واتفاقية مخصصة" },
];

function SegmentedToggle({ options, value, onChange, ariaLabel, mono = false }) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className="inline-flex items-center gap-1 rounded-full border border-md-outline-variant bg-md-surface-container p-1"
    >
      {options.map((opt) => {
        const active = value === opt.value;
        return (
          <ActionButton
            key={opt.value}
            type="button"
            variant={active ? "secondary" : "ghost"}
            size="xs"
            aria-pressed={active}
            onClick={() => onChange(opt.value)}
            className={`${mono ? "font-mono-num" : ""} ${
              active ? "bg-md-secondary-container text-md-on-secondary-container" : ""
            }`}
          >
            <span className={active ? "text-md-on-secondary-container" : "text-muted"}>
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
  const { hash } = useLocation();
  const isAr = i18n.language === "ar";
  const isAuthenticated =
    typeof window !== "undefined" &&
    Boolean(
      window.localStorage.getItem("token") &&
        window.localStorage.getItem("token") !== "null" &&
        window.localStorage.getItem("token") !== "undefined"
    );

  const [billing, setBilling] = useState("annual");
  const [currency, setCurrency] = useState("DZD");

  // Walkthrough / Custom Plan request form state
  const [selectedPlanId, setSelectedPlanId] = useState("growth");
  const [orgName, setOrgName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [deptCount, setDeptCount] = useState("1-3");
  const [prefDepartments, setPrefDepartments] = useState("5");
  const [prefStudents, setPrefStudents] = useState("3000");
  const [prefGroups, setPrefGroups] = useState("200");
  const [prefLibrary, setPrefLibrary] = useState("1000");
  const [prefDawarat, setPrefDawarat] = useState("40");
  const [prefSharing, setPrefSharing] = useState("global");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [publicSchools, setPublicSchools] = useState([]);

  useEffect(() => {
    let active = true;
    fetchPublicSchools({ perPage: 6 })
      .then((res) => {
        if (!active) return;
        const rows = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
        setPublicSchools(rows);
      })
      .catch(() => {
        if (active) setPublicSchools([]);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!hash) return;
    const id = hash.replace(/^#/, "");
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  }, [hash]);

  const cycleLabel = billing === "annual" ? t("billingAnnual") : t("billingMonthly");
  const selectedPlanLabel =
    selectedPlanId === "starter"
      ? `${t("tier1Name")} (${cycleLabel})`
      : selectedPlanId === "enterprise"
        ? `${t("tier3Name")} (${t("customPriceLabel")})`
        : `${t("tier2Name")} (${cycleLabel})`;

  const schoolTiers = useMemo(
    () => [
      {
        id: "starter",
        name: t("tier1Name"),
        audience: t("tier1Audience"),
        monthlyDzd: 14500,
        annualDzd: 11600,
        monthlyUsd: 79,
        annualUsd: 63,
        limits: {
          scope: t("tier1Schools"),
          departments: t("tier1Depts"),
          students: t("tier1Students"),
          groups: t("tier1Groups"),
          library: t("tier1Library"),
          dawarat: t("tier1Dawarat"),
        },
        included: isAr
          ? [
              "إدارة كاملة للأفواج، الأساتذة، الحضور والامتحانات",
              "نقطة بيع المكتبة، تذاكر الدورات والمحاسبة",
              "بوابة عامة وبوابة تسجيل للطلبة خاصة بالمدرسة + مساعد ذكي",
            ]
          : [
              "All modules: groups, teachers, attendance & exams",
              "Bookstore POS, Dawarat QR ticketing & finances",
              "Per-school public portal & student registration + AI assistant",
            ],
        cta: t("tier1Cta"),
      },
      {
        id: "growth",
        name: t("tier2Name"),
        audience: t("tier2Audience"),
        monthlyDzd: 32000,
        annualDzd: 25600,
        monthlyUsd: 189,
        annualUsd: 151,
        featured: true,
        limits: {
          scope: t("tier2Schools"),
          departments: t("tier2Depts"),
          students: t("tier2Students"),
          groups: t("tier2Groups"),
          library: t("tier2Library"),
          dawarat: t("tier2Dawarat"),
        },
        included: isAr
          ? [
              "حتى 3 أقسام مستقلة مع تفعيل كامل الوحدات",
              "اختيار مشاركة المكتبة أو الدورات عالمياً أو قسمياً",
              "توزيع حصص الأساتذة، 81 صلاحية RBAC وتقارير",
            ]
          : [
              "Up to 3 departments with all modules unlocked",
              "Share Library or Dawarat globally or isolate per dept",
              "Teacher payout splits, 81 RBAC keys & CSV exports",
            ],
        cta: t("tier2Cta"),
      },
      {
        id: "enterprise",
        name: t("tier3Name"),
        audience: t("tier3Audience"),
        custom: true,
        limits: {
          scope: t("tier3Schools"),
          departments: t("tier3Depts"),
          students: t("tier3Students"),
          groups: t("tier3Groups"),
          library: t("tier3Library"),
          dawarat: t("tier3Dawarat"),
        },
        included: isAr
          ? [
              "أقسام ومدارس متعددة دون قيود مسبقة",
              "تحديد سعات الطلبة والأفواج والمكتبة والدورات حسب الرغبة",
              "إعداد مخصص لمشاركة الوحدات ودعم فني مباشر",
            ]
          : [
              "Unlimited multi-department & multi-school scale",
              "Custom caps for students, groups, library & dawarat",
              "Tailored global/per-dept policies & onboarding SLA",
            ],
        cta: t("tier3Cta"),
      },
    ],
    [t, isAr]
  );

  const portalCards = useMemo(() => {
    if (publicSchools.length > 0) {
      return publicSchools.map((school, idx) => ({
        key: school.id || school.slug,
        title: school.name,
        lead: school.plan ? `${String(school.plan).toUpperCase()} · /s/${school.slug}` : `/s/${school.slug}`,
        desc:
          school.tagline ||
          school.description ||
          t("departmentsText"),
        to: `/s/${school.slug}`,
        image: idx % 2 === 0 ? campusHero : languageLab,
        wide: publicSchools.length === 1 || (idx === 0 && publicSchools.length === 4),
      }));
    }
    return [
      {
        key: "school-portal-sample",
        title: t("branchSchoolTitle"),
        lead: t("branchSchoolLead"),
        desc: t("branchSchoolDesc"),
        to: "/#niro-contact",
        image: campusHero,
      },
      {
        key: "academy-portal-sample",
        title: t("branchAcademyTitle"),
        lead: t("branchAcademyLead"),
        desc: t("branchAcademyDesc"),
        to: "/#niro-contact",
        image: languageLab,
      },
      {
        key: "library-portal-sample",
        title: t("branchLibraryTitle"),
        lead: t("branchLibraryLead"),
        desc: t("branchLibraryDesc"),
        to: "/#niro-contact",
        image: libraryBooks,
      },
    ];
  }, [publicSchools, t]);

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

  const pickPlan = (planId) => {
    setSelectedPlanId(planId);
    if (planId === "starter") setDeptCount("1");
    else if (planId === "growth") setDeptCount("2-3");
    else setDeptCount("4+");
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
      const enterpriseDetails =
        selectedPlanId === "enterprise"
          ? ` | Custom Preferences -> Depts: ${prefDepartments}, Students: ${prefStudents}, Groups: ${prefGroups}, Library Products: ${prefLibrary}, Dawarat/yr: ${prefDawarat}, Sharing: ${prefSharing}`
          : "";
      await sendContact(
        {
          name: orgName.trim(),
          email: email.trim(),
          phone_number: phone.trim(),
          message: `School Subscription & Provisioning Request | Plan: ${selectedPlanLabel} | Departments: ${deptCount}${enterpriseDetails}`,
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
        <section className="border-b border-md-outline-variant bg-md-surface-low">
          <div className="mx-auto max-w-6xl space-y-12 px-4 pt-12 pb-16 sm:px-6">
            <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12">
              <div className="flex flex-col justify-between gap-8 py-2 lg:col-span-6">
                <div className="space-y-5">
                  <h1 className="font-display text-[clamp(2.85rem,5.2vw,4.5rem)] font-bold leading-[1.04] tracking-[-0.03em] text-foreground">
                    {t("heroHeadline")}
                  </h1>
                  <p className="max-w-xl text-sm leading-relaxed text-muted sm:text-base">
                    {t("heroBody")}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  {isAuthenticated ? (
                    <Link
                      to="/dashboard"
                      className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-primary bg-primary px-6 text-sm font-medium leading-none text-on-primary whitespace-nowrap transition-[border-radius,background-color] hover:border-primary-hover hover:bg-primary-hover active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                      <span>{t("heroDashboardCta")}</span>
                      <ArrowRight className="h-4 w-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
                    </Link>
                  ) : (
                    <a
                      href="#niro-contact"
                      className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-primary bg-primary px-6 text-sm font-medium leading-none text-on-primary whitespace-nowrap transition-[border-radius,background-color] hover:border-primary-hover hover:bg-primary-hover active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                      <span>{t("heroPrimaryCta")}</span>
                      <ArrowRight className="h-4 w-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
                    </a>
                  )}
                  <a
                    href="#niro-plans"
                    className="inline-flex h-11 items-center justify-center gap-1.5 rounded-full border border-md-outline-variant/60 bg-md-secondary-container px-5 text-sm font-medium leading-none text-md-on-secondary-container whitespace-nowrap transition-[border-radius,background-color] hover:bg-md-surface-highest active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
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
                  className="h-full min-h-[300px] w-full rounded-[28px] border border-md-outline-variant object-cover lg:min-h-[400px]"
                />
              </div>
            </div>

            {/* 4-Column Quantitative Architecture Strip */}
            <div className="grid grid-cols-2 gap-4 pt-2 lg:grid-cols-4">
              {heroStats.map((stat) => (
                <div
                  key={stat.desc}
                  className="rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5"
                >
                  <div className="font-mono-num text-3xl font-bold tracking-tight text-foreground sm:text-[2.15rem]">
                    {stat.value}
                  </div>
                  <div className="mt-1 text-xs text-muted">{stat.desc}</div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 2: ASYMMETRIC CAPABILITIES BENTO */}
        <section id="niro-capabilities" className="scroll-mt-20 border-b border-md-outline-variant bg-md-surface py-20">
          <div className="mx-auto max-w-6xl space-y-10 px-4 sm:px-6">
            <div className="max-w-2xl space-y-2">
              <h2 className="font-display text-3xl font-bold leading-[1.08] tracking-[-0.025em] text-foreground sm:text-4xl lg:text-[2.75rem]">
                {t("capTitle")}
              </h2>
              <p className="text-sm leading-relaxed text-muted">{t("capSubtitle")}</p>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Card 01 (col-span-7) */}
              <div className="flex flex-col justify-between gap-6 rounded-[28px] border border-md-outline-variant bg-md-surface-low p-7 lg:col-span-7">
                <div className="space-y-2.5">
                  <h3 className="font-display text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                    {t("cap1Title")}
                  </h3>
                  <p className="text-sm leading-relaxed text-muted">{t("cap1Body")}</p>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-md-outline-variant pt-4 text-xs">
                  <span className="text-muted">{t("cap1Foot")}</span>
                  <Link
                    to={isAuthenticated ? "/saas/schools" : "/#niro-plans"}
                    className="inline-flex items-center gap-1 rounded-full bg-md-secondary-container px-3.5 py-1.5 font-medium text-md-on-secondary-container whitespace-nowrap transition-colors hover:bg-md-surface-highest"
                  >
                    <span>{t("cap1Cta")}</span>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 rtl:-scale-x-100" aria-hidden="true" />
                  </Link>
                </div>
              </div>

              {/* Card 02 (col-span-5) */}
              <div className="flex flex-col justify-between gap-6 rounded-[28px] border border-md-outline-variant bg-md-surface-container p-7 lg:col-span-5">
                <div className="space-y-2.5">
                  <h3 className="font-display text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                    {t("cap2Title")}
                  </h3>
                  <p className="text-sm leading-relaxed text-muted">{t("cap2Body")}</p>
                </div>
                <div className="flex items-center justify-between border-t border-md-outline-variant pt-4 text-xs">
                  <span className="font-mono-num font-medium text-emerald-700 dark:text-emerald-400">
                    {t("cap2Foot")}
                  </span>
                  <Link
                    to={isAuthenticated ? "/saas/ai-agent" : "/about"}
                    className="inline-flex items-center gap-1 rounded-full bg-md-surface-lowest px-3.5 py-1.5 font-medium text-primary whitespace-nowrap transition-colors hover:bg-md-surface-high"
                  >
                    <span>{t("cap2Cta")}</span>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 rtl:-scale-x-100" aria-hidden="true" />
                  </Link>
                </div>
              </div>

              {/* Card 03 (col-span-5) with Photo */}
              <div className="flex flex-col justify-between overflow-hidden rounded-[28px] border border-md-outline-variant bg-md-surface-low lg:col-span-5">
                <div className="h-44 overflow-hidden border-b border-md-outline-variant bg-md-surface-container">
                  <SafeImage
                    src={amphiWorkshop}
                    alt={t("cap3Title")}
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="space-y-4 p-7">
                  <div className="space-y-1.5">
                    <h3 className="font-display text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                      {t("cap3Title")}
                    </h3>
                    <p className="text-sm text-muted">{t("cap3Body")}</p>
                  </div>
                  <Link
                    to={isAuthenticated ? "/dawarat/dashboard" : "/#niro-contact"}
                    className="inline-flex items-center gap-1 rounded-full bg-md-secondary-container px-3.5 py-1.5 text-xs font-medium text-md-on-secondary-container transition-colors hover:bg-md-surface-highest"
                  >
                    <span>{t("cap3Cta")}</span>
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0 rtl:-scale-x-100" aria-hidden="true" />
                  </Link>
                </div>
              </div>

              {/* Card 04 (col-span-7) */}
              <div className="grid grid-cols-1 items-stretch gap-6 rounded-[28px] border border-md-outline-variant bg-md-surface-low p-7 md:grid-cols-12 lg:col-span-7">
                <div className="flex flex-col justify-between gap-4 md:col-span-7">
                  <div className="space-y-2">
                    <h3 className="font-display text-xl font-semibold tracking-tight text-foreground sm:text-2xl">
                      {t("cap4Title")}
                    </h3>
                    <p className="text-sm leading-relaxed text-muted">{t("cap4Body")}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 border-t border-md-outline-variant pt-3 text-xs">
                    <a href="#niro-proof" className="rounded-full bg-md-surface-lowest px-3 py-1 font-medium text-primary hover:bg-md-surface-high">
                      {t("cap4LinkSchedule")}
                    </a>
                    <a href="#niro-capabilities" className="rounded-full bg-md-surface-lowest px-3 py-1 font-medium text-primary hover:bg-md-surface-high">
                      {t("cap4LinkLibrary")}
                    </a>
                    <a href="#niro-plans" className="rounded-full bg-md-surface-lowest px-3 py-1 font-medium text-primary hover:bg-md-surface-high">
                      {t("cap4LinkFaculty")}
                    </a>
                  </div>
                </div>
                <div className="md:col-span-5">
                  <SafeImage
                    src={libraryBooks}
                    alt={t("branchLibraryTitle")}
                    className="h-full min-h-[190px] w-full rounded-[20px] border border-md-outline-variant object-cover"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 3: THREE CLEAR SUBSCRIPTION PLANS */}
        <section id="niro-plans" className="scroll-mt-20 border-b border-md-outline-variant bg-md-surface-low py-20">
          <div className="mx-auto max-w-6xl space-y-12 px-4 sm:px-6">
            <div className="flex flex-col justify-between gap-6 border-b border-md-outline-variant pb-6 lg:flex-row lg:items-end">
              <div className="max-w-2xl space-y-2.5">
                <h2 className="font-display text-3xl font-bold leading-[1.08] tracking-[-0.025em] text-foreground sm:text-4xl lg:text-[2.75rem]">
                  {t("plansTitle")}
                </h2>
                <p className="text-sm leading-relaxed text-muted sm:text-base">
                  {t("plansSubtitle")}
                </p>
              </div>

              {/* Billing + Currency Controls */}
              <div className="flex shrink-0 flex-wrap items-center gap-3">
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

            <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-3">
              {schoolTiers.map((tier) => {
                const dzd = billing === "annual" ? tier.annualDzd : tier.monthlyDzd;
                const usd = billing === "annual" ? tier.annualUsd : tier.monthlyUsd;
                return (
                  <div
                    key={tier.id}
                    className={`flex flex-col justify-between gap-8 rounded-[28px] border p-7 sm:p-8 ${
                      tier.featured
                        ? "border-primary bg-md-primary-container/25"
                        : "border-md-outline-variant bg-md-surface-lowest"
                    }`}
                  >
                    <div className="space-y-6">
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-muted">
                            {tier.limits.scope}
                          </span>
                          {tier.featured ? (
                            <StatusBadge tone="primary">{t("mostPopular")}</StatusBadge>
                          ) : null}
                        </div>
                        <h3 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
                          {tier.name}
                        </h3>
                        <p className="text-sm leading-relaxed text-muted">
                          {tier.audience}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1.5">
                        {tier.custom ? (
                          <>
                            <span className="font-display text-4xl font-bold leading-none tracking-tight text-foreground sm:text-[2.75rem]">
                              {t("customPriceLabel")}
                            </span>
                            <span className="text-sm text-muted whitespace-nowrap">
                              {t("customPriceSub")}
                            </span>
                          </>
                        ) : (
                          <>
                            <span className="font-mono-num text-4xl font-bold leading-none tracking-tight text-foreground whitespace-nowrap sm:text-[2.65rem]">
                              {formatPrice(dzd, usd)}
                            </span>
                            <span className="text-sm text-muted whitespace-nowrap">
                              {t("perMonth")}
                            </span>
                          </>
                        )}
                      </div>

                      <dl className="divide-y divide-md-outline-variant/70 border-y border-md-outline-variant/70 text-sm">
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
                          <dt className="text-muted">{t("groupsLabel")}</dt>
                          <dd className="font-mono-num text-end font-medium text-foreground whitespace-nowrap">
                            {tier.limits.groups}
                          </dd>
                        </div>
                        <div className="flex items-center justify-between gap-3 py-2.5">
                          <dt className="text-muted">{t("libraryProductsLabel")}</dt>
                          <dd className="font-mono-num text-end font-medium text-foreground whitespace-nowrap">
                            {tier.limits.library}
                          </dd>
                        </div>
                        <div className="flex items-center justify-between gap-3 py-2.5">
                          <dt className="text-muted">{t("dawaratEventsLabel")}</dt>
                          <dd className="font-mono-num text-end font-medium text-foreground whitespace-nowrap">
                            {tier.limits.dawarat}
                          </dd>
                        </div>
                      </dl>

                      <ul className="space-y-3 text-sm text-foreground">
                        {tier.included.map((item, idx) => (
                          <li key={idx} className="flex items-start gap-2.5">
                            <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-md-primary-container text-md-on-primary-container">
                              <Check className="h-3 w-3" aria-hidden="true" />
                            </span>
                            <span className="leading-snug">{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <ActionButton
                      type="button"
                      variant={tier.featured ? "primary" : "secondary"}
                      size="lg"
                      onClick={() => pickPlan(tier.id)}
                      className="w-full"
                    >
                      {tier.cta}
                    </ActionButton>
                  </div>
                );
              })}
            </div>

            {/* Concrete Specification Matrix */}
            <div id="niro-matrix" className="border-t border-md-outline-variant pt-10">
              <DataTable
                bare
                title={
                  <h3 className="font-display text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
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
        <section id="niro-proof" className="scroll-mt-20 border-b border-md-outline-variant bg-md-surface py-20">
          <div className="mx-auto max-w-6xl space-y-8 px-4 sm:px-6">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div className="max-w-2xl space-y-2">
                <h2 className="font-display text-3xl font-bold leading-[1.08] tracking-[-0.025em] text-foreground sm:text-4xl lg:text-[2.75rem]">
                  {t("branchesTitle")}
                </h2>
                <p className="text-sm leading-relaxed text-muted">{t("branchesSubtitle")}</p>
              </div>
              <a
                href="#niro-contact"
                className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full border border-md-outline-variant bg-md-surface-low px-4 text-xs font-medium leading-none text-foreground transition-[border-radius,background-color] hover:border-md-outline hover:bg-md-surface-high active:rounded-xl"
              >
                <span>{t("branchesCta")}</span>
                <ArrowRight className="h-3.5 w-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
              </a>
            </div>

            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {portalCards.map((branch) => (
                <Link
                  key={branch.key}
                  to={branch.to}
                  className={`group overflow-hidden rounded-[28px] border border-md-outline-variant bg-md-surface-low transition-colors hover:border-primary/45 hover:bg-md-surface-container ${
                    branch.wide ? "md:col-span-2 lg:col-span-2" : ""
                  }`}
                >
                  <div className="overflow-hidden border-b border-md-outline-variant bg-md-surface-container">
                    <SafeImage
                      src={branch.image}
                      alt={branch.title}
                      className={`w-full object-cover transition-transform duration-300 group-hover:scale-[1.02] ${
                        branch.wide ? "h-48 sm:h-52" : "h-44"
                      }`}
                    />
                  </div>
                  <div className="flex items-start justify-between gap-4 p-6">
                    <div className="space-y-1">
                      <h3 className="font-display text-lg font-semibold tracking-tight text-foreground sm:text-xl">
                        {branch.title}
                      </h3>
                      <div className="text-xs font-medium text-primary">{branch.lead}</div>
                      <p className="text-xs leading-relaxed text-muted">{branch.desc}</p>
                    </div>
                    <span className="mt-1 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-md-outline-variant bg-md-surface-lowest leading-none text-foreground transition-colors group-hover:border-primary group-hover:bg-primary group-hover:text-on-primary">
                      <ArrowRight className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </section>

        {/* SECTION 5: CAMPUS PROVISIONING & WALKTHROUGH FORM */}
        <section id="niro-contact" className="scroll-mt-20 bg-md-surface-low py-20">
          <div className="mx-auto grid max-w-6xl grid-cols-1 items-start gap-10 px-4 sm:px-6 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-5">
              <h2 className="font-display text-3xl font-bold leading-[1.08] tracking-[-0.025em] text-foreground sm:text-4xl lg:text-[2.75rem]">
                {t("walkthroughTitle")}
              </h2>
              <p className="text-sm leading-relaxed text-muted">{t("walkthroughBody")}</p>
              <div className="space-y-2 border-t border-md-outline-variant pt-4 text-xs text-muted">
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
                className="space-y-4 rounded-[28px] border border-md-outline-variant bg-md-surface-lowest p-7 text-xs sm:p-8"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-md-outline-variant pb-3">
                  <span className="text-lg font-semibold text-foreground">
                    {t("walkthroughFormTitle")}
                  </span>
                  <span className="font-mono-num font-medium text-primary">
                    {t("walkthroughSelected")}: {selectedPlanLabel}
                  </span>
                </div>

                {submitted ? (
                  <div className="space-y-4 py-4">
                    <div className="flex items-start gap-3 rounded-[20px] border border-emerald-500/30 bg-emerald-500/10 p-4 text-emerald-800 dark:text-emerald-200">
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
                          className="h-10 w-full rounded-xl border border-md-outline-variant bg-md-surface-low px-3.5 text-sm text-foreground placeholder:text-placeholder transition-colors focus:border-primary focus:bg-md-surface-lowest focus:ring-2 focus:ring-primary/20 focus:outline-none"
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
                          className="h-10 w-full rounded-xl border border-md-outline-variant bg-md-surface-low px-3.5 text-sm text-foreground placeholder:text-placeholder transition-colors focus:border-primary focus:bg-md-surface-lowest focus:ring-2 focus:ring-primary/20 focus:outline-none"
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
                          className="font-mono-num h-10 w-full rounded-xl border border-md-outline-variant bg-md-surface-low px-3.5 text-sm text-foreground placeholder:text-placeholder transition-colors focus:border-primary focus:bg-md-surface-lowest focus:ring-2 focus:ring-primary/20 focus:outline-none"
                        />
                      </label>
                      <label className="space-y-1.5">
                        <span className="block text-xs font-medium text-foreground">
                          {t("planSelectorLabel")}
                        </span>
                        <select
                          value={selectedPlanId}
                          onChange={(e) => setSelectedPlanId(e.target.value)}
                          className="h-10 w-full rounded-xl border border-md-outline-variant bg-md-surface-low px-3.5 text-sm text-foreground transition-colors focus:border-primary focus:bg-md-surface-lowest focus:ring-2 focus:ring-primary/20 focus:outline-none"
                        >
                          <option value="starter">{t("tier1Name")}</option>
                          <option value="growth">{t("tier2Name")}</option>
                          <option value="enterprise">
                            {t("tier3Name")} ({t("customPriceLabel")})
                          </option>
                        </select>
                      </label>
                      {selectedPlanId !== "enterprise" ? (
                        <label className="space-y-1.5 sm:col-span-2">
                          <span className="block text-xs font-medium text-foreground">
                            {t("walkthroughDeptLabel")}
                          </span>
                          <select
                            value={deptCount}
                            onChange={(e) => setDeptCount(e.target.value)}
                            className="h-10 w-full rounded-xl border border-md-outline-variant bg-md-surface-low px-3.5 text-sm text-foreground transition-colors focus:border-primary focus:bg-md-surface-lowest focus:ring-2 focus:ring-primary/20 focus:outline-none"
                          >
                            <option value="1">1</option>
                            <option value="2-3">2–3</option>
                          </select>
                        </label>
                      ) : null}
                    </div>

                    {selectedPlanId === "enterprise" ? (
                      <div className="space-y-4 rounded-[20px] border border-md-outline-variant bg-md-surface-low p-5">
                        <div className="space-y-1">
                          <h3 className="text-base font-semibold text-foreground">
                            {t("customPrefsTitle")}
                          </h3>
                          <p className="text-xs text-muted">{t("customPrefsSub")}</p>
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                          <label className="space-y-1.5">
                            <span className="block text-xs font-medium text-foreground">
                              {t("prefDepartmentsLabel")}
                            </span>
                            <input
                              type="number"
                              min={1}
                              value={prefDepartments}
                              onChange={(e) => setPrefDepartments(e.target.value)}
                              className="font-mono-num h-10 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3.5 text-sm text-foreground transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                            />
                          </label>
                          <label className="space-y-1.5">
                            <span className="block text-xs font-medium text-foreground">
                              {t("prefStudentsLabel")}
                            </span>
                            <input
                              type="number"
                              min={50}
                              value={prefStudents}
                              onChange={(e) => setPrefStudents(e.target.value)}
                              className="font-mono-num h-10 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3.5 text-sm text-foreground transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                            />
                          </label>
                          <label className="space-y-1.5">
                            <span className="block text-xs font-medium text-foreground">
                              {t("prefGroupsLabel")}
                            </span>
                            <input
                              type="number"
                              min={10}
                              value={prefGroups}
                              onChange={(e) => setPrefGroups(e.target.value)}
                              className="font-mono-num h-10 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3.5 text-sm text-foreground transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                            />
                          </label>
                          <label className="space-y-1.5">
                            <span className="block text-xs font-medium text-foreground">
                              {t("prefLibraryLabel")}
                            </span>
                            <input
                              type="number"
                              min={50}
                              value={prefLibrary}
                              onChange={(e) => setPrefLibrary(e.target.value)}
                              className="font-mono-num h-10 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3.5 text-sm text-foreground transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                            />
                          </label>
                          <label className="space-y-1.5">
                            <span className="block text-xs font-medium text-foreground">
                              {t("prefDawaratLabel")}
                            </span>
                            <input
                              type="number"
                              min={1}
                              value={prefDawarat}
                              onChange={(e) => setPrefDawarat(e.target.value)}
                              className="font-mono-num h-10 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3.5 text-sm text-foreground transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                            />
                          </label>
                          <label className="space-y-1.5">
                            <span className="block text-xs font-medium text-foreground">
                              {t("prefSharingLabel")}
                            </span>
                            <select
                              value={prefSharing}
                              onChange={(e) => setPrefSharing(e.target.value)}
                              className="h-10 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3.5 text-sm text-foreground transition-colors focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                            >
                              <option value="global">{t("prefSharingGlobal")}</option>
                              <option value="department">{t("prefSharingPerDept")}</option>
                              <option value="mixed">{t("prefSharingMixed")}</option>
                            </select>
                          </label>
                        </div>
                      </div>
                    ) : null}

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
