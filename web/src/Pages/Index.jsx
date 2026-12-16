import React, { useEffect, useMemo, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowRight, ArrowUpRight, Check } from "lucide-react";
import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import { Footer } from "@/Components/Footers/Footer";
import { ActionButton, FieldError, FormErrorBanner } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { SafeImage, StatusBadge } from "@/Components/UI/Primitives";
import { sendContact } from "@/services/contacts.js";
import { fetchPublicSchools, registerPublicSchool } from "@/services/schools.js";
import { extractApiErrors } from "@/config/axios.js";
import { notifyError, notifySuccess } from "@/utils/feedback.js";
import { formatCurrency, translatePlan } from "@/utils/i18nDynamic.js";
import {
  amphiWorkshop,
  campusHero,
  languageLab,
  libraryBooks,
} from "@/assets/images";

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
            dataLabel={opt.dataLabel}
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
  const { t } = useTranslation();
  const { hash } = useLocation();
  const isAuthenticated =
    typeof window !== "undefined" &&
    Boolean(
      window.localStorage.getItem("token") &&
        window.localStorage.getItem("token") !== "null" &&
        window.localStorage.getItem("token") !== "undefined"
    );

  const [billing, setBilling] = useState("annual");
  const [currency, setCurrency] = useState("DZD");

  // Walkthrough vs Self-Serve School Plan Registration state
  const [contactMode, setContactMode] = useState("walkthrough"); // "walkthrough" | "register"
  const [selectedPlanId, setSelectedPlanId] = useState("growth");
  const [orgName, setOrgName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [deptCount, setDeptCount] = useState("2-3");
  const [prefDepartments, setPrefDepartments] = useState("5");
  const [prefStudents, setPrefStudents] = useState("3000");
  const [prefGroups, setPrefGroups] = useState("200");
  const [prefLibrary, setPrefLibrary] = useState("1000");
  const [prefDawarat, setPrefDawarat] = useState("40");
  const [prefSharing, setPrefSharing] = useState("global");
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  // School Plan Registration form fields
  const [regFirstName, setRegFirstName] = useState("");
  const [regLastName, setRegLastName] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regPasswordConfirm, setRegPasswordConfirm] = useState("");
  const [regBillingCycle, setRegBillingCycle] = useState("yearly");
  const [regNotes, setRegNotes] = useState("");
  const [regError, setRegError] = useState("");
  const [regFieldErrors, setRegFieldErrors] = useState({});
  const [regSubmitting, setRegSubmitting] = useState(false);
  const [registeredResult, setRegisteredResult] = useState(null);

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
      : selectedPlanId === "elearn"
        ? `${t("tierELearnName", { defaultValue: "E-Learn Smart" })} (${cycleLabel})`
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
        included: [
          t("tier1Feature1"),
          t("tier1Feature2"),
          t("tier1Feature3"),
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
        included: [
          t("tier2Feature1"),
          t("tier2Feature2"),
          t("tier2Feature3"),
        ],
        cta: t("tier2Cta"),
      },
      {
        id: "elearn",
        name: t("tierELearnName", { defaultValue: "E-Learn Smart" }),
        audience: t("tierELearnAudience", {
          defaultValue: "Digital campus with Real-Time Whiteboard, WebRTC Conferencing & Step Courses",
        }),
        monthlyDzd: 44000,
        annualDzd: 35200,
        monthlyUsd: 249,
        annualUsd: 199,
        limits: {
          scope: t("tier2Schools"),
          departments: t("tier2Depts"),
          students: t("tier2Students"),
          groups: t("tier2Groups"),
          library: t("tier2Library"),
          dawarat: t("tierELearnAddonLabel", { defaultValue: "E-Learn Included" }),
        },
        included: [
          t("tierELearnFeature1", { defaultValue: "Miro-style collaborative whiteboard + live cursors" }),
          t("tierELearnFeature2", { defaultValue: "WebRTC live classrooms with screen share & host lock" }),
          t("tierELearnFeature3", { defaultValue: "Udemy-style Markdown/Slides/Video courses + resume" }),
        ],
        cta: t("tierELearnCta", { defaultValue: "Request E-Learn Plan" }),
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
        included: [
          t("tier3Feature1"),
          t("tier3Feature2"),
          t("tier3Feature3"),
        ],
        cta: t("tier3Cta"),
      },
    ],
    [t]
  );

  const portalCards = useMemo(() => {
    if (publicSchools.length > 0) {
      return publicSchools.map((school, idx) => ({
        key: school.id || school.slug,
        title: school.name,
        lead: school.plan ? `${translatePlan(school.plan)} · /s/${school.slug}` : `/s/${school.slug}`,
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

  const comparisonRows = useMemo(
    () => [
      { metric: t("departmentsLabel"), single: t("tier1Depts"), complex: t("tier2Depts"), enterprise: t("tier3Depts") },
      { metric: t("kpiActiveStudents"), single: t("tier1Students"), complex: t("tier2Students"), enterprise: t("matrixCustomLimit") },
      { metric: t("matrixGroupsCohorts"), single: t("tier1Groups"), complex: t("tier2Groups"), enterprise: t("matrixCustomLimit") },
      { metric: t("libraryProductsLabel"), single: t("tier1Library"), complex: t("tier2Library"), enterprise: t("matrixCustomCatalog") },
      { metric: t("dawaratEventsLabel"), single: t("tier1Dawarat"), complex: t("tier2Dawarat"), enterprise: t("matrixCustomVolume") },
      { metric: t("matrixFullModules"), single: t("matrixAllIncluded"), complex: t("matrixAllPerDept"), enterprise: t("matrixEnterpriseSla") },
    ],
    [t]
  );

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
      { value: "monthly", label: t("billingMonthly"), dataLabel: "landing-billing-monthly" },
      { value: "annual", label: t("billingAnnual"), dataLabel: "landing-billing-annual" },
    ],
    [t]
  );

  const currencyOptions = useMemo(
    () => [
      { value: "DZD", label: t("currencyDzd"), dataLabel: "landing-currency-dzd" },
      { value: "USD", label: "USD", dataLabel: "landing-currency-usd" },
    ],
    [t]
  );

  const formatPrice = (dzd, usd) =>
    currency === "DZD" ? formatCurrency(dzd, "DZD") : formatCurrency(usd, "USD");

  const pickPlan = (planId) => {
    setSelectedPlanId(planId);
    setRegBillingCycle(billing === "annual" ? "yearly" : "monthly");
    if (planId === "starter") setDeptCount("1");
    else if (planId === "growth" || planId === "elearn") setDeptCount("2-3");
    else setDeptCount("4+");
    setContactMode("register");
    setSubmitted(false);
    setRegisteredResult(null);
    document.getElementById("niro-contact")?.scrollIntoView({ behavior: "smooth" });
  };

  const handleSchoolRegisterSubmit = async (e) => {
    e.preventDefault();
    if (regSubmitting) return;
    setRegError("");
    setRegFieldErrors({});

    if (!orgName.trim() || orgName.trim().length < 2) {
      setRegError(t("enterSchoolNameError"));
      return;
    }
    if (!regFirstName.trim() || !regLastName.trim()) {
      setRegError(t("registerOwnerNameRequired", { defaultValue: "Please enter the school owner first and last name." }));
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setRegError(t("enterValidEmailError"));
      return;
    }
    if (phone.trim().length < 7) {
      setRegError(t("enterValidPhoneError"));
      return;
    }
    if (regPassword.length < 6) {
      setRegError(t("registerPasswordMinError", { defaultValue: "Password must be at least 6 characters." }));
      return;
    }
    if (regPassword !== regPasswordConfirm) {
      setRegError(t("registerPasswordMismatch", { defaultValue: "Passwords do not match." }));
      return;
    }

    const mappedPlan = selectedPlanId === "growth" ? "pro" : selectedPlanId;
    setRegSubmitting(true);
    try {
      const payload = {
        school_name: orgName.trim(),
        owner_firstname: regFirstName.trim(),
        owner_lastname: regLastName.trim(),
        email: email.trim(),
        phone: phone.trim(),
        password: regPassword,
        password_confirmation: regPasswordConfirm,
        plan: mappedPlan,
        billing_cycle: regBillingCycle,
        ...(mappedPlan === "enterprise"
          ? {
              max_departments: Math.max(1, Number(prefDepartments || 5)),
              max_students: Math.max(50, Number(prefStudents || 1000)),
              enterprise_preferences: {
                departments: Number(prefDepartments || 5),
                students: Number(prefStudents || 1000),
                groups: Number(prefGroups || 200),
                library_products: Number(prefLibrary || 1000),
                dawarat_per_year: Number(prefDawarat || 40),
                sharing: prefSharing,
              },
            }
          : {}),
        notes: regNotes.trim() || null,
      };
      const res = await registerPublicSchool(payload);
      setRegisteredResult(res);
      notifySuccess(t("schoolRegSubmittedToast", { defaultValue: "School registration submitted for Super Admin validation." }));
    } catch (err) {
      const { message, fieldErrors } = extractApiErrors(err);
      setRegError(message || t("walkthroughSubmitError"));
      setRegFieldErrors(fieldErrors || {});
      notifyError(message || t("walkthroughSubmitError"));
    } finally {
      setRegSubmitting(false);
    }
  };

  const handleLeadSubmit = async (e) => {
    e.preventDefault();
    if (!orgName.trim()) {
      setFormError(t("enterSchoolNameError"));
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setFormError(t("enterValidEmailError"));
      return;
    }
    if (phone.trim().length < 7) {
      setFormError(t("enterValidPhoneError"));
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
      notifySuccess(`${t("walkthroughSuccessTitle")} ${orgName.trim()}`);
    } catch (err) {
      const { message } = extractApiErrors(err);
      setFormError(message || t("walkthroughSubmitError"));
      notifyError(message || t("walkthroughSubmitError"));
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
                    <div className="flex flex-wrap items-center gap-3">
                      <a
                        href="#niro-contact"
                        data-label="hero-register-school-cta"
                        onClick={() => setContactMode("register")}
                        className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-primary bg-primary px-6 text-sm font-medium leading-none text-on-primary whitespace-nowrap transition-[border-radius,background-color] hover:border-primary-hover hover:bg-primary-hover active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                      >
                        <span>{t("registerYourSchoolCta", { defaultValue: "Register Your School" })}</span>
                        <ArrowRight className="h-4 w-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
                      </a>
                      <a
                        href="#niro-contact"
                        data-label="hero-walkthrough-cta"
                        onClick={() => setContactMode("walkthrough")}
                        className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-md-outline-variant bg-md-surface-lowest px-5 text-sm font-medium leading-none text-foreground whitespace-nowrap transition-[border-radius,background-color] hover:bg-md-surface-high active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                      >
                        <span>{t("heroPrimaryCta")}</span>
                      </a>
                    </div>
                  )}
                  <a
                    href="#niro-plans"
                    data-label="hero-plans-cta"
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
                  ariaLabel={t("currencyLabel")}
                  mono
                />
              </div>
            </div>

            <div className="grid grid-cols-1 items-stretch gap-6 md:grid-cols-2 xl:grid-cols-4">
              {schoolTiers.map((tier) => {
                const dzd = billing === "annual" ? tier.annualDzd : tier.monthlyDzd;
                const usd = billing === "annual" ? tier.annualUsd : tier.monthlyUsd;
                return (
                  <div
                    key={tier.id}
                    data-label={`landing-plan-card-${tier.id}`}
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
                      dataLabel={`landing-plan-cta-${tier.id}`}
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

            <div className="space-y-3 lg:col-span-7">
              <div
                role="tablist"
                aria-label={t("onboardingModeLabel", { defaultValue: "Onboarding Mode" })}
                className="inline-flex max-w-full flex-wrap items-center gap-1 rounded-2xl border border-md-outline-variant bg-md-surface-lowest p-1 sm:rounded-full"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={contactMode === "walkthrough"}
                  data-label="contact-mode-walkthrough"
                  onClick={() => setContactMode("walkthrough")}
                  className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                    contactMode === "walkthrough"
                      ? "bg-md-secondary-container text-md-on-secondary-container"
                      : "text-muted hover:text-foreground"
                  }`}
                >
                  {t("walkthroughFormTitle")}
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={contactMode === "register"}
                  data-label="contact-mode-register"
                  onClick={() => setContactMode("register")}
                  className={`rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                    contactMode === "register"
                      ? "bg-primary text-on-primary"
                      : "text-muted hover:text-foreground"
                  }`}
                >
                  {t("registerYourSchoolCta", { defaultValue: "Register Your School" })}
                </button>
              </div>

              {contactMode === "register" ? (
                <form
                  onSubmit={handleSchoolRegisterSubmit}
                  noValidate
                  data-label="register-school-form"
                  className="space-y-4 rounded-[28px] border border-md-outline-variant bg-md-surface-lowest p-7 text-xs sm:p-8"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-md-outline-variant pb-3">
                    <span className="text-lg font-semibold text-foreground">
                      {t("registerYourSchoolTitle", { defaultValue: "Register School & Admin Account" })}
                    </span>
                    <StatusBadge tone="primary">{selectedPlanLabel}</StatusBadge>
                  </div>

                  {registeredResult ? (
                    <div className="space-y-4 py-3" data-label="register-school-success">
                      <div className="flex items-start gap-3 rounded-[20px] border border-emerald-500/30 bg-emerald-500/10 p-4 text-emerald-900 dark:text-emerald-200">
                        <Check className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-sm">
                              {registeredResult.school?.name || orgName}
                            </span>
                            <StatusBadge tone="warning">
                              {t("pendingValidationBadge", { defaultValue: "Pending Super Admin Validation" })}
                            </StatusBadge>
                          </div>
                          <p className="text-xs opacity-90">
                            {t("registerSchoolPendingBody", {
                              defaultValue:
                                "Your school workspace (/{{slug}}) and owner account ({{email}}) are created and awaiting Niro Super Admin approval before sign-in is enabled.",
                              slug: registeredResult.school?.slug || "",
                              email: registeredResult.owner?.email || email,
                            })}
                          </p>
                          <div className="font-mono text-[11px] opacity-80">
                            Plan: {registeredResult.school?.plan} · Cycle: {registeredResult.school?.billing_cycle}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <ActionButton
                          type="button"
                          variant="secondary"
                          size="md"
                          dataLabel="register-school-another"
                          onClick={() => {
                            setRegisteredResult(null);
                            setOrgName("");
                            setRegFirstName("");
                            setRegLastName("");
                            setEmail("");
                            setPhone("");
                            setRegPassword("");
                            setRegPasswordConfirm("");
                            setRegNotes("");
                          }}
                        >
                          {t("registerAnotherSchool", { defaultValue: "Register Another School" })}
                        </ActionButton>
                        <Link
                          to="/login"
                          data-label="register-school-login-link"
                          className="inline-flex h-10 items-center justify-center rounded-full border border-md-outline-variant bg-md-surface-low px-5 text-xs font-semibold text-foreground hover:bg-md-surface-high"
                        >
                          {t("goToLogin", { defaultValue: "Go to Sign In" })}
                        </Link>
                      </div>
                    </div>
                  ) : (
                    <>
                      <FormErrorBanner message={regError} className="text-xs" />

                      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                        <label className="space-y-1.5 sm:col-span-2">
                          <span className="block text-xs font-medium text-foreground">
                            {t("walkthroughOrgLabel")} *
                          </span>
                          <input
                            required
                            data-label="register-school-name"
                            value={orgName}
                            onChange={(e) => setOrgName(e.target.value)}
                            placeholder={t("walkthroughOrgPlaceholder")}
                            className="h-10 w-full rounded-xl border border-md-outline-variant bg-md-surface-low px-3.5 text-sm text-foreground focus:border-primary focus:bg-md-surface-lowest focus:ring-2 focus:ring-primary/20 focus:outline-none"
                          />
                        </label>

                        <label className="space-y-1.5">
                          <span className="block text-xs font-medium text-foreground">
                            {t("ownerFirstName", { defaultValue: "Owner First Name" })} *
                          </span>
                          <input
                            required
                            data-label="register-owner-firstname"
                            value={regFirstName}
                            onChange={(e) => setRegFirstName(e.target.value)}
                            placeholder="Karim"
                            className="h-10 w-full rounded-xl border border-md-outline-variant bg-md-surface-low px-3.5 text-sm text-foreground focus:border-primary focus:bg-md-surface-lowest focus:ring-2 focus:ring-primary/20 focus:outline-none"
                          />
                        </label>

                        <label className="space-y-1.5">
                          <span className="block text-xs font-medium text-foreground">
                            {t("ownerLastName", { defaultValue: "Owner Last Name" })} *
                          </span>
                          <input
                            required
                            data-label="register-owner-lastname"
                            value={regLastName}
                            onChange={(e) => setRegLastName(e.target.value)}
                            placeholder="Benali"
                            className="h-10 w-full rounded-xl border border-md-outline-variant bg-md-surface-low px-3.5 text-sm text-foreground focus:border-primary focus:bg-md-surface-lowest focus:ring-2 focus:ring-primary/20 focus:outline-none"
                          />
                        </label>

                        <label className="space-y-1.5">
                          <span className="block text-xs font-medium text-foreground">
                            {t("walkthroughEmailLabel")} *
                          </span>
                          <input
                            required
                            type="email"
                            data-label="register-school-email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder={t("walkthroughEmailPlaceholder")}
                            className="h-10 w-full rounded-xl border border-md-outline-variant bg-md-surface-low px-3.5 text-sm text-foreground focus:border-primary focus:bg-md-surface-lowest focus:ring-2 focus:ring-primary/20 focus:outline-none"
                          />
                          <FieldError error={regFieldErrors?.email} />
                        </label>

                        <label className="space-y-1.5">
                          <span className="block text-xs font-medium text-foreground">
                            {t("walkthroughPhoneLabel")} *
                          </span>
                          <input
                            required
                            data-label="register-school-phone"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            placeholder="+213 550 00 00 00"
                            className="font-mono-num h-10 w-full rounded-xl border border-md-outline-variant bg-md-surface-low px-3.5 text-sm text-foreground focus:border-primary focus:bg-md-surface-lowest focus:ring-2 focus:ring-primary/20 focus:outline-none"
                          />
                        </label>

                        <label className="space-y-1.5">
                          <span className="block text-xs font-medium text-foreground">
                            {t("password", { defaultValue: "Password" })} *
                          </span>
                          <input
                            required
                            type="password"
                            data-label="register-school-password"
                            value={regPassword}
                            onChange={(e) => setRegPassword(e.target.value)}
                            placeholder="••••••••"
                            className="h-10 w-full rounded-xl border border-md-outline-variant bg-md-surface-low px-3.5 text-sm text-foreground focus:border-primary focus:bg-md-surface-lowest focus:ring-2 focus:ring-primary/20 focus:outline-none"
                          />
                        </label>

                        <label className="space-y-1.5">
                          <span className="block text-xs font-medium text-foreground">
                            {t("confirmPassword", { defaultValue: "Confirm Password" })} *
                          </span>
                          <input
                            required
                            type="password"
                            data-label="register-school-password-confirm"
                            value={regPasswordConfirm}
                            onChange={(e) => setRegPasswordConfirm(e.target.value)}
                            placeholder="••••••••"
                            className="h-10 w-full rounded-xl border border-md-outline-variant bg-md-surface-low px-3.5 text-sm text-foreground focus:border-primary focus:bg-md-surface-lowest focus:ring-2 focus:ring-primary/20 focus:outline-none"
                          />
                        </label>

                        <label className="space-y-1.5">
                          <span className="block text-xs font-medium text-foreground">
                            {t("planSelectorLabel")}
                          </span>
                          <select
                            data-label="register-school-plan"
                            value={selectedPlanId}
                            onChange={(e) => setSelectedPlanId(e.target.value)}
                            className="h-10 w-full rounded-xl border border-md-outline-variant bg-md-surface-low px-3.5 text-sm text-foreground focus:border-primary focus:bg-md-surface-lowest focus:ring-2 focus:ring-primary/20 focus:outline-none"
                          >
                            <option value="starter">{t("tier1Name")}</option>
                            <option value="growth">{t("tier2Name")}</option>
                            <option value="elearn">{t("tierELearnName", { defaultValue: "E-Learn Smart" })}</option>
                            <option value="enterprise">
                              {t("tier3Name")} ({t("customPriceLabel")})
                            </option>
                          </select>
                        </label>

                        <label className="space-y-1.5">
                          <span className="block text-xs font-medium text-foreground">
                            {t("billingCycle", { defaultValue: "Billing Cycle" })}
                          </span>
                          <select
                            data-label="register-school-cycle"
                            value={regBillingCycle}
                            onChange={(e) => setRegBillingCycle(e.target.value)}
                            className="h-10 w-full rounded-xl border border-md-outline-variant bg-md-surface-low px-3.5 text-sm text-foreground focus:border-primary focus:bg-md-surface-lowest focus:ring-2 focus:ring-primary/20 focus:outline-none"
                          >
                            <option value="monthly">{t("billingMonthly")}</option>
                            <option value="yearly">{t("billingAnnual")}</option>
                          </select>
                        </label>
                      </div>

                      {selectedPlanId === "enterprise" ? (
                        <div className="space-y-3 rounded-[20px] border border-md-outline-variant bg-md-surface-low p-4">
                          <div className="text-sm font-semibold text-foreground">{t("customPrefsTitle")}</div>
                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <label className="space-y-1">
                              <span className="block text-xs font-medium text-foreground">{t("prefDepartmentsLabel")}</span>
                              <input
                                type="number"
                                min={1}
                                data-label="register-pref-departments"
                                value={prefDepartments}
                                onChange={(e) => setPrefDepartments(e.target.value)}
                                className="font-mono-num h-9 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 text-sm"
                              />
                            </label>
                            <label className="space-y-1">
                              <span className="block text-xs font-medium text-foreground">{t("prefStudentsLabel")}</span>
                              <input
                                type="number"
                                min={50}
                                data-label="register-pref-students"
                                value={prefStudents}
                                onChange={(e) => setPrefStudents(e.target.value)}
                                className="font-mono-num h-9 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 text-sm"
                              />
                            </label>
                          </div>
                        </div>
                      ) : null}

                      <label className="block space-y-1.5">
                        <span className="block text-xs font-medium text-foreground">
                          {t("notes", { defaultValue: "Additional Notes" })}
                        </span>
                        <input
                          data-label="register-school-notes"
                          value={regNotes}
                          onChange={(e) => setRegNotes(e.target.value)}
                          placeholder={t("registerNotesPlaceholder", { defaultValue: "Campuses, branches, or preferred activation date..." })}
                          className="h-10 w-full rounded-xl border border-md-outline-variant bg-md-surface-low px-3.5 text-sm text-foreground"
                        />
                      </label>

                      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                        <span className="text-xs text-muted">
                          {t("registerReviewFootnote", { defaultValue: "Super Admin reviews and activates your workspace." })}
                        </span>
                        <ActionButton
                          type="submit"
                          variant="primary"
                          size="lg"
                          dataLabel="register-school-submit"
                          loading={regSubmitting}
                          loadingText={t("walkthroughSending")}
                        >
                          {t("submitSchoolRegistration", { defaultValue: "Submit School Registration" })}
                        </ActionButton>
                      </div>
                    </>
                  )}
                </form>
              ) : (
                <form
                  onSubmit={handleLeadSubmit}
                  noValidate
                  data-label="walkthrough-form"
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
                          data-label="walkthrough-org-name"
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
                          data-label="walkthrough-email"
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
                          data-label="walkthrough-phone"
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
                          data-label="walkthrough-plan"
                          value={selectedPlanId}
                          onChange={(e) => setSelectedPlanId(e.target.value)}
                          className="h-10 w-full rounded-xl border border-md-outline-variant bg-md-surface-low px-3.5 text-sm text-foreground transition-colors focus:border-primary focus:bg-md-surface-lowest focus:ring-2 focus:ring-primary/20 focus:outline-none"
                        >
                          <option value="starter">{t("tier1Name")}</option>
                          <option value="growth">{t("tier2Name")}</option>
                          <option value="elearn">{t("tierELearnName", { defaultValue: "E-Learn Smart" })}</option>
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
                            data-label="walkthrough-dept-count"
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
                              data-label="walkthrough-pref-departments"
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
                              data-label="walkthrough-pref-students"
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
                              data-label="walkthrough-pref-groups"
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
                              data-label="walkthrough-pref-library"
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
                              data-label="walkthrough-pref-dawarat"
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
                              data-label="walkthrough-pref-sharing"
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
                        dataLabel="walkthrough-submit"
                        loading={submitting}
                        loadingText={t("walkthroughSending")}
                      >
                        {t("walkthroughSubmit")}
                      </ActionButton>
                    </div>
                  </>
                )}
              </form>
              )}
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
