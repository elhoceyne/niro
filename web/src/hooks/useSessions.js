import { useCallback, useEffect, useRef, useState } from "react";
import { extractApiErrors } from "@/config/axios.js";
import { notifyError, notifySuccess, notifyWarning } from "@/utils/feedback.js";
import * as sessionsService from "@/services/sessions.js";
import { fetchAllGroups } from "@/services/groups.js";

// ---------------------------------------------------------------------------
// Sessions list (local state per component)
// ---------------------------------------------------------------------------

export function useSessions() {
  const [sessions, setSessions] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const requestIdRef = useRef(0);

  const reload = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setIsLoading(true);
    setError("");
    try {
      const data = await sessionsService.fetchSessions();
      if (reqId !== requestIdRef.current) return null;
      const list = data ?? [];
      setSessions(list);
      return list;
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
  }, []);

  useEffect(() => {
    reload();
    return () => {
      requestIdRef.current += 1;
    };
  }, [reload]);

  return { sessions, isLoading, error, reload, refresh: reload };
}

// ---------------------------------------------------------------------------
// Session mutations for ProgramEditing (update, delete, exception)
// ---------------------------------------------------------------------------

export function useSessionActions(refresh) {
  const refreshRef = useRef(refresh);
  refreshRef.current = refresh;
  const actionRef = useRef(false);
  const [pendingId, setPendingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState(null);

  const updateSession = useCallback(async (id, params) => {
    if (actionRef.current) {
      return { blocked: true, success: false, error: null, fieldErrors: {} };
    }
    actionRef.current = true;
    setPendingId(id);
    setError(null);
    try {
      const data = await sessionsService.updateSession(id, params);
      notifySuccess("Session Updated");
      await refreshRef.current?.();
      return { success: true, data, error: null, fieldErrors: {} };
    } catch (err) {
      const { message, fieldErrors } = extractApiErrors(err);
      setError(message);
      notifyError(message);
      return { success: false, error: message, fieldErrors };
    } finally {
      actionRef.current = false;
      setPendingId(null);
    }
  }, []);

  const deleteSession = useCallback(async (id) => {
    if (actionRef.current) {
      return { blocked: true, success: false, error: null, fieldErrors: {} };
    }
    actionRef.current = true;
    setDeletingId(id);
    setError(null);
    try {
      await sessionsService.deleteSession(id);
      notifySuccess("Session Deleted");
      await refreshRef.current?.();
      return { success: true, error: null, fieldErrors: {} };
    } catch (err) {
      const { message, fieldErrors } = extractApiErrors(err);
      setError(message);
      notifyError(message);
      return { success: false, error: message, fieldErrors };
    } finally {
      actionRef.current = false;
      setDeletingId(null);
    }
  }, []);

  const addException = useCallback(async (id, date) => {
    if (actionRef.current) {
      return { blocked: true, success: false, error: null, fieldErrors: {} };
    }
    actionRef.current = true;
    setPendingId(id);
    setError(null);
    try {
      const data = await sessionsService.createException(id, { date });
      notifySuccess("Session Deleted");
      await refreshRef.current?.();
      return { success: true, data, error: null, fieldErrors: {} };
    } catch (err) {
      const { message, fieldErrors } = extractApiErrors(err);
      setError(message);
      notifyError(message);
      return { success: false, error: message, fieldErrors };
    } finally {
      actionRef.current = false;
      setPendingId(null);
    }
  }, []);

  return {
    updateSession,
    deleteSession,
    addException,
    pendingId,
    deletingId,
    isPending: pendingId !== null || deletingId !== null,
    error,
  };
}

// ---------------------------------------------------------------------------
// Create / Mutate session — for SessionForm
// ---------------------------------------------------------------------------

export function useSessionMutation(onSuccess) {
  const inFlightRef = useRef(false);
  const onSuccessRef = useRef(onSuccess);
  onSuccessRef.current = onSuccess;

  const [isPending, setIsPending] = useState(false);
  const [state, setState] = useState({
    success: false,
    error: null,
    fieldErrors: {},
    conflict: null,
    data: null,
  });

  const reset = useCallback(() => {
    setState({ success: false, error: null, fieldErrors: {}, conflict: null, data: null });
  }, []);

  const dispatch = useCallback(async ({ id, groupId, sessionData }) => {
    if (inFlightRef.current) {
      return { blocked: true, success: false, error: null, fieldErrors: {}, conflict: null };
    }
    inFlightRef.current = true;
    setIsPending(true);
    try {
      const data = id
        ? await sessionsService.updateSession(id, sessionData)
        : await sessionsService.createSession(groupId, sessionData);
      notifySuccess(id ? "Session Updated" : "New Session Added");
      await onSuccessRef.current?.(data);
      const nextState = {
        success: true,
        error: null,
        fieldErrors: {},
        conflict: null,
        data,
      };
      setState(nextState);
      return nextState;
    } catch (err) {
      const { message, fieldErrors } = extractApiErrors(err);
      const conflict = err?.response?.data?.conflict ?? null;
      notifyError(message);
      const nextState = {
        success: false,
        error: message,
        fieldErrors,
        conflict,
        data: null,
      };
      setState(nextState);
      return nextState;
    } finally {
      inFlightRef.current = false;
      setIsPending(false);
    }
  }, []);

  return {
    state,
    dispatch,
    execute: dispatch,
    isPending,
    error: state.error,
    fieldErrors: state.fieldErrors,
    conflict: state.conflict,
    reset,
  };
}

export function useCreateSession(onSuccess) {
  return useSessionMutation(onSuccess);
}

// ---------------------------------------------------------------------------
// Groups dropdown — for SessionForm and ProgramCalendar
// ---------------------------------------------------------------------------

export function useGroupOptions({ page = 1, search = "" } = {}) {
  const [groups, setGroups] = useState([]);
  const [lastPage, setLastPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const requestIdRef = useRef(0);

  const reload = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setIsLoading(true);
    setError("");
    try {
      const data = await fetchAllGroups({ page, search });
      if (reqId !== requestIdRef.current) return null;
      const mapped = (data?.data ?? []).map((item) => ({
        ...item,
        label: [
          item.teacher?.user?.firstname,
          item.module,
          item.type,
          item.level?.education,
          item.level?.year,
          item.level?.specialty,
        ]
          .filter(Boolean)
          .join(" "),
      }));
      setGroups(mapped);
      setLastPage(data?.last_page ?? 1);
      return mapped;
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
  }, [page, search]);

  useEffect(() => {
    reload();
    return () => {
      requestIdRef.current += 1;
    };
  }, [reload]);

  return { groups, lastPage, isLoading, error, reload };
}

// ---------------------------------------------------------------------------
// Presence sheets — for Attendance
// ---------------------------------------------------------------------------

export function usePresenceSheets(ids, search) {
  const [presences, setPresences] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const requestIdRef = useRef(0);
  const idsJson = JSON.stringify(ids ?? []);

  const reload = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setIsLoading(true);
    setError("");
    try {
      const parsedIds = JSON.parse(idsJson);
      const data = await sessionsService.fetchPresenceSheets({
        ids: parsedIds,
        search,
      });
      if (reqId !== requestIdRef.current) return null;
      const list = data ?? [];
      setPresences(list);
      return list;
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
  }, [idsJson, search]);

  useEffect(() => {
    reload();
    return () => {
      requestIdRef.current += 1;
    };
  }, [reload]);

  return { presences, isLoading, error, reload };
}

