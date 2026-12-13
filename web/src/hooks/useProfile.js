import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "zod";
import { extractApiErrors } from "@/config/axios.js";
import { confirmAction, notifyError, notifySuccess } from "@/utils/feedback.js";
import { passwordSchema, requiredString, validateSchema } from "@/utils/validation.js";
import { getFileUrl } from "@/services/files.js";
import {
  fetchProfile,
  clearActivities,
  revokeSession,
  fetchMyTransactions,
  fetchNotifications,
  markAllSeen,
  clearNotifications,
  markSeen,
  deleteNotification,
  changePassword,
} from "@/services/profile.js";

const changePasswordSchema = z
  .object({
    old_password: requiredString("Current password"),
    password: passwordSchema,
    password_confirmation: requiredString("Password confirmation"),
  })
  .refine((vals) => vals.password === vals.password_confirmation, {
    path: ["password_confirmation"],
    message: "Passwords do not match",
  });

export function useProfile(params = { include: "full" }) {
  const [user, setUser] = useState({});
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const paramsKey = JSON.stringify(params ?? {});

  const reload = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const parsedParams = JSON.parse(paramsKey);
      const data = await fetchProfile(parsedParams);
      if (data?.profile_picture?.url) {
        window.localStorage.setItem("profile_picture_url", getFileUrl(data.profile_picture.url));
      }
      setUser(data ?? {});
      return data;
    } catch (err) {
      setError(extractApiErrors(err).message);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [paramsKey]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { user, isLoading, error, reload, refetch: reload };
}

export function useProfileTransactions(period, grouping) {
  const [transactions, setTransactions] = useState([]);
  const [domain, setDomain] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const reload = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchMyTransactions({ period, grouping });
      const list = data ?? [];
      const totalValues = list.map((t) => parseInt(t.total, 10)).filter(Number.isFinite);
      if (totalValues.length > 0) {
        setDomain([Math.min(...totalValues) - 100, Math.max(...totalValues) + 100]);
      } else {
        setDomain([]);
      }
      setTransactions(list);
      return list;
    } catch (err) {
      setError(extractApiErrors(err).message);
      return [];
    } finally {
      setIsLoading(false);
    }
  }, [period, grouping]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { transactions, domain, isLoading, error, reload, refetch: reload };
}

export function useActivities(onReload) {
  const [isClearing, setIsClearing] = useState(false);
  const [revokingId, setRevokingId] = useState(null);
  const clearingRef = useRef(false);
  const revokingRef = useRef(null);

  const handleClearActivities = useCallback(async () => {
    if (clearingRef.current) return;
    const confirmed = await confirmAction({
      title: "Clear inactive sessions?",
      text: "This will remove all inactive session records.",
      confirmText: "Clear sessions",
    });
    if (!confirmed) return;

    clearingRef.current = true;
    setIsClearing(true);
    try {
      await clearActivities();
      notifySuccess("Inactive sessions cleared.");
      onReload?.();
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    } finally {
      clearingRef.current = false;
      setIsClearing(false);
    }
  }, [onReload]);

  const handleRevokeSession = useCallback(
    async (id) => {
      if (!id || revokingRef.current === id) return;
      const confirmed = await confirmAction({
        title: "Revoke this session?",
        text: "This device will be signed out.",
        confirmText: "Revoke",
      });
      if (!confirmed) return;

      revokingRef.current = id;
      setRevokingId(id);
      try {
        await revokeSession(id);
        notifySuccess("Session revoked.");
        onReload?.();
      } catch (err) {
        notifyError(extractApiErrors(err).message);
      } finally {
        revokingRef.current = null;
        setRevokingId(null);
      }
    },
    [onReload]
  );

  return {
    clearActivities: handleClearActivities,
    revokeSession: handleRevokeSession,
    isClearing,
    revokingId,
  };
}

