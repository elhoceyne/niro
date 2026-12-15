import {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useOptimistic,
  useRef,
  useState,
} from "react";
import { atom, useAtom, useAtomValue } from "jotai";
import { activeDepartmentIdAtom, activeSchoolIdAtom } from "@/config/tenantAtoms.js";
import { extractApiErrors } from "@/config/axios.js";
import { confirmAction, notifyError, notifySuccess } from "@/utils/feedback.js";
import { useAsyncAction } from "@/hooks/useAsyncAction.js";
import {
  fetchAmphitheaters,
  createAmphitheater,
  updateAmphitheater,
  deleteAmphitheater,
} from "@/services/amphitheaters.js";

export const amphitheatersAtom = atom([]);
const amphitheatersRefreshAtom = atom(0);

export function useAmphitheaters(params = {}) {
  const [amphitheaters, setAmphitheaters] = useAtom(amphitheatersAtom);
  const [refresh] = useAtom(amphitheatersRefreshAtom);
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
      const res = await fetchAmphitheaters(stableParams);
      if (requestId === requestIdRef.current) {
        setAmphitheaters(res?.data ?? res ?? []);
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
  }, [stableParams, setAmphitheaters]);

  useEffect(() => {
    reload();
  }, [refresh, activeSchoolId, activeDepartmentId, reload]);

  return { amphitheaters, isLoading, error, reload };
}

export function useAmphitheaterMutation(action, amphiData, onSuccess) {
  const [, increment] = useAtom(amphitheatersRefreshAtom);
  const [state, setState] = useState(null);

  const actionFn = useCallback(
    async (payload) => {
      if (action === "add") {
        const result = await createAmphitheater(payload);
        increment((r) => r + 1);
        return result;
      }
      if (!amphiData?.id) {
        throw new Error("Missing amphitheater ID for update.");
      }
      const result = await updateAmphitheater(amphiData.id, payload);
      increment((r) => r + 1);
      return result;
    },
    [action, amphiData?.id, increment]
  );

  const { execute, isPending, error, fieldErrors, reset } = useAsyncAction(actionFn, {
    successMessage:
      action === "add"
        ? "Amphi created successfully"
        : "Amphi updated successfully",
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

export function useDeleteAmphitheater() {
  const [amphitheaters, setAmphitheaters] = useAtom(amphitheatersAtom);
  const [, increment] = useAtom(amphitheatersRefreshAtom);
  const [deletingId, setDeletingId] = useState(null);
  const deletingIdRef = useRef(null);

  const [optimisticAmphitheaters, removeOptimistic] = useOptimistic(
    amphitheaters,
    (state, id) => state.filter((a) => a.id !== id)
  );

  const handleDelete = useCallback(
    async (id) => {
      if (deletingIdRef.current !== null) {
        return { blocked: true, success: false, error: null, fieldErrors: {} };
      }

      const confirmed = await confirmAction({
        title: "Are you sure?",
        text: "Do you really want to delete this amphitheater? This action cannot be undone!",
        confirmText: "Yes, delete it!",
      });
      if (!confirmed) {
        return { success: false, cancelled: true, error: null, fieldErrors: {} };
      }

      deletingIdRef.current = id;
      setDeletingId(id);

      return new Promise((resolve) => {
        startTransition(async () => {
          removeOptimistic(id);
          try {
            await deleteAmphitheater(id);
            setAmphitheaters((prev) => prev.filter((a) => a.id !== id));
            notifySuccess("Amphitheater deleted successfully");
            increment((r) => r + 1);
            resolve({ success: true, error: null, fieldErrors: {} });
          } catch (err) {
            const extracted = extractApiErrors(err);
            notifyError(extracted.message);
            resolve({
              success: false,
              error: extracted.message,
              fieldErrors: extracted.fieldErrors,
            });
          } finally {
            deletingIdRef.current = null;
            setDeletingId(null);
          }
        });
      });
    },
    [increment, removeOptimistic, setAmphitheaters]
  );

  return {
    optimisticAmphitheaters,
    deleteAmphitheater: handleDelete,
    isPending: deletingId !== null,
    deletingId,
  };
}
