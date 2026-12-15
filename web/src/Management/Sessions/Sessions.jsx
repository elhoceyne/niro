import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Calendar, SquarePen } from "lucide-react";
import { ProgramCalendar } from "./ProgramCalendar";
import { ProgramEditing } from "./ProgramEditing";
import { CalendarSkeleton, SafeBoundary } from "@/Components/Resilience";
import { SegmentedTabs } from "@/Components/UI/Primitives";

export function Sessions() {
  const { t } = useTranslation();
  const [editing, setEditing] = useState(false);

  const sessionTabs = useMemo(
    () => [
      { id: "view", dataLabel: "sessions-tab-view", label: t("sessionsTabView"), icon: Calendar },
      { id: "edit", dataLabel: "sessions-tab-edit", label: t("sessionsTabEdit"), icon: SquarePen },
    ],
    [t],
  );

  return (
    <div className="flex w-full flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h4 className="font-display text-lg font-semibold text-foreground">
          {t("navSessions")}
        </h4>
        <SegmentedTabs
          items={sessionTabs}
          activeId={editing ? "edit" : "view"}
          onChange={(id) => setEditing(id === "edit")}
        />
      </div>

      <SafeBoundary
        variant="section"
        title={t("sessionsLoadError")}
        fallback={<CalendarSkeleton />}
      >
        {editing ? <ProgramEditing /> : <ProgramCalendar />}
      </SafeBoundary>
    </div>
  );
}
