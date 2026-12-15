import { lazy, useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { CardLink } from "./CardLink";
import {
  ActionButton,
  CardGridSkeleton,
  FormErrorBanner,
  SafeBoundary,
  SectionLoader,
} from "@/Components/Resilience";
import { Dialog } from "@/Components/UI/Dialog";
import { useDashboardStats } from "@/hooks/useStats.js";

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

const SUMMARY_CARDS = [
  {
    key: "financials",
    subtitleKey: "kpiFinancialBalance",
    statKey: "financials",
    iconName: "fa-solid fa-hand-holding-dollar",
  },
  {
    key: "students",
    subtitleKey: "kpiActiveStudents",
    statKey: "students",
    iconName: "fa-solid fa-users",
  },
  {
    key: "teachers",
    subtitleKey: "navTeachers",
    statKey: "teachers",
    iconName: "fa-solid fa-chalkboard-user",
  },
  {
    key: "groups",
    subtitleKey: "navGroups",
    statKey: "groups",
    iconName: "fa-solid fa-user-group",
  },
];

export function FinancialCards() {
  const { t } = useTranslation();
  const [modalIsOpen, setModalIsOpen] = useState(false);
  const [title, setTitle] = useState("financials");
  const { stats, isLoading, error, reload } = useDashboardStats();

  const open = (moduleKey) => {
    setTitle(moduleKey);
    setModalIsOpen(true);
  };

  const close = useCallback(() => {
    reload();
    setModalIsOpen(false);
  }, [reload]);

  const activeCard = SUMMARY_CARDS.find((card) => card.key === title);
  const dialogTitle = activeCard ? t(activeCard.subtitleKey) : title;
  const ActiveModal = MODAL_COMPONENTS[title] || null;

  return (
    <>
      <Dialog
        open={modalIsOpen}
        onClose={close}
        title={dialogTitle}
        size="full"
        fixedHeight
        closeLabel={t("close")}
      >
        <SafeBoundary
          variant="section"
          title={t("unableToLoadModule", { module: dialogTitle })}
          fallback={<SectionLoader label={t("loadingModule", { module: dialogTitle })} />}
          resetKeys={[title, modalIsOpen]}
        >
          {ActiveModal ? <ActiveModal /> : null}
        </SafeBoundary>
      </Dialog>

      <div className="flex flex-col gap-4">
        {error && !isLoading ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-danger/30 bg-danger/10 p-4">
            <FormErrorBanner message={error} className="border-0 bg-transparent p-0" />
            <ActionButton variant="secondary" size="sm" onClick={reload}>
              {t("retry")}
            </ActionButton>
          </div>
        ) : null}

        {isLoading ? (
          <CardGridSkeleton count={4} columns={4} />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {SUMMARY_CARDS.map((card) => (
              <CardLink
                key={card.key}
                onClick={() => open(card.key)}
                statSubtitle={t(card.subtitleKey)}
                statTitle={stats[card.statKey]}
                statIconName={card.iconName}
              />
            ))}
          </div>
        )}
      </div>
    </>
  );
}
