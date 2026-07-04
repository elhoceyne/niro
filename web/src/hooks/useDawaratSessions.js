import { useEffect, useState, useActionState } from "react";
import { useAtom } from "jotai";
import { toast } from "react-toastify";
import {
  fetchDawaratPresenceSheets,
  createDawaratSession,
} from "@/services/sessions.js";
import { dawaratPresenceSheetsAtom } from "@/config/atoms.js";

export { dawaratPresenceSheetsAtom };

export function useDawaratPresenceSheets(search = "") {
  const [ids] = useAtom(dawaratPresenceSheetsAtom);
  const [presences, setPresences] = useState([]);

  const reload = () => {
    fetchDawaratPresenceSheets({ ids, search }).then(setPresences).catch(() => {});
  };

  useEffect(() => {
    reload();
  }, [search, JSON.stringify(ids)]);

  return { presences, reload };
}

export function useCreateDawaratSession(dawaratId, onSuccess) {
  const [state, dispatch, isPending] = useActionState(async (prev, sessionData) => {
    try {
      await createDawaratSession(dawaratId, sessionData);
      toast.success("New Session Added", {
        position: "top-center", autoClose: 3000, hideProgressBar: true,
        closeOnClick: true, pauseOnHover: true, draggable: true, theme: "light",
      });
      onSuccess?.();
      return { success: true };
    } catch {
      return { error: true };
    }
  }, null);

  return { dispatch, isPending };
}
