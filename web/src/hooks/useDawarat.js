import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { atom, useAtom, useAtomValue } from "jotai";
import { activeDepartmentIdAtom, activeSchoolIdAtom } from "@/config/tenantAtoms.js";
import { extractApiErrors } from "@/config/axios.js";
import { confirmAction, notifyError, notifySuccess } from "@/utils/feedback.js";
import { useAsyncAction } from "@/hooks/useAsyncAction.js";
import {
  fetchDawarats,
  fetchDawarat,
  createDawarat,
  updateDawarat,
  deleteDawarat,
} from "@/services/dawarat.js";

export const dawaratsAtom = atom([]);
export const dawaratsTotalPagesAtom = atom(1);
const dawaratsRefreshAtom = atom(0);

export function useDawarats(params = {}) {
  const [dawarats, setDawarats] = useAtom(dawaratsAtom);
  const [totalPages, setTotalPages] = useAtom(dawaratsTotalPagesAtom);
  const [refresh] = useAtom(dawaratsRefreshAtom);
  const activeSchoolId = useAtomValue(activeSchoolIdAtom);
  const activeDepartmentId = useAtomValue(activeDepartmentIdAtom);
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
      const res = await fetchDawarats(stableParams);
      if (requestId === requestIdRef.current) {
        setDawarats(res?.data ?? []);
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
  }, [stableParams, setDawarats, setTotalPages]);

  useEffect(() => {
    reload();
  }, [refresh, activeSchoolId, activeDepartmentId, reload]);

  return { dawarats, totalPages, isLoading, error, reload };
}

export function useDawaratMutation(action, dawaratData, onSuccess) {
  const [, increment] = useAtom(dawaratsRefreshAtom);
  const [state, setState] = useState(null);

  const actionFn = useCallback(
    async (payload) => {
      if (action === "add") {
        const result = await createDawarat(payload);
        increment((r) => r + 1);
        return result;
      }
      if (!dawaratData?.id) {
        throw new Error("Missing dawarat ID for update.");
      }
      const result = await updateDawarat(dawaratData.id, payload);
      increment((r) => r + 1);
      return result;
    },
    [action, dawaratData?.id, increment]
  );

  const { execute, isPending, error, fieldErrors, reset } = useAsyncAction(actionFn, {
    successMessage:
      action === "add"
        ? "Dawarat created successfully"
        : "Dawarat updated successfully",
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

export function useDeleteDawarat() {
  const [, increment] = useAtom(dawaratsRefreshAtom);
  const [deletingId, setDeletingId] = useState(null);
  const deletingIdRef = useRef(null);

  const handleDelete = useCallback(
    async (id) => {
      if (deletingIdRef.current !== null) {
        return { blocked: true, success: false, error: null, fieldErrors: {} };
      }

      const confirmed = await confirmAction({
        title: "Are you sure?",
        text: "You won't be able to revert this!",
        confirmText: "Yes, delete it!",
      });
      if (!confirmed) {
        return { success: false, cancelled: true, error: null, fieldErrors: {} };
      }

      deletingIdRef.current = id;
      setDeletingId(id);
      try {
        await deleteDawarat(id);
        notifySuccess("Dawarat deleted successfully");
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
    deleteDawarat: handleDelete,
    isPending: deletingId !== null,
    deletingId,
  };
}

export function useDawarat(id, params = {}) {
  const [dawarat, setDawarat] = useState({});
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const requestIdRef = useRef(0);

  const paramsKey = JSON.stringify(params ?? {});
  const stableParams = useMemo(() => JSON.parse(paramsKey), [paramsKey]);

  const reload = useCallback(async () => {
    if (!id) {
      setDawarat({});
      setIsLoading(false);
      setError(null);
      return null;
    }

    const requestId = ++requestIdRef.current;
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchDawarat(id, stableParams);
      if (requestId === requestIdRef.current) {
        setDawarat(data ?? {});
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
  }, [id, stableParams]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { dawarat, isLoading, error, reload };
}

export function useDawaratDetail(id, params = {}) {
  const mergedParams = useMemo(
    () => ({ include: "workspace", ...params }),
    [params]
  );
  return useDawarat(id, mergedParams);
}
