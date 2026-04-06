import { useEffect, useActionState } from "react";
import { atom, useAtom } from "jotai";
import { toast } from "react-toastify";
import { fetchClients, createClient, updateClient } from "@/services/clients.js";

export const clientsAtom = atom([]);
export const clientsTotalPagesAtom = atom(1);
const clientsRefreshAtom = atom(0);

export function useClients(params = {}) {
  const [, setClients] = useAtom(clientsAtom);
  const [, setTotalPages] = useAtom(clientsTotalPagesAtom);
  const [refresh] = useAtom(clientsRefreshAtom);

  useEffect(() => {
    fetchClients(params).then((res) => {
      setClients(res.data ?? []);
      setTotalPages(res.last_page ?? 1);
    }).catch(() => {});
  }, [refresh, params.page, params.search, params.perPage, params.sortBy, params.sortDirection]);
}

export function useClientMutation(action, clientData, onSuccess) {
  const [, increment] = useAtom(clientsRefreshAtom);

  const [state, dispatch, isPending] = useActionState(async (prev, payload) => {
    try {
      if (action === "add") {
        await createClient(payload);
      } else {
        await updateClient(clientData.id, payload);
      }
      toast.success(`Client ${action}ed`, {
        position: "top-center", autoClose: 3000, hideProgressBar: true,
        closeOnClick: true, pauseOnHover: true, draggable: true, theme: "light",
      });
      increment((r) => r + 1);
      onSuccess?.();
      return { success: true };
    } catch {
      return { error: true };
    }
  }, null);

  return { state, dispatch, isPending };
}
