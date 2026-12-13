import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { atom, useAtom, useSetAtom } from "jotai";
import { extractApiErrors } from "@/config/axios.js";
import { confirmAction, notifyError, notifySuccess } from "@/utils/feedback.js";
import * as levelsService from "@/services/levels.js";

export const levelsAtom = atom([]);
export const levelsTotalPagesAtom = atom(1);
const levelsRefreshAtom = atom(0);

// ---------------------------------------------------------------------------
// List
// ---------------------------------------------------------------------------

export function useLevels(params = {}) {
  const { page, sortBy, sortDirection, perPage, search } = params;
  const [levels, setLevels] = useAtom(levelsAtom);
  const [totalPages, setTotalPages] = useAtom(levelsTotalPagesAtom);
  const [refreshKey] = useAtom(levelsRefreshAtom);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const requestIdRef = useRef(0);

  const reload = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setIsLoading(true);
    setError("");
    try {
      const data = await levelsService.fetchLevels({
        page,
        sortBy,
        sortDirection,
        perPage,
        search,
      });
      if (reqId !== requestIdRef.current) return null;
      setLevels(data?.data ?? []);
      setTotalPages(data?.last_page ?? 1);
      return data;
    } catch (err) {
      if (reqId !== requestIdRef.current) return null;
      const { message } = extractApiErrors(err);
      setError(message);
      return null;
    } finally {
      if (reqId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, [page, sortBy, sortDirection, perPage, search, setLevels, setTotalPages]);

  useEffect(() => {
    reload();
    return () => {
      requestIdRef.current += 1;
    };
  }, [refreshKey, reload]);

  return { levels, totalPages, isLoading, error, reload };
}

// ---------------------------------------------------------------------------
// Create / Update
// ---------------------------------------------------------------------------

export function useLevelMutation(onSuccess) {
  const setRefreshKey = useSetAtom(levelsRefreshAtom);
  const inFlightRef = useRef(false);
  const onSuccessRef = useRef(onSuccess);
  onSuccessRef.current = onSuccess;

  const [isPending, setIsPending] = useState(false);
  const [state, setState] = useState({
    success: false,
    error: null,
    fieldErrors: {},
    data: null,
  });

  const reset = useCallback(() => {
    setState({ success: false, error: null, fieldErrors: {}, data: null });
  }, []);

  const dispatch = useCallback(
    async ({ id, levelData }) => {
      if (inFlightRef.current) {
        return { blocked: true, success: false, error: null, fieldErrors: {} };
      }
      inFlightRef.current = true;
      setIsPending(true);
      try {
        const data = id
          ? await levelsService.updateLevel(id, levelData)
          : await levelsService.createLevel(levelData);
        notifySuccess(`Level ${id ? "updated" : "added"}`);
        setRefreshKey((k) => k + 1);
        await onSuccessRef.current?.(data);
        const nextState = {
          success: true,
          error: null,
          fieldErrors: {},
          data,
        };
        setState(nextState);
        return nextState;
      } catch (err) {
        const { message, fieldErrors } = extractApiErrors(err);
        notifyError(message);
        const nextState = {
          success: false,
          error: message,
          fieldErrors,
          data: null,
        };
        setState(nextState);
        return nextState;
      } finally {
        inFlightRef.current = false;
        setIsPending(false);
      }
    },
    [setRefreshKey]
  );

  return {
    state,
    dispatch,
    execute: dispatch,
    isPending,
    error: state.error,
    fieldErrors: state.fieldErrors,
    reset,
  };
}

// ---------------------------------------------------------------------------
// Delete
// ---------------------------------------------------------------------------

export function useDeleteLevel() {
  const [levels, setLevels] = useAtom(levelsAtom);
  const setRefreshKey = useSetAtom(levelsRefreshAtom);
  const deletingRef = useRef(false);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState(null);

  const optimisticLevels = useMemo(
    () =>
      deletingId == null
        ? levels
        : levels.filter((l) => l.id !== deletingId),
    [levels, deletingId]
  );

  const deleteLevel = useCallback(
    async (id) => {
      if (deletingRef.current) {
        return { blocked: true, success: false, error: null, fieldErrors: {} };
      }
      const confirmed = await confirmAction({
        title: "Are you sure?",
        text: "You won't be able to revert this!",
        confirmText: "Yes, delete it!",
        confirmButtonColor: "#3085d6",
      });
      if (!confirmed) {
        return { cancelled: true, success: false, error: null, fieldErrors: {} };
      }

      deletingRef.current = true;
      setDeletingId(id);
      setError(null);
      try {
        await levelsService.deleteLevel(id);
        setLevels((prev) => prev.filter((l) => l.id !== id));
        setRefreshKey((k) => k + 1);
        notifySuccess("Level deleted successfully");
        return { success: true, error: null, fieldErrors: {} };
      } catch (err) {
        const { message, fieldErrors } = extractApiErrors(err);
        setError(message);
        notifyError(message);
        return { success: false, error: message, fieldErrors };
      } finally {
        deletingRef.current = false;
        setDeletingId(null);
      }
    },
    [setLevels, setRefreshKey]
  );

  return {
    levels,
    optimisticLevels,
    deleteLevel,
    deletingId,
    isDeleting: deletingId !== null,
    error,
  };
}
