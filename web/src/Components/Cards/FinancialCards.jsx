import { lazy, useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { CardLink } from "./CardLink";
import {
  ActionButton,
  CardGridSkeleton,
  FormErrorBanner,
  SafeBoundary,
  SectionLoader,
} from "@/Components/Resilience";
import { useDashboardStats } from "@/hooks/useStats.js";
import { X } from "lucide-react";

const lazyNamed = (loader, exportName) =>
  lazy(() => loader().then((m) => ({ default: m[exportName] ?? m.default })));

const MODAL_COMPONENTS = {
  financials: lazyNamed(() => import("@/Management/Financials/Financials"), "Financials"),
  levels: lazyNamed(() => import("@/Management/Levels/CardLevels"), "CardLevels"),
  Exams: lazyNamed(() => import("@/Management/Exams/Exams"), "Exams"),
  users: lazyNamed(() => import("@/Management/Users/Users/CardUsers"), "CardUsers"),
  students: lazyNamed(() => import("@/Management/Users/Students/CardStudents"), "CardStudents"),
  parents: lazyNamed(() => import("@/Management/Users/Parents/CardParents"), "CardParents"),
  teachers: lazyNamed(() => import("@/Management/Users/Teachers/CardTeachers"), "CardTeachers"),
  groups: lazyNamed(() => import("@/Management/Groups/CardGroups"), "CardGroups"),
  sessions: lazyNamed(() => import("@/Management/Sessions/Sessions"), "Sessions"),
  news: lazyNamed(() => import("@/Pages/News/Posts"), "Posts"),
  attendance: lazyNamed(() => import("@/Management/Sessions/Attendance"), "Attendance"),
  library: lazyNamed(() => import("@/Pages/Library/Library"), "Library"),
};

export function FinancialCards() {
  const { t } = useTranslation();
  const [modalIsOpen, setModalIsOpen] = useState(false);
  const [title, setTitle] = useState("financials");
  const { stats, isLoading, error, reload } = useDashboardStats();

  const open = (t) => {
    setTitle(t);
    setModalIsOpen(true);
  };

  const close = useCallback(() => {
    reload();
    setModalIsOpen(false);
  }, [reload]);

  useEffect(() => {
    if (!modalIsOpen) return;
    const onKeyDown = (event) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalIsOpen, close]);

  const ActiveModal = MODAL_COMPONENTS[title] || null;

  return (
    <>
      {modalIsOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={title}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 px-4 backdrop-blur-xs sm:px-10"
          onClick={(event) => {
            if (event.currentTarget === event.target) close();
          }}
        >
          <div className="flex h-[calc(100vh-3rem)] w-full max-w-7xl flex-col overflow-hidden rounded-lg border border-border bg-surface text-foreground shadow-2xl">
            <div className="flex items-center justify-between border-b border-border bg-canvas/70 px-5 py-3.5">
              <h6 className="font-display text-sm font-semibold capitalize text-foreground">
                {title}
              </h6>
              <button
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-surface-elevated hover:text-foreground"
                type="button"
                aria-label={t("close")}
                onClick={close}
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-auto p-5">
              <SafeBoundary
                variant="section"
                title={`Unable to load ${title}`}
                fallback={<SectionLoader label={`Loading ${title}...`} />}
                resetKeys={[title, modalIsOpen]}
              >
                {ActiveModal ? <ActiveModal /> : null}
              </SafeBoundary>
            </div>
          </div>
        </div>
      ) : null}

      <div className="flex flex-col gap-4">
        {error && !isLoading ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-danger/30 bg-danger/10 p-4">
            <FormErrorBanner message={error} className="border-0 bg-transparent p-0" />
            <ActionButton variant="secondary" onClick={reload}>
              {t("retry")}
            </ActionButton>
          </div>
        ) : null}

        {isLoading ? (
          <CardGridSkeleton count={4} />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <button type="button" className="text-start" onClick={() => open("financials")}>
              <CardLink
                statSubtitle={t("kpiFinancialBalance")}
                statTitle={stats.financials}
                statIconName="fa-solid fa-hand-holding-dollar"
              />
            </button>
            <button type="button" className="text-start" onClick={() => open("students")}>
              <CardLink
                statSubtitle={t("kpiActiveStudents")}
                statTitle={stats.students}
                statIconName="fa-solid fa-users"
              />
            </button>
            <button type="button" className="text-start" onClick={() => open("teachers")}>
              <CardLink
                statSubtitle={t("navTeachers")}
                statTitle={stats.teachers}
                statIconName="fa-solid fa-chalkboard-user"
              />
            </button>
            <button type="button" className="text-start" onClick={() => open("groups")}>
              <CardLink
                statSubtitle={t("navGroups")}
                statTitle={stats.groups}
                statIconName="fa-solid fa-user-group"
              />
            </button>
          </div>
        )}
      </div>
    </>
  );
}
