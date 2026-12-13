import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useAtom } from "jotai";
import { extractApiErrors } from "@/config/axios.js";
import { useAsyncAction } from "@/hooks/useAsyncAction.js";
import { fetchDawaratSessions } from "@/services/dawarat.js";
import {
  fetchDawaratPresenceSheets,
  createDawaratSession,
} from "@/services/sessions.js";
import { dawaratPresenceSheetsAtom } from "@/config/atoms.js";

export { dawaratPresenceSheetsAtom };

export function useDawaratPresenceSheets(search = "") {
  const [ids] = useAtom(dawaratPresenceSheetsAtom);
  const [presences, setPresences] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const requestIdRef = useRef(0);

  const idsKey = JSON.stringify(ids ?? []);
  const stableIds = useMemo(() => JSON.parse(idsKey), [idsKey]);

  const reload = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchDawaratPresenceSheets({ ids: stableIds, search });
      if (requestId === requestIdRef.current) {
        setPresences(Array.isArray(data) ? data : (data?.data ?? []));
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
  }, [search, stableIds]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { presences, isLoading, error, reload };
}

export function useDawaratSessions(dawaratId) {
  const [sessions, setSessions] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const requestIdRef = useRef(0);

  const reload = useCallback(async () => {
    if (!dawaratId) {
      setSessions([]);
      setIsLoading(false);
      setError(null);
      return null;
    }

    const requestId = ++requestIdRef.current;
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetchDawaratSessions(dawaratId);
      if (requestId === requestIdRef.current) {
        setSessions(Array.isArray(res) ? res : (res?.data ?? []));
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
  }, [dawaratId]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { sessions, isLoading, error, reload };
}

export function useCreateDawaratSession(dawaratId, onSuccess) {
  const [state, setState] = useState(null);

  const actionFn = useCallback(
    async (sessionData) => {
      if (!dawaratId) {
        throw new Error("Missing dawarat ID.");
      }
      return createDawaratSession(dawaratId, sessionData);
    },
    [dawaratId]
  );

  const { execute, isPending, error, fieldErrors, reset } = useAsyncAction(actionFn, {
    successMessage: "New Session Added",
    onSuccess,
    toastOnError: true,
  });

  const dispatch = useCallback(
    async (sessionData) => {
      const res = await execute(sessionData);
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
