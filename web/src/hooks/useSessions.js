import { useActionState, useEffect, useState } from "react";
import { toast } from "react-toastify";
import * as sessionsService from "@/services/sessions.js";
import { fetchAllGroups } from "@/services/groups.js";

// ---------------------------------------------------------------------------
// Sessions list (local state per component)
// ---------------------------------------------------------------------------

export function useSessions() {
  const [sessions, setSessions] = useState([]);

  const load = () => sessionsService.fetchSessions().then(setSessions);

  useEffect(() => { load(); }, []);

  return { sessions, refresh: load };
}

// ---------------------------------------------------------------------------
// Session mutations for ProgramEditing (update, delete, exception)
// ---------------------------------------------------------------------------

export function useSessionActions(refresh) {
  const updateSession = async (id, params) => {
    await sessionsService.updateSession(id, params);
    toast.success("Session Updated", {
      position: "top-center", autoClose: 3000, hideProgressBar: true,
      closeOnClick: true, theme: "light",
    });
  };

  const deleteSession = async (id) => {
    await sessionsService.deleteSession(id);
    toast.success("Session Deleted", {
      position: "top-center", autoClose: 3000, hideProgressBar: true,
      closeOnClick: true, theme: "light",
    });
    refresh?.();
  };

  const addException = async (id, date) => {
    await sessionsService.createException(id, { date });
    toast.success("Session Deleted", {
      position: "top-center", autoClose: 3000, hideProgressBar: true,
      closeOnClick: true, theme: "light",
    });
    refresh?.();
  };

  return { updateSession, deleteSession, addException };
}

// ---------------------------------------------------------------------------
// Create session — for SessionForm
// ---------------------------------------------------------------------------

export function useCreateSession(onSuccess) {
  const [state, dispatch, isPending] = useActionState(
    async (_, { groupId, sessionData }) => {
      try {
        await sessionsService.createSession(groupId, sessionData);
        toast.success("New Session Added", {
          position: "top-center", autoClose: 3000, hideProgressBar: true,
          closeOnClick: true, theme: "light",
        });
        onSuccess?.();
        return { error: null };
      } catch (err) {
        return { error: err?.response?.data?.message ?? "Failed to create session" };
      }
    },
    { error: null },
  );

  return { state, dispatch, isPending };
}

// ---------------------------------------------------------------------------
// Groups dropdown — for SessionForm and ProgramCalendar
// ---------------------------------------------------------------------------

export function useGroupOptions({ page = 1, search = "" } = {}) {
  const [groups, setGroups] = useState([]);
  const [lastPage, setLastPage] = useState(1);

  useEffect(() => {
    fetchAllGroups({ page, search }).then((data) => {
      const mapped = (data?.data ?? []).map((item) => ({
        ...item,
        label: [
          item.teacher?.user?.firstname,
          item.module,
          item.type,
          item.level?.education,
          item.level?.year,
          item.level?.specialty,
        ].filter(Boolean).join(" "),
      }));
      setGroups(mapped);
      setLastPage(data?.last_page ?? 1);
    });
  }, [page, search]);

  return { groups, lastPage };
}

// ---------------------------------------------------------------------------
// Presence sheets — for Attendance
// ---------------------------------------------------------------------------

export function usePresenceSheets(ids, search) {
  const [presences, setPresences] = useState([]);

  const load = () =>
    sessionsService.fetchPresenceSheets({ ids, search }).then(setPresences);

  useEffect(() => { load(); }, [ids, search]);

  return { presences, reload: load };
}

// ---------------------------------------------------------------------------
// Presence actions — for PresenceSheet
// ---------------------------------------------------------------------------

export function usePresenceActions() {
  const markPresence = async (presenceId, studentId) => {
    const res = await sessionsService.markPresence(presenceId, studentId);
    if (res?.message) {
      toast.error(res.message, {
        position: "top-center", autoClose: 3000, hideProgressBar: true,
        closeOnClick: true, theme: "light",
      });
    } else {
      toast.success("Action Completed successfully", {
        position: "top-center", autoClose: 3000, hideProgressBar: true,
        closeOnClick: true, theme: "light",
      });
    }
  };

  const removePresence = async (presenceId, studentId) => {
    await sessionsService.removePresence(presenceId, studentId);
    toast.success("Action Completed successfully", {
      position: "top-center", autoClose: 3000, hideProgressBar: true,
      closeOnClick: true, theme: "light",
    });
  };

  const cancelSession = async (presenceId) => {
    await sessionsService.cancelSession(presenceId);
    toast.success("Action Completed successfully", {
      position: "top-center", autoClose: 3000, hideProgressBar: true,
      closeOnClick: true, theme: "light",
    });
  };

  return { markPresence, removePresence, cancelSession };
}

// ---------------------------------------------------------------------------
// Create presence sheet — for PresenceForm
// ---------------------------------------------------------------------------

export function useCreatePresenceSheet(onSuccess) {
  const create = async (sheetData) => {
    const presence = await sessionsService.createPresenceSheet(sheetData);
    toast.success("Presence Sheet Created", {
      position: "top-center", autoClose: 3000, hideProgressBar: true,
      closeOnClick: true, theme: "light",
    });
    onSuccess?.(presence);
    return presence;
  };

  return { create };
}
