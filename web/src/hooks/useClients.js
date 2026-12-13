import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { atom, useAtom } from "jotai";
import { extractApiErrors } from "@/config/axios.js";
import { confirmAction, notifyError, notifySuccess } from "@/utils/feedback.js";
import { useAsyncAction } from "@/hooks/useAsyncAction.js";
import {
  fetchClients,
  fetchClient,
  createClient,
  updateClient,
  deleteClient,
} from "@/services/clients.js";

export const clientsAtom = atom([]);
export const clientsTotalPagesAtom = atom(1);
const clientsRefreshAtom = atom(0);

export function useClients(params = {}) {
  const [clients, setClients] = useAtom(clientsAtom);
  const [totalPages, setTotalPages] = useAtom(clientsTotalPagesAtom);
  const [refresh] = useAtom(clientsRefreshAtom);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const requestIdRef = useRef(0);

  const paramsKey = JSON.stringify(params ?? {});
  const stableParams = useMemo(() => JSON.parse(paramsKey), [paramsKey]);

  const reload = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetchClients(stableParams);
      if (requestId === requestIdRef.current) {
        setClients(res?.data ?? []);
        setTotalPages(res?.last_page ?? 1);
      }
      return res;
    } catch (err) {
      if (requestId === requestIdRef.current) {
        const extracted = extractApiErrors(err);
        setError(extracted.message);
      }
      return null;
    } finally {
      if (requestId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, [stableParams, setClients, setTotalPages]);

  useEffect(() => {
    reload();
  }, [refresh, reload]);

  return { clients, totalPages, isLoading, error, reload };
}

export function useClient(id) {
  const [client, setClient] = useState({});
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const requestIdRef = useRef(0);

  const reload = useCallback(async () => {
    if (!id) {
      setClient({});
      setIsLoading(false);
      setError(null);
      return null;
    }

    const requestId = ++requestIdRef.current;
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchClient(id);
      if (requestId === requestIdRef.current) {
        setClient(data ?? {});
      }
      return data;
    } catch (err) {
      if (requestId === requestIdRef.current) {
        const extracted = extractApiErrors(err);
        setError(extracted.message);
      }
      return null;
    } finally {
      if (requestId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, [id]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { client, isLoading, error, reload };
}

export function useClientMutation(action, clientData, onSuccess) {
  const [, increment] = useAtom(clientsRefreshAtom);
  const [state, setState] = useState(null);

  const actionFn = useCallback(
    async (payload) => {
      if (action === "add") {
        const result = await createClient(payload);
        increment((r) => r + 1);
        return result;
      }
      if (!clientData?.id) {
        throw new Error("Missing client ID for update.");
      }
      const result = await updateClient(clientData.id, payload);
      increment((r) => r + 1);
      return result;
    },
    [action, clientData?.id, increment]
  );

  const { execute, isPending, error, fieldErrors, reset } = useAsyncAction(actionFn, {
    successMessage:
      action === "add" ? "Client created successfully" : "Client updated successfully",
    onSuccess,
    toastOnError: true,
  });

  const dispatch = useCallback(
    async (payload) => {
      const res = await execute(payload);
      const nextState = {
        success: Boolean(res.success),
        data: res.data,
        error: res.error ?? null,
        fieldErrors: res.fieldErrors ?? {},
        ...(res.blocked ? { blocked: true } : {}),
      };
      setState(nextState);
      return nextState;
    },
    [execute]
  );

  return { state, dispatch, isPending, error, fieldErrors, reset };
}

export function useDeleteClient() {
  const [, increment] = useAtom(clientsRefreshAtom);
  const [deletingId, setDeletingId] = useState(null);
  const deletingIdRef = useRef(null);

  const handleDelete = useCallback(
    async (id) => {
      if (deletingIdRef.current !== null) {
        return { blocked: true, success: false, error: null, fieldErrors: {} };
      }

      const confirmed = await confirmAction({
        title: "Are you sure?",
        text: "Do you really want to delete this client? This action cannot be undone!",
        confirmText: "Yes, delete it!",
      });
      if (!confirmed) {
        return { success: false, cancelled: true, error: null, fieldErrors: {} };
      }

      deletingIdRef.current = id;
      setDeletingId(id);
      try {
        await deleteClient(id);
        notifySuccess("Client deleted successfully");
        increment((r) => r + 1);
        return { success: true, error: null, fieldErrors: {} };
      } catch (err) {
        const extracted = extractApiErrors(err);
        notifyError(extracted.message);
        return {
          success: false,
          error: extracted.message,
          fieldErrors: extracted.fieldErrors,
        };
      } finally {
        deletingIdRef.current = null;
        setDeletingId(null);
      }
    },
    [increment]
  );

  return {
    deleteClient: handleDelete,
    isPending: deletingId !== null,
    deletingId,
  };
}