export function useNotifications() {
  const [notifications, setNotifications] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isPending, setIsPending] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const lockRef = useRef(false);

  const reload = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchNotifications();
      const list = Array.isArray(data) ? data : data?.notifications ?? [];
      setNotifications(list);
      return list;
    } catch (err) {
      setError(extractApiErrors(err).message);
      return [];
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const handleMarkAllSeen = useCallback(async () => {
    if (lockRef.current) return;
    lockRef.current = true;
    setIsPending(true);
    try {
      await markAllSeen();
      notifySuccess("All notifications marked as seen.");
      await reload();
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    } finally {
      lockRef.current = false;
      setIsPending(false);
    }
  }, [reload]);

  const handleClearAll = useCallback(async () => {
    if (lockRef.current) return;
    const confirmed = await confirmAction({
      title: "Clear read notifications?",
      text: "This removes notifications you have already seen.",
      confirmText: "Clear all",
    });
    if (!confirmed) return;

    lockRef.current = true;
    setIsPending(true);
    try {
      await clearNotifications();
      notifySuccess("Notifications cleared.");
      await reload();
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    } finally {
      lockRef.current = false;
      setIsPending(false);
    }
  }, [reload]);

  const handleMarkSeen = useCallback(
    async (id) => {
      if (!id || lockRef.current) return;
      lockRef.current = true;
      setIsPending(true);
      try {
        await markSeen(id);
        await reload();
      } catch (err) {
        notifyError(extractApiErrors(err).message);
      } finally {
        lockRef.current = false;
        setIsPending(false);
      }
    },
    [reload]
  );

  const handleDeleteNotification = useCallback(
    async (id) => {
      if (!id || lockRef.current) return;
      const confirmed = await confirmAction({
        title: "Delete notification?",
        text: "This notification will be permanently removed.",
        confirmText: "Delete",
      });
      if (!confirmed) return;

      lockRef.current = true;
      setDeletingId(id);
      try {
        await deleteNotification(id);
        notifySuccess("Notification deleted.");
        await reload();
      } catch (err) {
        notifyError(extractApiErrors(err).message);
      } finally {
        lockRef.current = false;
        setDeletingId(null);
      }
    },
    [reload]
  );

  return {
    notifications,
    isLoading,
    error,
    isPending,
    deletingId,
    reload,
    refetch: reload,
    markAllSeen: handleMarkAllSeen,
    clearAll: handleClearAll,
    markSeen: handleMarkSeen,
    deleteNotification: handleDeleteNotification,
  };
}

export function useChangePassword(onSuccess) {
  const [state, setState] = useState({ success: false, error: null, fieldErrors: {} });
  const [isPending, setIsPending] = useState(false);
  const inFlightRef = useRef(false);

  const dispatch = useCallback(
    async (payload) => {
      if (inFlightRef.current) return state;

      const raw =
        payload instanceof FormData
          ? {
              old_password: String(payload.get("old_password") ?? ""),
              password: String(payload.get("password") ?? ""),
              password_confirmation: String(payload.get("password_confirmation") ?? ""),
            }
          : {
              old_password: String(payload?.old_password ?? ""),
              password: String(payload?.password ?? ""),
              password_confirmation: String(payload?.password_confirmation ?? ""),
            };

      const validation = validateSchema(changePasswordSchema, raw);
      if (!validation.success) {
        const nextState = {
          success: false,
          error: validation.message,
          fieldErrors: validation.fieldErrors,
        };
        setState(nextState);
        notifyError(validation.message);
        return nextState;
      }

      inFlightRef.current = true;
      setIsPending(true);
      try {
        await changePassword(validation.data);
        const nextState = { success: true, error: null, fieldErrors: {} };
        setState(nextState);
        notifySuccess("Password updated successfully.");
        onSuccess?.();
        return nextState;
      } catch (err) {
        const { message, fieldErrors } = extractApiErrors(err);
        const nextState = { success: false, error: message, fieldErrors };
        setState(nextState);
        notifyError(message);
        return nextState;
      } finally {
        inFlightRef.current = false;
        setIsPending(false);
      }
    },
    [onSuccess, state]
  );

  return {
    state,
    dispatch,
    isPending,
    error: state?.error ?? null,
    fieldErrors: state?.fieldErrors ?? {},
  };
}

export const usePasswordChange = useChangePassword;
