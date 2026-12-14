import { useState } from "react";
import { useAtom } from "jotai";
import { groupsPresenceSheetsAtom } from "@/config/atoms.js";
import { PresenceSheet } from "./PresenceSheet";
import { PresenceForm } from "./PresenceForm";
import { Dialog } from "@/Components/UI/Dialog";
import {
  ActionButton,
  CardGridSkeleton,
  FormErrorBanner,
  SafeBoundary,
} from "@/Components/Resilience";
import { EmptyState } from "@/Components/UI/Primitives";
import { usePresenceSheets } from "@/hooks/useSessions.js";

export function Attendance() {
  const [ids, setIds] = useAtom(groupsPresenceSheetsAtom);
  const [form, setForm] = useState(false);

  const { presences, isLoading, error, reload: getPresences } = usePresenceSheets(ids, "");

  return (
    <SafeBoundary title="Unable to load attendance" onReset={getPresences}>
      <Dialog
        open={form}
        onClose={() => setForm(false)}
        title="Presence Sessions"
        subtitle="Select a session on the calendar to open or create its presence sheet."
        size="xl"
        fixedHeight
      >
        <PresenceForm presences={presences} setIds={setIds} ids={ids} />
      </Dialog>

      <div className="flex w-full flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h4 className="font-display text-lg font-semibold text-foreground">Presence Sheets</h4>
          <ActionButton
            type="button"
            variant="primary"
            size="sm"
            aria-label="Create presence sheet"
            onClick={() => setForm(true)}
          >
            <i className="fa-solid fa-plus text-xs" aria-hidden="true" />
            <span>New presence sheet</span>
          </ActionButton>
        </div>

        {error && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-danger/25 bg-danger/10 px-4 py-3">
            <FormErrorBanner message={error} className="flex-1 border-0 bg-transparent p-0" />
            <ActionButton variant="secondary" size="sm" onClick={getPresences}>
              Retry
            </ActionButton>
          </div>
        )}

        <div className="flex w-full flex-col">
          {isLoading && presences.length === 0 ? (
            <CardGridSkeleton count={3} columns={3} />
          ) : presences.length === 0 ? (
            <EmptyState
              title="No presence sheets selected"
              description="Open a session from the calendar to load or create a presence sheet."
              actionLabel="New presence sheet"
              onAction={() => setForm(true)}
            />
          ) : (
            <div className="grid w-full grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
              {presences.map((presence) => (
                <PresenceSheet
                  key={presence.id}
                  getPresences={getPresences}
                  presence={presence}
                  setIds={setIds}
                  ids={ids}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </SafeBoundary>
  );
}
