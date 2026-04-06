import { useState } from "react";
import { useAtom } from "jotai";
import { groupsPresenceSheetsAtom } from "@/atoms.js";
import { PresenceSheet } from "./PresenceSheet.jsx";
import { PresenceForm } from "./PresenceForm.jsx";
import FormModal from "@/Components/Dropdowns/FormModal.jsx";
import { usePresenceSheets } from "@/hooks/useSessions.js";

export function Attendance() {
  const [ids, setIds] = useAtom(groupsPresenceSheetsAtom);
  const [form, setForm] = useState(false);
  const [search, setSearch] = useState("");

  const { presences, reload: getPresences } = usePresenceSheets(ids, search);

  return (
    <>
      {form && (
        <FormModal hide={() => setForm(false)} title="Presence Sessions">
          <PresenceForm presences={presences} setIds={setIds} ids={ids} />
        </FormModal>
      )}

      <div className="flex flex-col gap-4 w-full">
        <div className="flex flex-row gap-4 bg-white rounded-lg shadow p-4">
          <div className="w-1/2 flex flex-row gap-4">
            <button
              className="my-2 py-2 px-4 placeholder-slate-300 text-slate-600 bg-white rounded-lg shadow hover:bg-slate-100 w-fit ease-linear transition-all duration-150"
              onClick={(e) => { e.preventDefault(); setForm(true); }}
            >
              <i className="fa-solid fa-add" />
            </button>
            <h4 className="font-bold">Presence Sheets</h4>
          </div>
        </div>
        <div className="w-full flex flex-col">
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
        </div>
      </div>
    </>
  );
}
