import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { atom, useAtom } from "jotai";
import { extractApiErrors } from "@/config/axios.js";
import { confirmAction, notifyError, notifySuccess } from "@/utils/feedback.js";
import { fetchParents } from "@/services/parents.js";
import { createUser, updateUser, deleteUser } from "@/services/users.js";

export const parentsAtom = atom([]);
const parentsRefreshAtom = atom(0);

export function useParents({ page, sortBy, sortDirection, perPage, search, gender } = {}) {
  const [parents, setParents] = useAtom(parentsAtom);
  const [refresh] = useAtom(parentsRefreshAtom);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const requestIdRef = useRef(0);

  const reload = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setIsLoading(true);
    setError("");
    try {
      const data = await fetchParents({
        page,
        sortBy,
        sortDirection,
        perPage,
        search,
        gender,
      });
      if (reqId !== requestIdRef.current) return null;
      setParents(data?.data ?? []);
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
  }, [page, sortBy, sortDirection, perPage, search, gender, setParents]);

  useEffect(() => {
    reload();
    return () => {
      requestIdRef.current += 1;
    };
  }, [refresh, reload]);

  return { parents, totalPages, isLoading, error, reload };
}

export function useParentMutation(action, parentData, onSuccess) {
  const [, increment] = useAtom(parentsRefreshAtom);
  const inFlightRef = useRef(false);
  const parentDataRef = useRef(parentData);
  const onSuccessRef = useRef(onSuccess);
  parentDataRef.current = parentData;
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
    async (formData) => {
      if (inFlightRef.current) {
        return { blocked: true, success: false, error: null, fieldErrors: {} };
      }
      inFlightRef.current = true;
      setIsPending(true);
      try {
        const result =
          action === "add"
            ? await createUser({ ...formData, role: "supervisor" })
            : await updateUser(parentDataRef.current.user.id, formData);
        notifySuccess(`Parent ${action === "add" ? "added" : "updated"}`);
        increment((r) => r + 1);
        await onSuccessRef.current?.(result);
        const nextState = {
          success: true,
          error: null,
          fieldErrors: {},
          data: result,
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
    [action, increment]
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

export function useDeleteParent() {
  const [parents, setParents] = useAtom(parentsAtom);
  const [, increment] = useAtom(parentsRefreshAtom);
  const deletingRef = useRef(false);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState(null);

  const optimisticParents = useMemo(
    () =>
      deletingId == null
        ? parents
        : parents.filter((p) => p.user?.id !== deletingId && p.id !== deletingId),
    [parents, deletingId]
  );

  const deleteParent = useCallback(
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
        await deleteUser(id);
        setParents((prev) => prev.filter((p) => p.user?.id !== id && p.id !== id));
        notifySuccess("Parent deleted successfully");
        increment((r) => r + 1);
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
    [increment, setParents]
  );

  return {
    parents,
    optimisticParents,
    deleteParent,
    deletingId,
    isDeleting: deletingId !== null,
    error,
  };
}
