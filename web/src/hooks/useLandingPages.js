import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { atom, useAtom, useSetAtom } from "jotai";
import { extractApiErrors } from "@/config/axios.js";
import { confirmAction, notifyError, notifySuccess } from "@/utils/feedback.js";
import * as landingPagesService from "@/services/landingPages.js";

export const landingPagesAtom = atom([]);
export const landingPagesRefreshAtom = atom(0);

const INITIAL_MUTATION_STATE = {
  success: false,
  data: null,
  error: null,
  fieldErrors: {},
};

// ---------------------------------------------------------------------------
// List Landing Pages
// ---------------------------------------------------------------------------

export function useLandingPages(params = {}) {
  const [landingPages, setLandingPages] = useAtom(landingPagesAtom);
  const [refreshKey] = useAtom(landingPagesRefreshAtom);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const requestIdRef = useRef(0);

  const { enabled = true, ...queryParams } = params ?? {};
  const paramsKey = JSON.stringify(queryParams);
  const stableParams = useMemo(() => JSON.parse(paramsKey), [paramsKey]);

  const reload = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setIsLoading(true);
    setError("");

    try {
      const res = await landingPagesService.fetchLandingPages(stableParams);
      if (reqId !== requestIdRef.current) return null;
      const list = Array.isArray(res) ? res : (res?.data ?? []);
      setLandingPages(list);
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
  }, [stableParams, setLandingPages]);

  useEffect(() => {
    if (!enabled) {
      setIsLoading(false);
      return undefined;
    }
    reload();
    return () => {
      requestIdRef.current += 1;
    };
  }, [enabled, refreshKey, reload]);

  return { landingPages, isLoading, error, reload };
}

// ---------------------------------------------------------------------------
// Single Landing Page
// ---------------------------------------------------------------------------

