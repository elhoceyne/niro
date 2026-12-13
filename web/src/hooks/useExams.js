import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { atom, useAtom, useSetAtom } from "jotai";
import { extractApiErrors } from "@/config/axios.js";
import { confirmAction, notifyError, notifySuccess } from "@/utils/feedback.js";
import * as examsService from "@/services/exams.js";

export const examsAtom = atom([]);
const examsRefreshAtom = atom(0);

// ---------------------------------------------------------------------------
// List
// ---------------------------------------------------------------------------

export function useExams() {
  const [exams, setExams] = useAtom(examsAtom);
  const [refreshKey] = useAtom(examsRefreshAtom);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const requestIdRef = useRef(0);

  const reload = useCallback(async () => {
    const reqId = ++requestIdRef.current;
    setIsLoading(true);
    setError("");
    try {
      const data = await examsService.fetchExams();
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
  }, [setExams]);

  useEffect(() => {
    reload();
    return () => {
      requestIdRef.current += 1;
    };
  }, [refreshKey, reload]);

  return { exams, isLoading, error, reload };
}

// ---------------------------------------------------------------------------
// Single exam (with audio blob URL decoding)
// ---------------------------------------------------------------------------

export function useExam(id) {
  const [exam, setExam] = useState({});
  const [isLoading, setIsLoading] = useState(Boolean(id));
  const [error, setError] = useState("");
  const requestIdRef = useRef(0);
  const blobUrlsRef = useRef([]);

  const revokeBlobUrls = useCallback(() => {
    for (const url of blobUrlsRef.current) {
      URL.revokeObjectURL(url);
    }
    blobUrlsRef.current = [];
  }, []);

  const reload = useCallback(async () => {
    if (!id) return null;
    const reqId = ++requestIdRef.current;
    setIsLoading(true);
    setError("");
    try {
      const data = await examsService.fetchExam(id);
      if (reqId !== requestIdRef.current) return null;
      revokeBlobUrls();
      const createdUrls = [];
      const normalized = { ...(data ?? {}) };
      if (Array.isArray(normalized.questions)) {
        normalized.questions = normalized.questions.map((q) => {
          if (q.audio?.content) {
            const binary = atob(q.audio.content);
            const bytes = new Uint8Array(binary.length);
            for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
            const blob = new Blob([bytes], { type: `audio/${q.audio.extension}` });
            const url = URL.createObjectURL(blob);
            createdUrls.push(url);
            return { ...q, audio_url: url };
          }
          return q;
        });
      }
      blobUrlsRef.current = createdUrls;
      setExam(normalized);
      return normalized;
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
  }, [id, revokeBlobUrls]);

  useEffect(() => {
    if (!id) {
      setIsLoading(false);
      return;
    }
    reload();
    return () => {
      requestIdRef.current += 1;
      revokeBlobUrls();
    };
  }, [id, reload, revokeBlobUrls]);

  return useMemo(
    () => ({ ...exam, exam, isLoading, error, reload }),
    [exam, isLoading, error, reload]
  );
}

// ---------------------------------------------------------------------------
// Single exam without audio processing (for TakeExam)
// ---------------------------------------------------------------------------

export function useExamRaw(id) {
  const [exam, setExam] = useState({});
  const [isLoading, setIsLoading] = useState(Boolean(id));
  const [error, setError] = useState("");
  const requestIdRef = useRef(0);

  const reload = useCallback(async () => {
    if (!id) return null;
    const reqId = ++requestIdRef.current;
    setIsLoading(true);
    setError("");
    try {
      const data = await examsService.fetchExam(id);
      if (reqId !== requestIdRef.current) return null;
      const normalized = data ?? {};
      setExam(normalized);
      return normalized;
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

  return useMemo(
    () => ({ ...exam, exam, isLoading, error, reload }),
    [exam, isLoading, error, reload]
  );
}

// ---------------------------------------------------------------------------
// Open / Close / Delete actions
// ---------------------------------------------------------------------------

export function useExamActions() {
  const setRefreshKey = useSetAtom(examsRefreshAtom);
  const actionRef = useRef(false);
  const [pendingId, setPendingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState(null);

  const refresh = useCallback(() => setRefreshKey((k) => k + 1), [setRefreshKey]);

  const openExam = useCallback(
    async (id) => {
      if (actionRef.current) {
        return { blocked: true, success: false, error: null, fieldErrors: {} };
      }
      actionRef.current = true;
      setPendingId(id);
      setError(null);
      try {
        await examsService.openExam(id);
        notifySuccess("Exam opened successfully");
        refresh();
        return { success: true, error: null, fieldErrors: {} };
      } catch (err) {
        const { message, fieldErrors } = extractApiErrors(err);
        setError(message);
        notifyError(message);
        return { success: false, error: message, fieldErrors };
      } finally {
        actionRef.current = false;
        setPendingId(null);
      }
    },
    [refresh]
  );

  const closeExam = useCallback(
    async (id) => {
      if (actionRef.current) {
        return { blocked: true, success: false, error: null, fieldErrors: {} };
      }
      actionRef.current = true;
      setPendingId(id);
      setError(null);
      try {
        await examsService.closeExam(id);
        notifySuccess("Exam closed successfully");
        refresh();
        return { success: true, error: null, fieldErrors: {} };
      } catch (err) {
        const { message, fieldErrors } = extractApiErrors(err);
        setError(message);
        notifyError(message);
        return { success: false, error: message, fieldErrors };
      } finally {
        actionRef.current = false;
        setPendingId(null);
      }
    },
    [refresh]
  );

  const deleteExam = useCallback(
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
      setError(null);
      try {
        await examsService.deleteExam(id);
        notifySuccess("Exam deleted successfully");
        refresh();
        return { success: true, error: null, fieldErrors: {} };
      } catch (err) {
        const { message, fieldErrors } = extractApiErrors(err);
        setError(message);
        notifyError(message);
        return { success: false, error: message, fieldErrors };
      } finally {
        actionRef.current = false;
        setDeletingId(null);
      }
    },
    [refresh]
  );

  return {
    openExam,
    closeExam,
    deleteExam,
    pendingId,
    deletingId,
    isPending: pendingId !== null || deletingId !== null,
    error,
  };
}

// ---------------------------------------------------------------------------
// Create exam
// ---------------------------------------------------------------------------

export function useCreateExam(onSuccess) {
  const setRefreshKey = useSetAtom(examsRefreshAtom);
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
    async (examData) => {
      if (inFlightRef.current) {
        return { blocked: true, success: false, error: null, fieldErrors: {} };
      }
      inFlightRef.current = true;
      setIsPending(true);
      try {
        const data = await examsService.createExam(examData);
        notifySuccess("Exam created successfully");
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

export function useExamMutation(onSuccess) {
  return useCreateExam(onSuccess);
}

// ---------------------------------------------------------------------------
// Submit exam answers
// ---------------------------------------------------------------------------

export function useSubmitExam(examId, onSuccess) {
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
    async ({ answers }) => {
      if (inFlightRef.current) {
        return { blocked: true, success: false, error: null, fieldErrors: {} };
      }
      inFlightRef.current = true;
      setIsPending(true);
      try {
        const data = await examsService.submitAnswers(examId, { answers });
        notifySuccess("Exam Finished");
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
    [examId]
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
// Student exams
// ---------------------------------------------------------------------------

export function useStudentExams(studentId) {
  const [student, setStudent] = useState({});
  const [isLoading, setIsLoading] = useState(Boolean(studentId));
  const [error, setError] = useState("");
  const requestIdRef = useRef(0);

  const reload = useCallback(async () => {
    if (!studentId) return null;
    const reqId = ++requestIdRef.current;
    setIsLoading(true);
    setError("");
    try {
      const data = await examsService.fetchStudentExams(studentId);
      if (reqId !== requestIdRef.current) return null;
      const normalized = data ?? {};
      setStudent(normalized);
      return normalized;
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
    () => ({ ...student, student, isLoading, error, reload }),
    [student, isLoading, error, reload]
  );
}
