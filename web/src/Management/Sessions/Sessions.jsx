import { useState } from "react";
import { Calendar, SquarePen } from "lucide-react";
import { ProgramCalendar } from "./ProgramCalendar";
import { ProgramEditing } from "./ProgramEditing";
import { CalendarSkeleton, SafeBoundary } from "@/Components/Resilience";
import { SegmentedTabs } from "@/Components/UI/Primitives";

const SESSION_TABS = [
  { id: "view", label: "View sessions", icon: Calendar },
  { id: "edit", label: "Edit sessions", icon: SquarePen },
];

export function Sessions() {
  const [editing, setEditing] = useState(false);
  return (
    <div className="flex w-full flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h4 className="font-display text-lg font-semibold text-foreground">Sessions</h4>
        <SegmentedTabs
          items={SESSION_TABS}
          activeId={editing ? "edit" : "view"}
          onChange={(id) => setEditing(id === "edit")}
        />
      </div>

      <SafeBoundary
        variant="section"
        title="Unable to load sessions"
        fallback={<CalendarSkeleton />}
      >
        {editing ? <ProgramEditing /> : <ProgramCalendar />}
      </SafeBoundary>
    </div>
  );
}
