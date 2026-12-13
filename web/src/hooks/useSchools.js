import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { atom, useAtom, useSetAtom } from "jotai";
import { extractApiErrors } from "@/config/axios.js";
import {
  activeDepartmentIdAtom,
  activeSchoolIdAtom,
  schoolsAtom,
  setStoredDepartmentId,
  setStoredSchoolId,
} from "@/config/tenantAtoms.js";
import { confirmAction, notifyError, notifySuccess } from "@/utils/feedback.js";
import * as schoolsService from "@/services/schools.js";

export const schoolsTotalPagesAtom = atom(1);
export const schoolsRefreshAtom = atom(0);

const INITIAL_MUTATION_STATE = {
  success: false,
  data: null,
  error: null,
  fieldErrors: {},
};

// ---------------------------------------------------------------------------
// Authenticated Schools List
// ---------------------------------------------------------------------------

export function useSchools(params = {}) {
  const [schools, setSchools] = useAtom(schoolsAtom);
  const [totalPages, setTotalPages] = useAtom(schoolsTotalPagesAtom);
  const [refreshKey] = useAtom(schoolsRefreshAtom);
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
      const res = await schoolsService.fetchSchools(stableParams);
      if (reqId !== requestIdRef.current) return null;
      const list = Array.isArray(res) ? res : (res?.data ?? []);
      setSchools(list);
      setTotalPages(Array.isArray(res) ? 1 : (res?.last_page ?? 1));
      return res;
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
  }, [stableParams, setSchools, setTotalPages]);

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

  return { schools, totalPages, isLoading, error, reload };
}

// ---------------------------------------------------------------------------
// Create / Update School
// ---------------------------------------------------------------------------

