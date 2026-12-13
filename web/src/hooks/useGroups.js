import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { atom, useAtom, useSetAtom } from "jotai";
import { extractApiErrors } from "@/config/axios.js";
import { confirmAction, notifyError, notifySuccess } from "@/utils/feedback.js";
import * as groupsService from "@/services/groups.js";
import { fetchLevels } from "@/services/levels.js";

export const groupsAtom = atom([]);
export const groupsTotalPagesAtom = atom(1);
const groupsRefreshAtom = atom(0);

function withArrayMeta(items, key, meta) {
  const list = Array.isArray(items) ? [...items] : [];
  Object.defineProperties(list, {
    [key]: { value: list, enumerable: false },
    isLoading: { value: meta.isLoading, enumerable: false },
    error: { value: meta.error, enumerable: false },
    reload: { value: meta.reload, enumerable: false },
  });
  return list;
}

// ---------------------------------------------------------------------------
// List
// ---------------------------------------------------------------------------

export function useGroups(params = {}) {
  const {
    page,
    sortBy,
    sortDirection,
    perPage,
    search,
    level_id,
    teacher_id,
  } = params;

  const [groups, setGroups] = useAtom(groupsAtom);
  const [totalPages, setTotalPages] = useAtom(groupsTotalPagesAtom);
  const [refreshKey] = useAtom(groupsRefreshAtom);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const requestIdRef = useRef(0);

  const reload = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setIsLoading(true);
    setError("");
    try {
      const data = await groupsService.fetchGroups({
        page,
        sortBy,
        sortDirection,
        perPage,
        search,
        level_id,
        teacher_id,
      });
      if (reqId !== requestIdRef.current) return null;
      setGroups(data?.data ?? []);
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
  }, [page, sortBy, sortDirection, perPage, search, level_id, teacher_id, setGroups, setTotalPages]);

  useEffect(() => {
    reload();
    return () => {
      requestIdRef.current += 1;
    };
  }, [refreshKey, reload]);

  return { groups, totalPages, isLoading, error, reload };
}

// ---------------------------------------------------------------------------
// Single group fetch (for edit pre-fill & detail view)
// ---------------------------------------------------------------------------

