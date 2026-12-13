import { useState } from "react";
import { ProgramCalendar } from "./ProgramCalendar";
import { ProgramEditing } from "./ProgramEditing";
import { CalendarSkeleton, SafeBoundary } from "@/Components/Resilience";

export function Sessions() {
  const [editing, setEditing] = useState(false);
  return (
    <>
      <div className="flex flex-wrap justify-between items-center gap-2">
        <h4 className="font-semibold text-foreground">Sessions</h4>
        <div className="flex flex-row flex-wrap gap-2">
          <button
            type="button"
            className={
              editing
                ? "rounded-md bg-primary px-3 py-1.5 text-xs font-bold uppercase text-on-primary transition-all duration-150"
                : "rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-bold uppercase text-foreground transition-all duration-150 hover:bg-surface-elevated"
            }
            onClick={() => setEditing(true)}
          >
            Edit Sessions
          </button>
          <button
            type="button"
            className={
              !editing
                ? "rounded-md bg-primary px-3 py-1.5 text-xs font-bold uppercase text-on-primary transition-all duration-150"
                : "rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-bold uppercase text-foreground transition-all duration-150 hover:bg-surface-elevated"
            }
            onClick={() => setEditing(false)}
          >
            View Sessions
          </button>
        </div>
      </div>

      <SafeBoundary variant="section" fallback={<CalendarSkeleton />}>
        {editing ? <ProgramEditing /> : <ProgramCalendar />}
      </SafeBoundary>
    </>
  );
}
