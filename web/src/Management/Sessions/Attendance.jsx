import { useState } from "react";
import { useAtom } from "jotai";
import { groupsPresenceSheetsAtom } from "@/config/atoms.js";
import { PresenceSheet } from "./PresenceSheet";
import { PresenceForm } from "./PresenceForm";
import FormModal from "@/Components/Dropdowns/FormModal";
import {
  ActionButton,
  CardGridSkeleton,
  FormErrorBanner,
  SafeBoundary,
} from "@/Components/Resilience";
import { usePresenceSheets } from "@/hooks/useSessions.js";

export function Attendance() {
  const [ids, setIds] = useAtom(groupsPresenceSheetsAtom);
  const [form, setForm] = useState(false);

  const { presences, isLoading, error, reload: getPresences } = usePresenceSheets(ids, "");

  return (
    <SafeBoundary title="Unable to load attendance" onReset={getPresences}>
      {form && (
        <FormModal hide={() => setForm(false)} title="Presence Sessions">
          <PresenceForm presences={presences} setIds={setIds} ids={ids} />
        </FormModal>
      )}

      <div className="flex flex-col gap-4 w-full">
        <div className="flex w-full sm:w-1/2 flex-row items-center gap-4">
          <button
            type="button"
            aria-label="Create presence sheet"
            className="my-2 py-2 px-4 text-foreground bg-surface border border-border rounded-lg shadow w-fit ease-linear transition-all duration-150 hover:bg-surface-elevated"
            onClick={(e) => {
              e.preventDefault();
              setForm(true);
            }}
          >
            <i className="fa-solid fa-add" />
          </button>
          <h4 className="font-bold text-foreground">Presence Sheets</h4>
        </div>
      </div>

      {error && (
        <div className="my-2 flex flex-col gap-2">
          <FormErrorBanner message={error} />
          <div>
            <ActionButton variant="secondary" onClick={getPresences}>
              Retry
            </ActionButton>
          </div>
        </div>
      )}

      <div className="w-full flex flex-col">
        {isLoading ? (
          <CardGridSkeleton count={3} />
        ) : presences.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border bg-canvas/40 py-8 text-center text-sm text-muted">
            No presence sheets selected. Click + to load or create a presence sheet.
          </p>
        ) : (
          <div className="w-full md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5 grid-cols-1 grid gap-4">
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
    </SafeBoundary>
  );
}
