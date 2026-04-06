import { useEffect } from "react";
import { atom, useAtom } from "jotai";
import { fetchNotifications } from "@/services/notifications.js";

export const notificationsAtom = atom([]);

export function useNotifications({ onNotify } = {}) {
  const [notifications, setNotifications] = useAtom(notificationsAtom);

  const reload = () => {
    fetchNotifications().then((data) => {
      setNotifications(data.notifications ?? []);
      if (data.notify) onNotify?.();
    }).catch(() => {});
  };

  useEffect(() => {
    reload();
  }, []);

  return { notifications, reload };
}
