import { useState } from "react";
import { ProgramCalendar } from "./ProgramCalendar";
import { ProgramEditing } from "./ProgramEditing";
import { CalendarSkeleton, SafeBoundary } from "@/Components/Resilience";

export function Sessions() {
  const [editing, setEditing] = useState(false);
  return (
    <>
      <div className="flex justify-between items-center">
        <h4 className="font-semibold">Sessions</h4>
        <div className="flex flex-row gap-4">
          <button
            type="button"
            className={
              editing
                ? "ease-linear transition-all duration-150 text-black font-bold uppercase"
                : "text-foreground ease-linear transition-all duration-150 font-bold uppercase"
            }
            onClick={() => setEditing(true)}
          >
            Edit Sessions
          </button>
          <button
            type="button"
            className={
              editing
                ? "text-foreground ease-linear transition-all duration-150 font-bold uppercase"
                : "text-black ease-linear transition-all duration-150 font-bold uppercase"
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