export function useLandingPage(id) {
  const [landingPage, setLandingPage] = useState(null);
  const [isLoading, setIsLoading] = useState(Boolean(id));
  const [error, setError] = useState("");
  const requestIdRef = useRef(0);

  const reload = useCallback(async () => {
    if (!id) {
      requestIdRef.current += 1;
      setLandingPage(null);
      setIsLoading(false);
      setError("");
      return null;
    }

    const reqId = ++requestIdRef.current;
    setIsLoading(true);
    setError("");

    try {
      const data = await landingPagesService.fetchLandingPage(id);
      if (reqId !== requestIdRef.current) return null;
      setLandingPage(data ?? null);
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
  }, [id]);

  useEffect(() => {
    reload();
    return () => {
      requestIdRef.current += 1;
    };
  }, [reload]);

  return { landingPage, isLoading, error, reload };
}

// ---------------------------------------------------------------------------
// Create / Update Landing Page
// ---------------------------------------------------------------------------

export function useLandingPageMutation(action, pageData, onSuccess) {
  const setLandingPages = useSetAtom(landingPagesAtom);
  const setRefreshKey = useSetAtom(landingPagesRefreshAtom);
  const inFlightRef = useRef(false);
  const onSuccessRef = useRef(onSuccess);
  onSuccessRef.current = onSuccess;

  const [isPending, setIsPending] = useState(false);
  const [state, setState] = useState(INITIAL_MUTATION_STATE);

  const reset = useCallback(() => {
    setState(INITIAL_MUTATION_STATE);
  }, []);

  const dispatch = useCallback(
    async (payload) => {
      if (inFlightRef.current) {
        return {
          blocked: true,
          success: false,
          data: null,
          error: null,
          fieldErrors: {},
        };
      }

      const isCreate = action === "add" || action === "create";
      const targetId = pageData?.id ?? payload?.id;

      inFlightRef.current = true;
      setIsPending(true);

      try {
        let data;
        if (isCreate) {
          data = await landingPagesService.createLandingPage(payload);
          if (data?.id) {
            setLandingPages((prev) => [
              data,
              ...prev.filter((p) => p.id !== data.id),
            ]);
          }
          notifySuccess("Landing page created successfully");
        } else {
          if (!targetId) {
            throw new Error("Missing landing page ID for update.");
          }
          data = await landingPagesService.updateLandingPage(targetId, payload);
          if (data?.id) {
            setLandingPages((prev) =>
              prev.map((p) => (p.id === data.id ? { ...p, ...data } : p))
            );
          }
          notifySuccess("Landing page saved");
        }

        setRefreshKey((k) => k + 1);
        await onSuccessRef.current?.(data);

        const nextState = {
          success: true,
          data,
          error: null,
          fieldErrors: {},
        };
        setState(nextState);
        return nextState;
      } catch (err) {
        const { message, fieldErrors } = extractApiErrors(err);
        notifyError(message);
        const nextState = {
          success: false,
          data: null,
          error: message,
          fieldErrors,
        };
        setState(nextState);
        return nextState;
      } finally {
        inFlightRef.current = false;
        setIsPending(false);
      }
    },
    [action, pageData?.id, setLandingPages, setRefreshKey]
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
// Landing Page Lifecycle Actions (Publish, Unpublish, Duplicate, Remove, Restore)
// ---------------------------------------------------------------------------

export function useLandingPageActions(onSuccess) {
  const setLandingPages = useSetAtom(landingPagesAtom);
  const setRefreshKey = useSetAtom(landingPagesRefreshAtom);
  const inFlightRef = useRef(false);
  const onSuccessRef = useRef(onSuccess);
  onSuccessRef.current = onSuccess;

  const [actioningId, setActioningId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState(null);

  const runAction = useCallback(
    async ({
      lockId,
      isDelete = false,
      confirmConfig = null,
      fn,
      successMessage,
      actionName,
    }) => {
      if (inFlightRef.current) {
        return {
          blocked: true,
          success: false,
          data: null,
          error: null,
          fieldErrors: {},
        };
      }

      if (confirmConfig) {
        const confirmed = await confirmAction(confirmConfig);
        if (!confirmed) {
          return {
            cancelled: true,
            success: false,
            data: null,
            error: null,
            fieldErrors: {},
          };
        }
      }

      inFlightRef.current = true;
      setActioningId(lockId);
      if (isDelete) setDeletingId(lockId);
      setError(null);

      try {
        const data = await fn();
        setRefreshKey((k) => k + 1);
        if (successMessage) {
          notifySuccess(successMessage);
        }
        await onSuccessRef.current?.(data, actionName);
        return { success: true, data, error: null, fieldErrors: {} };
      } catch (err) {
        const { message, fieldErrors } = extractApiErrors(err);
        setError(message);
        notifyError(message);
        return { success: false, data: null, error: message, fieldErrors };
      } finally {
        inFlightRef.current = false;
        setActioningId(null);
        if (isDelete) setDeletingId(null);
      }
    },
    [setRefreshKey]
  );

  const publish = useCallback(
    (id) =>
      runAction({
        lockId: id,
        actionName: "publish",
        successMessage: "Landing page published",
        fn: async () => {
          const data = await landingPagesService.publishLandingPage(id);
          if (data?.id) {
            setLandingPages((prev) =>
              prev.map((p) => (p.id === data.id ? { ...p, ...data } : p))
            );
          }
          return data;
        },
      }),
    [runAction, setLandingPages]
  );

  const unpublish = useCallback(
    (id) =>
      runAction({
        lockId: id,
        actionName: "unpublish",
        successMessage: "Landing page unpublished",
        fn: async () => {
          const data = await landingPagesService.unpublishLandingPage(id);
          if (data?.id) {
            setLandingPages((prev) =>
              prev.map((p) => (p.id === data.id ? { ...p, ...data } : p))
            );
          }
          return data;
        },
      }),
    [runAction, setLandingPages]
  );

  const duplicate = useCallback(
    (id) =>
      runAction({
        lockId: id,
        actionName: "duplicate",
        successMessage: "Landing page duplicated",
        fn: async () => {
          const data = await landingPagesService.duplicateLandingPage(id);
          if (data?.id) {
            setLandingPages((prev) => [
              data,
              ...prev.filter((p) => p.id !== data.id),
            ]);
          }
          return data;
        },
      }),
    [runAction, setLandingPages]
  );

  const remove = useCallback(
    (id) =>
      runAction({
        lockId: id,
        isDelete: true,
        actionName: "remove",
        successMessage: "Landing page deleted successfully",
        confirmConfig: {
          title: "Delete landing page?",
          text: "This action cannot be undone.",
          confirmText: "Yes, delete it!",
        },
        fn: async () => {
          await landingPagesService.deleteLandingPage(id);
          setLandingPages((prev) => prev.filter((p) => p.id !== id));
          return id;
        },
      }),
    [runAction, setLandingPages]
  );

  const restoreRevision = useCallback(
    (id, revisionId) =>
      runAction({
        lockId: revisionId ?? id,
        actionName: "restoreRevision",
        successMessage: "Revision restored to draft",
        confirmConfig: {
          title: "Restore revision?",
          text: "Your current draft layout will be replaced with this revision.",
          confirmText: "Restore",
          confirmButtonColor: "#2563eb",
        },
        fn: async () => {
          const data = await landingPagesService.restoreRevision(id, revisionId);
          if (data?.id) {
            setLandingPages((prev) =>
              prev.map((p) => (p.id === data.id ? { ...p, ...data } : p))
            );
          }
          return data;
        },
      }),
    [runAction, setLandingPages]
  );

  return {
    publish,
    unpublish,
    duplicate,
    remove,
    restoreRevision,
    actioningId,
    deletingId,
    isPending: actioningId !== null || deletingId !== null,
    error,
  };
}

// ---------------------------------------------------------------------------
// Builder Templates
// ---------------------------------------------------------------------------

export function useBuilderTemplates(schoolId, params = {}) {
  const [templates, setTemplates] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const requestIdRef = useRef(0);

  const { enabled = true, ...queryParams } = params ?? {};
  const paramsKey = JSON.stringify(queryParams);
  const stableParams = useMemo(() => JSON.parse(paramsKey), [paramsKey]);

  const reload = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setIsLoading(true);
    setError("");

    try {
      const requestParams = {
        ...stableParams,
        ...(schoolId ? { school_id: schoolId } : {}),
      };
      const res = await landingPagesService.fetchTemplates(requestParams);
      if (reqId !== requestIdRef.current) return null;
      const list = Array.isArray(res) ? res : (res?.data ?? []);
      setTemplates(list);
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
  }, [schoolId, stableParams]);

  useEffect(() => {
    if (!enabled) {
      setIsLoading(false);
      return undefined;
    }
    reload();
    return () => {
      requestIdRef.current += 1;
    };
  }, [enabled, reload]);

  return { templates, isLoading, error, reload };
}
