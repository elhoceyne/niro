import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { atom, useAtom } from "jotai";
import { extractApiErrors } from "@/config/axios.js";
import { confirmAction, notifyError, notifySuccess } from "@/utils/feedback.js";
import {
  fetchStudents,
  fetchStudent,
  fetchStudentCheckouts,
  fetchUnenrolledGroups,
  fetchStudentGroups,
  registerInGroups,
  fetchUserGroups,
  fetchUserExams,
} from "@/services/students.js";
import { createUser, updateUser } from "@/services/users.js";

export const studentsAtom = atom([]);
const studentsRefreshAtom = atom(0);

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

export function useStudents(params = {}) {
  const {
    page,
    sortBy,
    sortDirection,
    perPage,
    search,
    level_id,
    gender,
    enabled = true,
  } = params;

  const [students, setStudents] = useAtom(studentsAtom);
  const [refresh] = useAtom(studentsRefreshAtom);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(Boolean(enabled));
  const [error, setError] = useState("");
  const requestIdRef = useRef(0);

  const reload = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setIsLoading(true);
    setError("");
    try {
      const data = await fetchStudents({
        page,
        sortBy,
        sortDirection,
        perPage,
        search,
        level_id,
        gender,
      });
      if (reqId !== requestIdRef.current) return null;
      const list = Array.isArray(data) ? data : data?.data ?? [];
      setStudents(list);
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
  }, [page, sortBy, sortDirection, perPage, search, level_id, gender, setStudents]);

  useEffect(() => {
    if (!enabled) {
      setIsLoading(false);
      return;
    }
    reload();
    return () => {
      requestIdRef.current += 1;
    };
  }, [enabled, refresh, reload]);

  return { students, totalPages, isLoading, error, reload };
}

