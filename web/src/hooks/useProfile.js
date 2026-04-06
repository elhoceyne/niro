import { useActionState, useEffect, useState } from "react";
import {
  fetchProfile,
  clearActivities,
  revokeSession,
  fetchMyTransactions,
  fetchNotifications,
  markAllSeen,
  clearNotifications,
  markSeen,
  changePassword,
} from "@/services/profile.js";

export function useProfile() {
  const [user, setUser] = useState({});
  const BASE = import.meta.env.VITE_API_URL;

  const reload = () => {
    fetchProfile().then((data) => {
      const imgUrl = `${BASE}/files?url=${data?.profile_picture?.url}`;
      window.localStorage.setItem("profile_picture_url", imgUrl);
      setUser(data);
    }).catch(() => {});
  };

  useEffect(() => {
    reload();
  }, []);

  return { user, reload };
}

export function useProfileTransactions(period, grouping) {
  const [transactions, setTransactions] = useState([]);
  const [domain, setDomain] = useState([]);

  useEffect(() => {
    fetchMyTransactions({ period, grouping }).then((data) => {
      const totalValues = (data ?? []).map((t) => parseInt(t.total));
      if (totalValues.length > 0) {
        setDomain([Math.min(...totalValues) - 100, Math.max(...totalValues) + 100]);
      }
      setTransactions(data ?? []);
    }).catch(() => {});
  }, [period, grouping]);

  return { transactions, domain };
}

export function useActivities(onReload) {
  const handleClearActivities = async () => {
    await clearActivities().catch(() => {});
    onReload?.();
  };

  const handleRevokeSession = async (id) => {
    await revokeSession(id).catch(() => {});
    onReload?.();
  };

  return { clearActivities: handleClearActivities, revokeSession: handleRevokeSession };
}

export function useNotifications() {
  const [notifications, setNotifications] = useState([]);
  const [refresh, setRefresh] = useState(0);

  const reload = () => setRefresh((r) => r + 1);

  useEffect(() => {
    fetchNotifications().then(setNotifications).catch(() => {});
  }, [refresh]);

  const handleMarkAllSeen = async () => {
    await markAllSeen().catch(() => {});
    reload();
  };

  const handleClearAll = async () => {
    await clearNotifications().catch(() => {});
    reload();
  };

  const handleMarkSeen = async (id) => {
    await markSeen(id).catch(() => {});
    reload();
  };

  return {
    notifications,
    markAllSeen: handleMarkAllSeen,
    clearAll: handleClearAll,
    markSeen: handleMarkSeen,
  };
}

export function useChangePassword(onSuccess) {
  const [state, dispatch, isPending] = useActionState(async (prev, formData) => {
    try {
      await changePassword(formData);
      onSuccess?.();
      return { success: true };
    } catch {
      return { error: true };
    }
  }, null);

  return { state, dispatch, isPending };
}
