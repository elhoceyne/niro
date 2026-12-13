import { useCallback, useEffect, useRef, useState } from "react";
import { atom, useAtom, useSetAtom } from "jotai";
import { extractApiErrors } from "@/config/axios.js";
import {
  activeDepartmentIdAtom,
  setStoredDepartmentId,
} from "@/config/tenantAtoms.js";
import { confirmAction, notifyError, notifySuccess } from "@/utils/feedback.js";
import * as departmentsService from "@/services/departments.js";

export const departmentsAtom = atom([]);
export const departmentsRefreshAtom = atom(0);

const INITIAL_MUTATION_STATE = {
  success: false,
  data: null,
  error: null,
  fieldErrors: {},
};

// ---------------------------------------------------------------------------
// List Departments
// ---------------------------------------------------------------------------

export function useDepartments(schoolId) {
  const [departments, setDepartments] = useAtom(departmentsAtom);
  const [refreshKey] = useAtom(departmentsRefreshAtom);
  const [isLoading, setIsLoading] = useState(Boolean(schoolId));
  const [error, setError] = useState("");
  const requestIdRef = useRef(0);

  const reload = useCallback(async () => {
    if (!schoolId) {
      requestIdRef.current += 1;
      setDepartments([]);
      setIsLoading(false);
      setError("");
      return [];
    }

    const reqId = ++requestIdRef.current;
    setIsLoading(true);
    setError("");

    try {
      const res = await departmentsService.fetchDepartments(schoolId);
      if (reqId !== requestIdRef.current) return null;
      const list = Array.isArray(res) ? res : (res?.data ?? []);
      setDepartments(list);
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
  }, [schoolId, setDepartments]);

  useEffect(() => {
    reload();
    return () => {
      requestIdRef.current += 1;
    };
  }, [refreshKey, reload]);

  return { departments, isLoading, error, reload };
}

// ---------------------------------------------------------------------------
// Create / Update Department
// ---------------------------------------------------------------------------

export function useDepartmentMutation(schoolId, action, deptData, onSuccess) {
  const setDepartments = useSetAtom(departmentsAtom);
  const setRefreshKey = useSetAtom(departmentsRefreshAtom);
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
      const targetId = deptData?.id ?? payload?.id;

      inFlightRef.current = true;
      setIsPending(true);

      try {
        if (!schoolId) {
          throw new Error("Missing school ID.");
        }

        let data;
        if (isCreate) {
          data = await departmentsService.createDepartment(schoolId, payload);
          if (data?.id) {
            setDepartments((prev) => [
              ...prev.filter((d) => d.id !== data.id),
              data,
            ]);
          }
          notifySuccess("Department created successfully");
        } else {
          if (!targetId) {
            throw new Error("Missing department ID for update.");
          }
          data = await departmentsService.updateDepartment(
            schoolId,
            targetId,
            payload
          );
          if (data?.id) {
            setDepartments((prev) =>
              prev.map((d) => (d.id === data.id ? { ...d, ...data } : d))
            );
          }
          notifySuccess("Department updated successfully");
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
    [schoolId, action, deptData?.id, setDepartments, setRefreshKey]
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
// Delete Department
// ---------------------------------------------------------------------------

export function useDeleteDepartment(schoolId, onSuccess) {
  const setDepartments = useSetAtom(departmentsAtom);
  const [activeDepartmentId, setActiveDepartmentId] = useAtom(
    activeDepartmentIdAtom
  );
  const setRefreshKey = useSetAtom(departmentsRefreshAtom);
  const deletingRef = useRef(false);
  const onSuccessRef = useRef(onSuccess);
  onSuccessRef.current = onSuccess;

  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState(null);

  const handleDelete = useCallback(
    async (departmentId) => {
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
        title: "Delete department?",
        text: "This will delete the department and unlink its pages. This action cannot be undone.",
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
      setDeletingId(departmentId);
      setError(null);

      try {
        if (!schoolId) {
          throw new Error("Missing school ID.");
        }
        await departmentsService.deleteDepartment(schoolId, departmentId);
        setDepartments((prev) => prev.filter((d) => d.id !== departmentId));
        if (activeDepartmentId === departmentId) {
          setStoredDepartmentId(null);
          setActiveDepartmentId(null);
        }
        setRefreshKey((k) => k + 1);
        notifySuccess("Department deleted successfully");
        await onSuccessRef.current?.(departmentId);
        return {
          success: true,
          data: departmentId,
          error: null,
          fieldErrors: {},
        };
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
      schoolId,
      activeDepartmentId,
      setDepartments,
      setActiveDepartmentId,
      setRefreshKey,
    ]
  );

  return {
    deleteDepartment: handleDelete,
    deletingId,
    isPending: deletingId !== null,
    isDeleting: deletingId !== null,
    error,
  };
}

// ---------------------------------------------------------------------------
// Reorder Departments
// ---------------------------------------------------------------------------

export function useReorderDepartments(schoolId, onSuccess) {
  const setDepartments = useSetAtom(departmentsAtom);
  const setRefreshKey = useSetAtom(departmentsRefreshAtom);
  const inFlightRef = useRef(false);
  const onSuccessRef = useRef(onSuccess);
  onSuccessRef.current = onSuccess;

  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});

  const reorder = useCallback(
    async (order) => {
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
      setIsPending(true);
      setError(null);
      setFieldErrors({});

      try {
        if (!schoolId) {
          throw new Error("Missing school ID.");
        }
        const data = await departmentsService.reorderDepartments(schoolId, order);
        const list = Array.isArray(data) ? data : (data?.data ?? []);
        setDepartments(list);
        setRefreshKey((k) => k + 1);
        notifySuccess("Departments reordered");
        await onSuccessRef.current?.(list);
        return { success: true, data: list, error: null, fieldErrors: {} };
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
        setIsPending(false);
      }
    },
    [schoolId, setDepartments, setRefreshKey]
  );

  return {
    reorder,
    execute: reorder,
    isPending,
    error,
    fieldErrors,
  };
}
