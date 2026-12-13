import { startTransition, useCallback, useEffect, useOptimistic, useRef, useState } from "react";
import { atom, useAtom } from "jotai";
import { extractApiErrors } from "@/config/axios.js";
import { confirmAction, notifyError, notifySuccess } from "@/utils/feedback.js";
import {
  fetchNotifications,
  markNotificationSeen,
  markAllNotificationsSeen,
  deleteNotification,
  clearNotifications,
} from "@/services/notifications.js";

export const notificationsAtom = atom([]);

export function useNotifications({ onNotify } = {}) {
  const [notifications, setNotifications] = useAtom(notificationsAtom);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isPending, setIsPending] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const lockRef = useRef(false);
  const onNotifyRef = useRef(onNotify);
  onNotifyRef.current = onNotify;

  const reload = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchNotifications();
      const list = data?.notifications ?? [];
      setNotifications(list);
      if (data?.notify) onNotifyRef.current?.();
      return list;
    } catch (err) {
      setError(extractApiErrors(err).message);
      return [];
    } finally {
      setIsLoading(false);
    }
  }, [setNotifications]);

  useEffect(() => {
    reload();
  }, [reload]);

  const markSeen = useCallback(
    async (id) => {
      if (!id || lockRef.current) return;
      lockRef.current = true;
      setIsPending(true);
      try {
        await markNotificationSeen(id);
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

  const markAllSeen = useCallback(async () => {
    if (lockRef.current) return;
    lockRef.current = true;
    setIsPending(true);
    try {
      await markAllNotificationsSeen();
      notifySuccess("All notifications marked as seen.");
      await reload();
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    } finally {
      lockRef.current = false;
      setIsPending(false);
    }
  }, [reload]);

  const clearAll = useCallback(async () => {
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

  const removeNotification = useCallback(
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
        setNotifications((prev) => prev.filter((n) => n.id !== id));
        notifySuccess("Notification deleted.");
      } catch (err) {
        notifyError(extractApiErrors(err).message);
      } finally {
        lockRef.current = false;
        setDeletingId(null);
      }
    },
    [setNotifications]
  );

  return {
    notifications,
    isLoading,
    error,
    isPending,
    deletingId,
    reload,
    refetch: reload,
    markSeen,
    markAllSeen,
    clearAll,
    deleteNotification: removeNotification,
  };
}

export function useDeleteNotification(onSuccess) {
  const [notifications, setNotifications] = useAtom(notificationsAtom);
  const [deletingId, setDeletingId] = useState(null);
  const deletingRef = useRef(null);
  const [optimisticNotifications, removeOptimistic] = useOptimistic(
    notifications,
    (state, id) => state.filter((n) => n.id !== id)
  );

  const handleDelete = useCallback(
    async (id) => {
      if (!id || deletingRef.current === id) return;

      const confirmed = await confirmAction({
        title: "Delete notification?",
        text: "This notification will be permanently removed.",
        confirmText: "Yes, delete it!",
      });
      if (!confirmed) return;

      deletingRef.current = id;
      setDeletingId(id);
      startTransition(() => removeOptimistic(id));
      try {
        await deleteNotification(id);
        setNotifications((prev) => prev.filter((n) => n.id !== id));
        notifySuccess("Notification deleted.");
        onSuccess?.(id);
      } catch (err) {
        notifyError(extractApiErrors(err).message);
      } finally {
        deletingRef.current = null;
        setDeletingId(null);
      }
    },
    [onSuccess, removeOptimistic, setNotifications]
  );

  return {
    optimisticNotifications,
    deleteNotification: handleDelete,
    deletingId,
    isPending: deletingId !== null,
  };
}
