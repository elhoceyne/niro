import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { atom, useAtom } from "jotai";
import { extractApiErrors } from "@/config/axios.js";
import { confirmAction, notifyError, notifySuccess } from "@/utils/feedback.js";
import { fetchTeacher, fetchTeachers, fetchTeacherStudents } from "@/services/teachers.js";
import { createUser, updateUser, deleteUser } from "@/services/users.js";
import { fetchUserExams } from "@/services/students.js";
import { openExam, closeExam, deleteExam } from "@/services/exams.js";

export const teachersAtom = atom([]);
const teachersRefreshAtom = atom(0);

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

export function useTeachers({ page, sortBy, sortDirection, perPage, search, gender } = {}) {
  const [teachers, setTeachers] = useAtom(teachersAtom);
  const [refresh] = useAtom(teachersRefreshAtom);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const requestIdRef = useRef(0);

  const reload = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setIsLoading(true);
    setError("");
    try {
      const data = await fetchTeachers({
        page,
        sortBy,
        sortDirection,
        perPage,
        search,
        gender,
      });
      if (reqId !== requestIdRef.current) return null;
      setTeachers(data?.data ?? []);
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
  }, [page, sortBy, sortDirection, perPage, search, gender, setTeachers]);

  useEffect(() => {
    reload();
    return () => {
      requestIdRef.current += 1;
    };
  }, [refresh, reload]);

  return { teachers, totalPages, isLoading, error, reload };
}

export function useTeacherDetail(id, { month, enabled = true } = {}) {
  const [teacher, setTeacher] = useState(null);
  const [isLoading, setIsLoading] = useState(Boolean(enabled && id));
  const [error, setError] = useState("");
  const requestIdRef = useRef(0);

  const reload = useCallback(async () => {
    if (!id) return null;
    const reqId = ++requestIdRef.current;
    setIsLoading(true);
    setError("");
    try {
      const params = month !== undefined ? { month } : {};
      const data = await fetchTeacher(id, params);
      if (reqId !== requestIdRef.current) return null;
      setTeacher(data ?? null);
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
  }, [id, month]);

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

  return { teacher, isLoading, error, reload };
}

export function useTeacherMutation(action, teacherData, onSuccess) {
  const [, increment] = useAtom(teachersRefreshAtom);
  const inFlightRef = useRef(false);
  const teacherDataRef = useRef(teacherData);
  const onSuccessRef = useRef(onSuccess);
  teacherDataRef.current = teacherData;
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
            ? await createUser({ ...formData, role: "teacher" })
            : await updateUser(teacherDataRef.current.user.id, formData);
        notifySuccess(`Teacher ${action === "add" ? "added" : "updated"}`);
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

export function useDeleteTeacher() {
  const [teachers, setTeachers] = useAtom(teachersAtom);
  const [, increment] = useAtom(teachersRefreshAtom);
  const deletingRef = useRef(false);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState(null);

  const optimisticTeachers = useMemo(
    () =>
      deletingId == null
        ? teachers
        : teachers.filter((t) => t.user?.id !== deletingId && t.id !== deletingId),
    [teachers, deletingId]
  );

  const deleteTeacher = useCallback(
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
        setTeachers((prev) => prev.filter((t) => t.user?.id !== id && t.id !== id));
        notifySuccess("Teacher deleted successfully");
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
    [increment, setTeachers]
  );

  return {
    teachers,
    optimisticTeachers,
    deleteTeacher,
    deletingId,
    isDeleting: deletingId !== null,
    error,
  };
}

export function useTeacherStudents() {
  const [students, setStudents] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const requestIdRef = useRef(0);

  const reload = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setIsLoading(true);
    setError("");
    try {
      const data = await fetchTeacherStudents();
      if (reqId !== requestIdRef.current) return null;
      const list = data ?? [];
      setStudents(list);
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

  return useMemo(
    () => withArrayMeta(students, "students", { isLoading, error, reload }),
    [students, isLoading, error, reload]
  );
}

export function useTeacherExams() {
  const [exams, setExams] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [pendingId, setPendingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const requestIdRef = useRef(0);
  const actionRef = useRef(false);

  const reload = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setIsLoading(true);
    setError("");
    try {
      const data = await fetchUserExams();
      if (reqId !== requestIdRef.current) return null;
      const list = data ?? [];
      setExams(list);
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

  const handleOpenExam = useCallback(
    async (id) => {
      if (actionRef.current) {
        return { blocked: true, success: false, error: null, fieldErrors: {} };
      }
      actionRef.current = true;
      setPendingId(id);
      try {
        await openExam(id);
        notifySuccess("Exam opened successfully");
        await reload();
        return { success: true, error: null, fieldErrors: {} };
      } catch (err) {
        const { message, fieldErrors } = extractApiErrors(err);
        notifyError(message);
        return { success: false, error: message, fieldErrors };
      } finally {
        actionRef.current = false;
        setPendingId(null);
      }
    },
    [reload]
  );

  const handleCloseExam = useCallback(
    async (id) => {
      if (actionRef.current) {
        return { blocked: true, success: false, error: null, fieldErrors: {} };
      }
      actionRef.current = true;
      setPendingId(id);
      try {
        await closeExam(id);
        notifySuccess("Exam closed successfully");
        await reload();
        return { success: true, error: null, fieldErrors: {} };
      } catch (err) {
        const { message, fieldErrors } = extractApiErrors(err);
        notifyError(message);
        return { success: false, error: message, fieldErrors };
      } finally {
        actionRef.current = false;
        setPendingId(null);
      }
    },
    [reload]
  );

  const handleDeleteExam = useCallback(
    async (id) => {
      if (actionRef.current) {
        return { blocked: true, success: false, error: null, fieldErrors: {} };
      }
      const confirmed = await confirmAction({
        title: "Are you sure?",
        text: "Do you really want to delete this exam? This action cannot be undone!",
        confirmText: "Yes, delete it!",
        confirmButtonColor: "#3085d6",
      });
      if (!confirmed) {
        return { cancelled: true, success: false, error: null, fieldErrors: {} };
      }

      actionRef.current = true;
      setDeletingId(id);
      try {
        await deleteExam(id);
        notifySuccess("Exam deleted successfully");
        await reload();
        return { success: true, error: null, fieldErrors: {} };
      } catch (err) {
        const { message, fieldErrors } = extractApiErrors(err);
        notifyError(message);
        return { success: false, error: message, fieldErrors };
      } finally {
        actionRef.current = false;
        setDeletingId(null);
      }
    },
    [reload]
  );

  return {
    exams,
    isLoading,
    error,
    reload,
    pendingId,
    deletingId,
    isPending: pendingId !== null || deletingId !== null,
    openExam: handleOpenExam,
    closeExam: handleCloseExam,
    deleteExam: handleDeleteExam,
  };
}
