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
        <div className="w-1/2 flex flex-row items-center gap-4">
          <button
            type="button"
            className="my-2 py-2 px-4 placeholder-accent text-foreground bg-canvas rounded-lg shadow bg-surface w-fit ease-linear transition-all duration-150"
            onClick={(e) => {
              e.preventDefault();
              setForm(true);
            }}
          >
            <i className="fa-solid fa-add" />
          </button>
          <h4 className="font-bold">Presence Sheets</h4>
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