export function useFetchGroup() {
  const [group, setGroup] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const lastArgsRef = useRef(null);

  const load = useCallback(async (id, params = {}) => {
    if (!id) return null;
    lastArgsRef.current = { id, params };
    setIsLoading(true);
    setError("");
    try {
      const data = await groupsService.fetchGroup(id, params);
      setGroup(data);
      return data;
    } catch (err) {
      const { message } = extractApiErrors(err);
      setError(message);
      notifyError(message);
      throw err;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const reload = useCallback(async () => {
    if (!lastArgsRef.current) return null;
    return load(lastArgsRef.current.id, lastArgsRef.current.params);
  }, [load]);

  return { group, isLoading, error, load, reload };
}

export function useGroupDetail(id, { include = "workspace", enabled = true } = {}) {
  const [group, setGroup] = useState(null);
  const [isLoading, setIsLoading] = useState(Boolean(enabled && id));
  const [error, setError] = useState("");
  const requestIdRef = useRef(0);

  const reload = useCallback(async () => {
    if (!id) return null;
    const reqId = ++requestIdRef.current;
    setIsLoading(true);
    setError("");
    try {
      const data = await groupsService.fetchGroup(id, include ? { include } : {});
      if (reqId !== requestIdRef.current) return null;
      setGroup(data ?? null);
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
  }, [id, include]);

  useEffect(() => {
    if (!id || !enabled) {
      setIsLoading(false);
      return;
    }
    reload();
    return () => {
      requestIdRef.current += 1;
    };
  }, [id, enabled, reload]);

  return { group, isLoading, error, reload };
}

// ---------------------------------------------------------------------------
// Create / Update
// ---------------------------------------------------------------------------

export function useGroupMutation(onSuccess) {
  const setRefreshKey = useSetAtom(groupsRefreshAtom);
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
    async ({ id, groupData }) => {
      if (inFlightRef.current) {
        return { blocked: true, success: false, error: null, fieldErrors: {} };
      }
      inFlightRef.current = true;
      setIsPending(true);
      try {
        const data = id
          ? await groupsService.updateGroup(id, groupData)
          : await groupsService.createGroup(groupData);
        notifySuccess(`Group ${id ? "updated" : "created"}`);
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

export function useDeleteGroup() {
  const [groups, setGroups] = useAtom(groupsAtom);
  const setRefreshKey = useSetAtom(groupsRefreshAtom);
  const deletingRef = useRef(false);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState(null);

  const optimisticGroups = useMemo(
    () =>
      deletingId == null
        ? groups
        : groups.map((teacher) => ({
            ...teacher,
            groups: (teacher.groups ?? []).filter((g) => g.id !== deletingId),
          })),
    [groups, deletingId]
  );

  const deleteGroup = useCallback(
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
        await groupsService.deleteGroup(id);
        setGroups((prev) =>
          prev.map((teacher) => ({
            ...teacher,
            groups: (teacher.groups ?? []).filter((g) => g.id !== id),
          }))
        );
        setRefreshKey((k) => k + 1);
        notifySuccess("Group deleted successfully");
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
    [setGroups, setRefreshKey]
  );

  return {
    groups,
    optimisticGroups,
    deleteGroup,
    deletingId,
    isDeleting: deletingId !== null,
    error,
  };
}

// ---------------------------------------------------------------------------
// Group details + member management (InfoGroup)
// ---------------------------------------------------------------------------

export function useGroupDetails(id) {
  const [group, setGroup] = useState({});
  const [unenrolledStudents, setUnenrolledStudents] = useState([]);
  const [members, setMembers] = useState({});
  const [loading, setLoading] = useState(false);
  const [isLoading, setIsLoading] = useState(Boolean(id));
  const [error, setError] = useState("");
  const [removingId, setRemovingId] = useState(null);
  const requestIdRef = useRef(0);
  const mutationRef = useRef(false);

  const reload = useCallback(async () => {
    if (!id) return null;
    const reqId = ++requestIdRef.current;
    setIsLoading(true);
    setError("");
    try {
      const [data, unenrolled] = await Promise.all([
        groupsService.fetchGroup(id),
        groupsService.fetchUnenrolledStudents(id),
      ]);
      if (reqId !== requestIdRef.current) return null;
      setGroup(data ?? {});
      const memberMap = {};
      data?.students?.forEach((s) => {
        memberMap[s.id] = s;
      });
      setMembers(memberMap);
      setUnenrolledStudents(unenrolled ?? []);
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
    if (!id) {
      setIsLoading(false);
      return;
    }
    reload();
    return () => {
      requestIdRef.current += 1;
    };
  }, [id, reload]);

  const addMembers = useCallback(async () => {
    if (mutationRef.current || !group?.id) {
      return { blocked: true, success: false, error: null, fieldErrors: {} };
    }
    mutationRef.current = true;
    setLoading(true);
    setError("");
    try {
      await groupsService.addGroupStudents(group.id, Object.keys(members));
      notifySuccess("Group members updated");
      await reload();
      return { success: true, error: null, fieldErrors: {} };
    } catch (err) {
      const { message, fieldErrors } = extractApiErrors(err);
      setError(message);
      notifyError(message);
      return { success: false, error: message, fieldErrors };
    } finally {
      mutationRef.current = false;
      setLoading(false);
    }
  }, [group?.id, members, reload]);

  const removeMember = useCallback(
    async (studentId) => {
      if (mutationRef.current || !group?.id) {
        return { blocked: true, success: false, error: null, fieldErrors: {} };
      }
      mutationRef.current = true;
      setRemovingId(studentId);
      setError("");
      try {
        await groupsService.removeGroupStudent(group.id, studentId);
        notifySuccess("Group member removed");
        await reload();
        return { success: true, error: null, fieldErrors: {} };
      } catch (err) {
        const { message, fieldErrors } = extractApiErrors(err);
        setError(message);
        notifyError(message);
        return { success: false, error: message, fieldErrors };
      } finally {
        mutationRef.current = false;
        setRemovingId(null);
      }
    },
    [group?.id, reload]
  );

  return {
    group,
    unenrolledStudents,
    members,
    setMembers,
    loading,
    isLoading,
    error,
    removingId,
    addMembers,
    removeMember,
    reload,
  };
}

// ---------------------------------------------------------------------------
// Group sessions (GroupSessions calendar)
// ---------------------------------------------------------------------------

export function useGroupSessions(groupId) {
  const [sessions, setSessions] = useState([]);
  const [isLoading, setIsLoading] = useState(Boolean(groupId));
  const [error, setError] = useState("");
  const requestIdRef = useRef(0);

  const reload = useCallback(async () => {
    if (!groupId) return [];
    const reqId = ++requestIdRef.current;
    setIsLoading(true);
    setError("");
    try {
      const data = await groupsService.fetchGroupSessions(groupId);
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
  }, [groupId]);

  useEffect(() => {
    if (!groupId) {
      setIsLoading(false);
      return;
    }
    reload();
    return () => {
      requestIdRef.current += 1;
    };
  }, [groupId, reload]);

  return useMemo(
    () => withArrayMeta(sessions, "sessions", { isLoading, error, reload }),
    [sessions, isLoading, error, reload]
  );
}

// ---------------------------------------------------------------------------
// Shared dropdown options
// ---------------------------------------------------------------------------

export function useLevelOptions({ page = 1, search = "" } = {}) {
  const [levels, setLevels] = useState([]);
  const [lastPage, setLastPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const requestIdRef = useRef(0);

  const reload = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setIsLoading(true);
    setError("");
    try {
      const data = await fetchLevels({ page, search });
      if (reqId !== requestIdRef.current) return null;
      const mapped = (data?.data ?? []).map((item) => ({
        ...item,
        label: `${item.education ?? ""} ${item.year ?? ""} ${item.specialty ?? ""}`.trim(),
      }));
      setLevels(mapped);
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

  return { levels, lastPage, isLoading, error, reload };
}

export function useTeacherOptions({ page = 1, search = "", level = "" } = {}) {
  const [teachers, setTeachers] = useState([]);
  const [lastPage, setLastPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const requestIdRef = useRef(0);

  const levelParam =
    typeof level === "object" && level !== null ? level.id ?? level.label ?? "" : level;

  const reload = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setIsLoading(true);
    setError("");
    try {
      const data = await groupsService.fetchTeacherOptions({
        page,
        search,
        level: levelParam,
      });
      if (reqId !== requestIdRef.current) return null;
      const mapped = (data?.data ?? []).map((item) => ({
        ...item,
        label: item.user?.firstname ?? "",
      }));
      setTeachers(mapped);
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
  }, [page, search, levelParam]);

  useEffect(() => {
    reload();
    return () => {
      requestIdRef.current += 1;
    };
  }, [reload]);

  return { teachers, lastPage, isLoading, error, reload };
}