export function useStudentDetail(id, { include = "full", enabled = true } = {}) {
  const [student, setStudent] = useState(null);
  const [isLoading, setIsLoading] = useState(Boolean(enabled && id));
  const [error, setError] = useState("");
  const requestIdRef = useRef(0);

  const reload = useCallback(async () => {
    if (!id) return null;
    const reqId = ++requestIdRef.current;
    setIsLoading(true);
    setError("");
    try {
      const data = await fetchStudent(id, include ? { include } : {});
      if (reqId !== requestIdRef.current) return null;
      setStudent(data ?? null);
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

  return { student, isLoading, error, reload };
}

export function useStudentCheckouts(studentId, params = {}) {
  const { group_id, step, enabled = true } = params ?? {};
  const [checkouts, setCheckouts] = useState([]);
  const [isLoading, setIsLoading] = useState(Boolean(enabled && studentId));
  const [error, setError] = useState("");
  const requestIdRef = useRef(0);

  const reload = useCallback(async () => {
    if (!studentId) return [];
    const reqId = ++requestIdRef.current;
    setIsLoading(true);
    setError("");
    try {
      const query = group_id !== undefined ? { group_id } : {};
      const data = await fetchStudentCheckouts(studentId, query);
      if (reqId !== requestIdRef.current) return null;
      const list = data ?? [];
      setCheckouts(list);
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
  }, [studentId, group_id]);

  useEffect(() => {
    if (!studentId || !enabled) {
      setIsLoading(false);
      return;
    }
    reload();
    return () => {
      requestIdRef.current += 1;
    };
  }, [studentId, enabled, step, reload]);

  return { checkouts, isLoading, error, reload };
}

export function useStudentMutation(action, studentData, onSuccess) {
  const [, increment] = useAtom(studentsRefreshAtom);
  const inFlightRef = useRef(false);
  const studentDataRef = useRef(studentData);
  const onSuccessRef = useRef(onSuccess);
  studentDataRef.current = studentData;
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
        let result;
        if (action === "add") {
          result = await createUser({ ...formData, role: "student" });
          increment((r) => r + 1);
          await onSuccessRef.current?.(result?.user_id, result);
        } else {
          result = await updateUser(studentDataRef.current.user.id, formData);
          increment((r) => r + 1);
          await onSuccessRef.current?.(result);
        }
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

export function useUnenrolledGroups(studentId) {
  const [groups, setGroups] = useState([]);
  const [isLoading, setIsLoading] = useState(Boolean(studentId));
  const [error, setError] = useState("");
  const requestIdRef = useRef(0);

  const reload = useCallback(async () => {
    if (!studentId) return [];
    const reqId = ++requestIdRef.current;
    setIsLoading(true);
    setError("");
    try {
      const data = await fetchUnenrolledGroups(studentId);
      if (reqId !== requestIdRef.current) return null;
      const list = data ?? [];
      setGroups(list);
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
  }, [studentId]);

  useEffect(() => {
    if (!studentId) {
      setIsLoading(false);
      return;
    }
    reload();
    return () => {
      requestIdRef.current += 1;
    };
  }, [studentId, reload]);

  return useMemo(
    () => withArrayMeta(groups, "groups", { isLoading, error, reload }),
    [groups, isLoading, error, reload]
  );
}

export function useStudentGroups(studentId) {
  const [groups, setGroups] = useState([]);
  const [isLoading, setIsLoading] = useState(Boolean(studentId));
  const [error, setError] = useState("");
  const requestIdRef = useRef(0);

  const reload = useCallback(async () => {
    if (!studentId) return [];
    const reqId = ++requestIdRef.current;
    setIsLoading(true);
    setError("");
    try {
      const data = await fetchStudentGroups(studentId);
      if (reqId !== requestIdRef.current) return null;
      const list = data ?? [];
      setGroups(list);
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
  }, [studentId]);

  useEffect(() => {
    if (!studentId) {
      setIsLoading(false);
      return;
    }
    reload();
    return () => {
      requestIdRef.current += 1;
    };
  }, [studentId, reload]);

  return { groups, isLoading, error, reload };
}

export function useRegisterInGroups(studentId, onSuccess) {
  const inFlightRef = useRef(false);
  const onSuccessRef = useRef(onSuccess);
  onSuccessRef.current = onSuccess;

  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});

  const register = useCallback(
    async (groups) => {
      if (inFlightRef.current) {
        return { blocked: true, success: false, error: null, fieldErrors: {} };
      }

      for (const key of Object.keys(groups ?? {})) {
        const group = groups[key];
        if ((group.students?.length ?? 0) >= group.capacity) {
          const confirmed = await confirmAction({
            title: "Max class members",
            text: `This group: ${group.teacher?.user?.firstname ?? ""} ${group.module ?? ""}: ${group.level?.year ?? ""} ${group.level?.education ?? ""} ${group.level?.specialty ?? ""} reached max class members`,
            icon: "warning",
            confirmText: "Confirm",
            cancelText: "Cancel",
            confirmButtonColor: "#3085d6",
          });
          if (!confirmed) {
            return { cancelled: true, success: false, error: null, fieldErrors: {} };
          }
        }
      }

      inFlightRef.current = true;
      setIsPending(true);
      setError(null);
      setFieldErrors({});
      try {
        const data = await registerInGroups(studentId, Object.values(groups ?? {}));
        notifySuccess("Group added successfully");
        await onSuccessRef.current?.(data);
        return { success: true, data, error: null, fieldErrors: {} };
      } catch (err) {
        const extracted = extractApiErrors(err);
        setError(extracted.message);
        setFieldErrors(extracted.fieldErrors);
        notifyError(extracted.message || "Failed to add group");
        return {
          success: false,
          error: extracted.message,
          fieldErrors: extracted.fieldErrors,
        };
      } finally {
        inFlightRef.current = false;
        setIsPending(false);
      }
    },
    [studentId]
  );

  return { register, isPending, error, fieldErrors };
}

export function useCheckoutsForStudent(studentId, step) {
  const { checkouts, isLoading, error, reload } = useStudentCheckouts(studentId, { step });

  return useMemo(
    () => withArrayMeta(checkouts, "checkouts", { isLoading, error, reload }),
    [checkouts, isLoading, error, reload]
  );
}

export function useUserGroups() {
  const [groups, setGroups] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const requestIdRef = useRef(0);

  const reload = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setIsLoading(true);
    setError("");
    try {
      const data = await fetchUserGroups();
      if (reqId !== requestIdRef.current) return null;
      const list = data ?? [];
      setGroups(list);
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
    () => withArrayMeta(groups, "groups", { isLoading, error, reload }),
    [groups, isLoading, error, reload]
  );
}

export function useUserExams() {
  const [exams, setExams] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const requestIdRef = useRef(0);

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

  return useMemo(
    () => withArrayMeta(exams, "exams", { isLoading, error, reload }),
    [exams, isLoading, error, reload]
  );
}