// ---------------------------------------------------------------------------
// Presence actions — for PresenceSheet
// ---------------------------------------------------------------------------

export function usePresenceActions() {
  const inFlightKeysRef = useRef(new Set());
  const [pendingKey, setPendingKey] = useState(null);
  const [error, setError] = useState(null);

  const runAction = useCallback(async (key, fn) => {
    if (inFlightKeysRef.current.has(key)) {
      return { blocked: true, success: false, error: null, fieldErrors: {} };
    }
    inFlightKeysRef.current.add(key);
    setPendingKey(key);
    setError(null);
    try {
      const res = await fn();
      if (res?.message) {
        notifyWarning(res.message);
        return { success: true, warning: res.message, data: res, error: null, fieldErrors: {} };
      }
      notifySuccess("Action Completed successfully");
      return { success: true, data: res, error: null, fieldErrors: {} };
    } catch (err) {
      const { message, fieldErrors } = extractApiErrors(err);
      setError(message);
      notifyError(message);
      return { success: false, error: message, fieldErrors };
    } finally {
      inFlightKeysRef.current.delete(key);
      setPendingKey(null);
    }
  }, []);

  const markPresence = useCallback(
    (presenceId, studentId, extra = {}) =>
      runAction(`mark:${presenceId}:${studentId}`, () =>
        sessionsService.markPresence(presenceId, studentId, extra)
      ),
    [runAction]
  );

  const removePresence = useCallback(
    (presenceId, studentId) =>
      runAction(`remove:${presenceId}:${studentId}`, () =>
        sessionsService.removePresence(presenceId, studentId)
      ),
    [runAction]
  );

  const cancelSession = useCallback(
    (presenceId) =>
      runAction(`cancel:${presenceId}`, () =>
        sessionsService.cancelSession(presenceId)
      ),
    [runAction]
  );

  return {
    markPresence,
    removePresence,
    cancelSession,
    pendingKey,
    isPending: pendingKey !== null,
    error,
  };
}

// ---------------------------------------------------------------------------
// Create presence sheet — for PresenceForm
// ---------------------------------------------------------------------------

export function useCreatePresenceSheet(onSuccess) {
  const inFlightRef = useRef(false);
  const onSuccessRef = useRef(onSuccess);
  onSuccessRef.current = onSuccess;

  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});

  const create = useCallback(async (sheetData) => {
    if (inFlightRef.current) {
      return null;
    }
    inFlightRef.current = true;
    setIsPending(true);
    setError(null);
    setFieldErrors({});
    try {
      const presence = await sessionsService.createPresenceSheet(sheetData);
      notifySuccess("Presence Sheet Created");
      await onSuccessRef.current?.(presence);
      return presence;
    } catch (err) {
      const extracted = extractApiErrors(err);
      setError(extracted.message);
      setFieldErrors(extracted.fieldErrors);
      notifyError(extracted.message);
      return null;
    } finally {
      inFlightRef.current = false;
      setIsPending(false);
    }
  }, []);

  return { create, isPending, error, fieldErrors };
}