export function useSchoolMutation(action, schoolData, onSuccess) {
  const setSchools = useSetAtom(schoolsAtom);
  const setActiveSchoolId = useSetAtom(activeSchoolIdAtom);
  const setActiveDepartmentId = useSetAtom(activeDepartmentIdAtom);
  const setRefreshKey = useSetAtom(schoolsRefreshAtom);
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
      const targetId = schoolData?.id ?? payload?.id;

      inFlightRef.current = true;
      setIsPending(true);

      try {
        let data;
        if (isCreate) {
          data = await schoolsService.createSchool(payload);
          if (data?.id) {
            setSchools((prev) => [data, ...prev.filter((s) => s.id !== data.id)]);
            setStoredSchoolId(data.id);
            setActiveSchoolId(data.id);
            setStoredDepartmentId(null);
            setActiveDepartmentId(null);
          }
          notifySuccess("School created successfully");
        } else {
          if (!targetId) {
            throw new Error("Missing school ID for update.");
          }
          data = await schoolsService.updateSchool(targetId, payload);
          if (data?.id) {
            setSchools((prev) =>
              prev.map((s) => (s.id === data.id ? { ...s, ...data } : s))
            );
          }
          notifySuccess("School updated successfully");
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
    [
      action,
      schoolData?.id,
      setSchools,
      setActiveSchoolId,
      setActiveDepartmentId,
      setRefreshKey,
    ]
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
// Delete School
// ---------------------------------------------------------------------------

export function useDeleteSchool(onSuccess) {
  const setSchools = useSetAtom(schoolsAtom);
  const [activeSchoolId, setActiveSchoolId] = useAtom(activeSchoolIdAtom);
  const setActiveDepartmentId = useSetAtom(activeDepartmentIdAtom);
  const setRefreshKey = useSetAtom(schoolsRefreshAtom);
  const deletingRef = useRef(false);
  const onSuccessRef = useRef(onSuccess);
  onSuccessRef.current = onSuccess;

  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState(null);

  const handleDelete = useCallback(
    async (id) => {
      if (deletingRef.current) {
        return {
          blocked: true,
          success: false,
          data: null,
          error: null,
          fieldErrors: {},
        };
      }

      const confirmed = await confirmAction({
        title: "Delete school?",
        text: "This will delete the school and all of its departments and landing pages. This action cannot be undone.",
        confirmText: "Yes, delete it!",
      });
      if (!confirmed) {
        return {
          cancelled: true,
          success: false,
          data: null,
          error: null,
          fieldErrors: {},
        };
      }

      deletingRef.current = true;
      setDeletingId(id);
      setError(null);

      try {
        await schoolsService.deleteSchool(id);
        setSchools((prev) => prev.filter((s) => s.id !== id));
        if (activeSchoolId === id) {
          setStoredSchoolId(null);
          setActiveSchoolId(null);
          setStoredDepartmentId(null);
          setActiveDepartmentId(null);
        }
        setRefreshKey((k) => k + 1);
        notifySuccess("School deleted successfully");
        await onSuccessRef.current?.(id);
        return { success: true, data: id, error: null, fieldErrors: {} };
      } catch (err) {
        const { message, fieldErrors } = extractApiErrors(err);
        setError(message);
        notifyError(message);
        return { success: false, data: null, error: message, fieldErrors };
      } finally {
        deletingRef.current = false;
        setDeletingId(null);
      }
    },
    [
      activeSchoolId,
      setSchools,
      setActiveSchoolId,
      setActiveDepartmentId,
      setRefreshKey,
    ]
  );

  return {
    deleteSchool: handleDelete,
    deletingId,
    isPending: deletingId !== null,
    isDeleting: deletingId !== null,
    error,
  };
}

// ---------------------------------------------------------------------------
// Switch Active School / Department
// ---------------------------------------------------------------------------

export function useSwitchSchool(onSuccess) {
  const setSchools = useSetAtom(schoolsAtom);
  const setActiveSchoolId = useSetAtom(activeSchoolIdAtom);
  const setActiveDepartmentId = useSetAtom(activeDepartmentIdAtom);
  const inFlightRef = useRef(false);
  const onSuccessRef = useRef(onSuccess);
  onSuccessRef.current = onSuccess;

  const [actioningId, setActioningId] = useState(null);
  const [error, setError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});

  const switchSchool = useCallback(
    async (schoolId, departmentId = null) => {
      if (inFlightRef.current) {
        return {
          blocked: true,
          success: false,
          data: null,
          error: null,
          fieldErrors: {},
        };
      }

      inFlightRef.current = true;
      setActioningId(schoolId);
      setError(null);
      setFieldErrors({});

      try {
        const data = await schoolsService.switchSchool(schoolId, departmentId);
        const nextSchoolId = data?.school?.id ?? schoolId;
        const nextDeptId = departmentId ?? null;

        setStoredSchoolId(nextSchoolId);
        setActiveSchoolId(nextSchoolId);
        setStoredDepartmentId(nextDeptId);
        setActiveDepartmentId(nextDeptId);

        if (data?.school?.id) {
          setSchools((prev) =>
            prev.some((s) => s.id === data.school.id)
              ? prev.map((s) =>
                  s.id === data.school.id ? { ...s, ...data.school } : s
                )
              : prev
          );
        }

        notifySuccess(`Switched to ${data?.school?.name || "school"}`);
        await onSuccessRef.current?.(data);
        return { success: true, data, error: null, fieldErrors: {} };
      } catch (err) {
        const extracted = extractApiErrors(err);
        setError(extracted.message);
        setFieldErrors(extracted.fieldErrors);
        notifyError(extracted.message);
        return {
          success: false,
          data: null,
          error: extracted.message,
          fieldErrors: extracted.fieldErrors,
        };
      } finally {
        inFlightRef.current = false;
        setActioningId(null);
      }
    },
    [setSchools, setActiveSchoolId, setActiveDepartmentId]
  );

  return {
    switchSchool,
    execute: switchSchool,
    actioningId,
    isPending: actioningId !== null,
    error,
    fieldErrors,
  };
}

// ---------------------------------------------------------------------------
// Public Schools Directory
// ---------------------------------------------------------------------------

export function usePublicSchools(params = {}) {
  const [schools, setSchools] = useState([]);
  const [totalPages, setTotalPages] = useState(1);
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
      const res = await schoolsService.fetchPublicSchools(stableParams);
      if (reqId !== requestIdRef.current) return null;
      const list = Array.isArray(res) ? res : (res?.data ?? []);
      setSchools(list);
      setTotalPages(Array.isArray(res) ? 1 : (res?.last_page ?? 1));
      return res;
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
  }, [stableParams]);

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

  return { schools, totalPages, isLoading, error, reload };
}
