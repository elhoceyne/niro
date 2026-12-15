import React, { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  BookOpen,
  GraduationCap,
  Layers,
  Ticket,
  Video,
  Wallet,
} from "lucide-react";
import {
  CardGridSkeleton,
  FormErrorBanner,
  SafeBoundary,
} from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import {
  SectionHeader,
  SegmentedTabs,
  StatusBadge,
} from "@/Components/UI/Primitives";
import { extractApiErrors } from "@/config/axios.js";
import { fetchMyCrossSchoolPortal } from "@/services/niroPlatform.js";
import { formatCurrency, translateMonth, translateStatus } from "@/utils/i18nDynamic.js";

export function MyPortal() {
  const { t } = useTranslation();
  const [data, setData] = useState(null);
  const [activeTab, setActiveTab] = useState("groups");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const res = await fetchMyCrossSchoolPortal();
      setData(res);
    } catch (err) {
      setError(extractApiErrors(err).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const wallets = data?.wallets || [];
  const groups = data?.groups || [];
  const checkouts = data?.checkouts || [];
  const libraryOrders = data?.library_orders || [];
  const dawaratTickets = data?.dawarat_tickets || [];
  const elearnCourses = data?.elearn_courses || [];

  const tabs = [
    { id: "groups", label: `${t("groups", { defaultValue: "Groups & Debt" })} (${groups.length})`, icon: Layers, dataLabel: "my-portal-tab-groups" },
    { id: "library", label: `${t("libraryOrders", { defaultValue: "Library Orders" })} (${libraryOrders.length})`, icon: BookOpen, dataLabel: "my-portal-tab-library" },
    { id: "dawarat", label: `${t("dawaratTickets", { defaultValue: "Dawarat Tickets" })} (${dawaratTickets.length})`, icon: Ticket, dataLabel: "my-portal-tab-dawarat" },
    { id: "elearn", label: `${t("elearnCourses", { defaultValue: "E-Learn Courses" })} (${elearnCourses.length})`, icon: Video, dataLabel: "my-portal-tab-elearn" },
  ];

  return (
    <SafeBoundary variant="section" onReset={load}>
      <div className="mx-auto w-full max-w-6xl space-y-6 p-4 md:p-6" data-label="my-portal-page">
        <SectionHeader
          title={t("myPortalTitle", { defaultValue: "My Learning & Orders Portal" })}
          description={t("myPortalDesc", {
            defaultValue: "View your school enrollments, wallets, library orders, dawarat event tickets, and e-learn progress across all schools.",
          })}
        />

        {error && <FormErrorBanner message={error} />}

        {wallets.length > 0 && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {wallets.map((w) => (
              <div
                key={w.school_id}
                className="flex items-center justify-between rounded-2xl border border-md-outline-variant bg-md-surface-lowest px-4 py-3"
              >
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-md-primary-container text-md-on-primary-container">
                    <Wallet className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-foreground">{w.school_name}</div>
                    <div className="text-[11px] text-muted">{t("schoolWallet", { defaultValue: "School Wallet" })}</div>
                  </div>
                </div>
                <span className="font-mono-num text-sm font-bold text-foreground">
                  {formatCurrency(w.balance ?? 0, "DZD")}
                </span>
              </div>
            ))}
          </div>
        )}

        <SegmentedTabs items={tabs} activeId={activeTab} onChange={setActiveTab} />

        {loading ? (
          <CardGridSkeleton count={3} />
        ) : activeTab === "groups" ? (
          <div className="space-y-4">
            <DataTable
              dataLabel="my-portal-groups-table"
              data={groups}
              columns={[
                { key: "school_name", header: t("school", { defaultValue: "School" }), render: (g) => <StatusBadge tone="neutral">{g.school_name}</StatusBadge> },
                { key: "name", header: t("group", { defaultValue: "Group" }), render: (g) => <div><div className="font-semibold">{g.name}</div><div className="text-xs text-muted">{g.module} · {g.teacher_name}</div></div> },
                { key: "sessions", header: t("sessionsLeft", { defaultValue: "Sessions Left" }), mono: true, render: (g) => g.nb_session_left },
                { key: "debt", header: t("debt", { defaultValue: "Debt" }), mono: true, render: (g) => <StatusBadge tone={g.debt > 0 ? "danger" : "success"}>{g.debt > 0 ? formatCurrency(g.debt, "DZD") : translateStatus("paid")}</StatusBadge> },
              ]}
            />
            {checkouts.length > 0 && (
              <DataTable
                dataLabel="my-portal-checkouts-table"
                data={checkouts}
                columns={[
                  { key: "school_name", header: t("school", { defaultValue: "School" }), render: (c) => c.school_name },
                  { key: "group_name", header: t("group", { defaultValue: "Group" }), render: (c) => `${c.group_name} — ${translateMonth(c.month)}` },
                  { key: "paid_price", header: t("paid", { defaultValue: "Paid" }), mono: true, render: (c) => formatCurrency(c.paid_price, "DZD") },
                  { key: "remaining", header: t("remaining", { defaultValue: "Remaining" }), mono: true, render: (c) => formatCurrency(c.remaining, "DZD") },
                  { key: "status", header: t("status", { defaultValue: "Status" }), render: (c) => <StatusBadge tone={c.status === "paid" ? "success" : "warning"}>{translateStatus(c.status)}</StatusBadge> },
                ]}
              />
            )}
          </div>
        ) : activeTab === "library" ? (
          <DataTable
            dataLabel="my-portal-library-table"
            data={libraryOrders}
            columns={[
              { key: "school_name", header: t("school", { defaultValue: "Library / School" }), render: (o) => o.school_name },
              { key: "items_count", header: t("items", { defaultValue: "Items" }), mono: true, render: (o) => o.items_count },
              { key: "total", header: t("total", { defaultValue: "Total" }), mono: true, render: (o) => formatCurrency(o.total, "DZD") },
              { key: "status", header: t("status", { defaultValue: "Status" }), render: (o) => <StatusBadge tone={o.status === "paid" ? "success" : "warning"}>{translateStatus(o.status)}</StatusBadge> },
              { key: "created_at", header: t("date", { defaultValue: "Date" }), render: (o) => String(o.created_at || "").slice(0, 10) },
            ]}
          />
        ) : activeTab === "dawarat" ? (
          <DataTable
            dataLabel="my-portal-dawarat-table"
            data={dawaratTickets}
            columns={[
              { key: "school_name", header: t("school", { defaultValue: "School" }), render: (tk) => tk.school_name },
              { key: "dawarat_name", header: t("dawarat", { defaultValue: "Event / Dawarat" }), render: (tk) => tk.dawarat_name },
              { key: "seat_label", header: t("seat", { defaultValue: "Seat" }), render: (tk) => `${tk.section_name ? `${tk.section_name} · ` : ""}${tk.seat_label || "—"}` },
              { key: "price", header: t("price", { defaultValue: "Price" }), mono: true, render: (tk) => formatCurrency(tk.price, "DZD") },
              { key: "status", header: t("status", { defaultValue: "Status" }), render: (tk) => <StatusBadge tone={tk.status === "paid" ? "success" : "warning"}>{translateStatus(tk.status)}</StatusBadge> },
            ]}
          />
        ) : (
          <DataTable
            dataLabel="my-portal-elearn-table"
            data={elearnCourses}
            columns={[
              { key: "school_name", header: t("school", { defaultValue: "School" }), render: (c) => c.school_name },
              {
                key: "course_title",
                header: t("course", { defaultValue: "Course" }),
                render: (c) => (
                  <div className="flex items-center gap-2">
                    <GraduationCap className="h-4 w-4 text-primary" />
                    <span className="font-semibold">{c.course_title}</span>
                  </div>
                ),
              },
              { key: "progress_percent", header: t("progress", { defaultValue: "Progress" }), mono: true, render: (c) => `${Math.round(c.progress_percent ?? 0)}%` },
              { key: "status", header: t("status", { defaultValue: "Status" }), render: (c) => <StatusBadge tone={c.status === "completed" ? "success" : "primary"}>{translateStatus(c.status)}</StatusBadge> },
            ]}
          />
        )}
      </div>
    </SafeBoundary>
  );
}

export default MyPortal;
