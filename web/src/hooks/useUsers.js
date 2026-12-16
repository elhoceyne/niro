import { startTransition, useCallback, useEffect, useOptimistic, useRef, useState } from "react";
import { atom, useAtom, useAtomValue, useSetAtom } from "jotai";
import { z } from "zod";
import { activeSchoolIdAtom } from "@/config/tenantAtoms.js";
import { extractApiErrors } from "@/config/axios.js";
import { confirmAction, notifyError, notifySuccess } from "@/utils/feedback.js";
import { emailSchema, requiredString, validateSchema } from "@/utils/validation.js";
import {
  fetchUsers,
  fetchUser,
  createUser,
  updateUser,
  deleteUser,
  updateProfile,
  changePhoto,
  fetchUserTransactions,
  fetchStudentCheckouts,
  payCheckouts,
  payBySession,
  payInscriptionFee,
  fetchTeacher,
  fetchUserReceipts,
} from "@/services/users.js";

export const usersAtom = atom([]);
export const usersLoadingAtom = atom(false);
export const usersErrorAtom = atom(null);
const usersRefreshAtom = atom(0);

const INITIAL_MUTATION_STATE = { success: false, error: null, fieldErrors: {} };

function useAsyncMutation(executor, onSuccess) {
  const [state, setState] = useState(INITIAL_MUTATION_STATE);
  const [isPending, setIsPending] = useState(false);
  const inFlightRef = useRef(false);

  const dispatch = useCallback(
    async (payload) => {
      if (inFlightRef.current) return state;

      inFlightRef.current = true;
      setIsPending(true);
      try {
        const result = await executor(payload);
        if (result && result.__validationError) {
          const nextState = {
            success: false,
            error: result.message,
            fieldErrors: result.fieldErrors,
          };
          setState(nextState);
          notifyError(result.message);
          return nextState;
        }
        const nextState = { success: true, error: null, fieldErrors: {} };
        setState(nextState);
        onSuccess?.(result);
        return nextState;
      } catch (err) {
        const { message, fieldErrors } = extractApiErrors(err);
        const nextState = { success: false, error: message, fieldErrors };
        setState(nextState);
        notifyError(message);
        return nextState;
      } finally {
        inFlightRef.current = false;
        setIsPending(false);
      }
    },
    [executor, onSuccess, state]
  );

  return {
    state,
    dispatch,
    isPending,
    error: state?.error ?? null,
    fieldErrors: state?.fieldErrors ?? {},
  };
}

function useUsersState(
  { page, sortBy, sortDirection, perPage, search, gender, role } = {},
  { isolated = false } = {}
) {
  const [sharedUsers, setSharedUsers] = useAtom(usersAtom);
  const [sharedLoading, setSharedLoading] = useAtom(usersLoadingAtom);
  const [sharedError, setSharedError] = useAtom(usersErrorAtom);
  const [localUsers, setLocalUsers] = useState([]);
  const [localLoading, setLocalLoading] = useState(Boolean(isolated));
  const [localError, setLocalError] = useState(null);
  const activeSchoolId = useAtomValue(activeSchoolIdAtom);
  const [refresh, incrementRefresh] = useAtom(usersRefreshAtom);
  const [totalPages, setTotalPages] = useState(1);

  const setUsers = isolated ? setLocalUsers : setSharedUsers;
  const setIsLoading = isolated ? setLocalLoading : setSharedLoading;
  const setError = isolated ? setLocalError : setSharedError;

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setError(null);
    if (isolated) {
      setLocalUsers([]);
    }

    fetchUsers({ page, sortBy, sortDirection, perPage, search, gender, role })
      .then((data) => {
        if (cancelled) return;
        setUsers(data?.data ?? []);
        setTotalPages(data?.last_page ?? 1);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(extractApiErrors(err).message);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isolated, refresh, activeSchoolId, page, sortBy, sortDirection, perPage, search, gender, role, setError, setIsLoading, setUsers]);

  const reload = useCallback(() => {
    incrementRefresh((r) => r + 1);
  }, [incrementRefresh]);

  return {
    users: isolated ? localUsers : sharedUsers,
    totalPages,
    isLoading: isolated ? localLoading : sharedLoading,
    error: isolated ? localError : sharedError,
    reload,
    refetch: reload,
  };
}

export function useUsers(params = {}) {
  return useUsersState(params, { isolated: false }).totalPages;
}

export function useUsersQuery(params = {}, options = {}) {
  return useUsersState(params, options);
}

export function useUserMutation(action, data, onSuccess) {
  const increment = useSetAtom(usersRefreshAtom);

  const executor = useCallback(
    async (formData) => {
      const userSchema = z.object({
        firstname: requiredString("First name"),
        lastname: requiredString("Last name"),
        gender: z.enum(["male", "female"]).default("male"),
        ...(action === "add" ? { email: emailSchema } : {}),
      });

      const validation = validateSchema(userSchema, {
        firstname: String(formData?.firstname ?? "").trim(),
        lastname: String(formData?.lastname ?? "").trim(),
        gender: formData?.gender || "male",
        ...(action === "add" ? { email: String(formData?.email ?? "").trim() } : {}),
      });

      if (!validation.success) {
        return {
          __validationError: true,
          message: validation.message,
          fieldErrors: validation.fieldErrors,
        };
      }

      const result =
        action === "add"
          ? await createUser(formData)
          : await updateUser(data?.id, formData);

      notifySuccess(action === "add" ? "User created successfully." : "User updated successfully.");
      increment((r) => r + 1);
      return result;
    },
    [action, data?.id, increment]
  );

  return useAsyncMutation(executor, onSuccess);
}

export function useDeleteUser() {
  const [users] = useAtom(usersAtom);
  const increment = useSetAtom(usersRefreshAtom);
  const [deletingId, setDeletingId] = useState(null);
  const deletingRef = useRef(null);
  const [optimisticUsers, removeOptimistic] = useOptimistic(users, (state, id) =>
    state.filter((u) => u.id !== id)
  );

  const deleteUserById = useCallback(
    async (id) => {
      if (!id || deletingRef.current === id) return;

      const confirmed = await confirmAction({
        title: "Are you sure?",
        text: "You won't be able to revert this!",
        confirmText: "Yes, delete it!",
      });
      if (!confirmed) return;

      deletingRef.current = id;
      setDeletingId(id);
      startTransition(() => removeOptimistic(id));
      try {
        await deleteUser(id);
        notifySuccess("User deleted successfully.");
        increment((r) => r + 1);
        return { success: true };
      } catch (err) {
        notifyError(extractApiErrors(err).message);
        increment((r) => r + 1);
        return { success: false };
      } finally {
        deletingRef.current = null;
        setDeletingId(null);
      }
    },
    [increment, removeOptimistic]
  );

  return {
    optimisticUsers,
    deleteUser: deleteUserById,
    deletingId,
    isPending: deletingId !== null,
  };
}

export function useUser(userId, params = {}) {
  const [user, setUser] = useState({});
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const paramsKey = JSON.stringify(params ?? {});

  const reload = useCallback(async () => {
    if (!userId) {
      setUser({});
      setIsLoading(false);
      return null;
    }

    setIsLoading(true);
    setError(null);
    try {
      const parsedParams = JSON.parse(paramsKey);
      const data = await fetchUser(userId, parsedParams);
      setUser(data ?? {});
      return data;
    } catch (err) {
      setError(extractApiErrors(err).message);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [userId, paramsKey]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { user, isLoading, error, reload, refetch: reload };
}

export function useUserDetail(userId, params = { include: "full" }) {
  return useUser(userId, params);
}

export function useUserTransactions(userId, period, grouping) {
  const [transactions, setTransactions] = useState([]);
  const [domain, setDomain] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const reload = useCallback(async () => {
    if (!userId) {
      setTransactions([]);
      setDomain([]);
      setIsLoading(false);
      return [];
    }

    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchUserTransactions(userId, { period, grouping });
      const list = data ?? [];
      const totalValues = list.map((t) => parseInt(t.total, 10)).filter(Number.isFinite);
      if (totalValues.length > 0) {
        setDomain([Math.min(...totalValues) - 100, Math.max(...totalValues) + 100]);
      } else {
        setDomain([]);
      }
      setTransactions(list);
      return list;
    } catch (err) {
      setError(extractApiErrors(err).message);
      return [];
    } finally {
      setIsLoading(false);
    }
  }, [userId, period, grouping]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { transactions, domain, isLoading, error, reload, refetch: reload };
}

export function useUpdateProfile(onSuccess) {
  const executor = useCallback(async (params) => {
    const payload = { ...(params ?? {}) };
    if (!payload.firstname && payload.name) {
      const parts = String(payload.name).trim().split(/\s+/);
      payload.firstname = parts[0] || "";
      payload.lastname = payload.lastname || parts.slice(1).join(" ") || parts[0] || "";
    }
    const res = await updateProfile(payload);
    notifySuccess("Profile updated successfully.");
    return res;
  }, []);

  return useAsyncMutation(executor, onSuccess);
}

export const useProfileUpdate = useUpdateProfile;

export function useChangePhoto(onSuccess) {
  const executor = useCallback(async (photo) => {
    if (!photo) {
      return {
        __validationError: true,
        message: "Please select an image file.",
        fieldErrors: { profile_picture: "Please select an image file." },
      };
    }
    const res = await changePhoto(photo);
    notifySuccess("Profile picture updated.");
    return res;
  }, []);

  return useAsyncMutation(executor, onSuccess);
}

export function useStudentCheckouts(studentId, groupId) {
  const [checkouts, setCheckouts] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const reload = useCallback(async () => {
    if (!studentId) {
      setCheckouts([]);
      setIsLoading(false);
      return [];
    }

    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchStudentCheckouts(studentId, { group_id: groupId });
      const list = data ?? [];
      setCheckouts(list);
      return list;
    } catch (err) {
      setError(extractApiErrors(err).message);
      return [];
    } finally {
      setIsLoading(false);
    }
  }, [studentId, groupId]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { checkouts, isLoading, error, reload, refetch: reload };
}

export function usePayCheckouts(onSuccess) {
  const executor = useCallback(async (data) => {
    const receipt = await payCheckouts(data);
    notifySuccess("Checkouts paid successfully.");
    return receipt;
  }, []);

  return useAsyncMutation(executor, onSuccess);
}

export function usePayBySession(studentId, onSuccess) {
  const executor = useCallback(
    async (data) => {
      const receipt = await payBySession(studentId, data);
      notifySuccess("Session payment recorded.");
      return receipt;
    },
    [studentId]
  );

  return useAsyncMutation(executor, onSuccess);
}

export function usePayInscriptionFee(onSuccess) {
  const executor = useCallback(async (data) => {
    const res = await payInscriptionFee(data);
    notifySuccess("Inscription fee recorded.");
    return res;
  }, []);

  return useAsyncMutation(executor, onSuccess);
}

export function useTeacherDetail(teacherId, month) {
  const [teacher, setTeacher] = useState({});
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const reload = useCallback(async () => {
    if (!teacherId) {
      setTeacher({});
      setIsLoading(false);
      return {};
    }

    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchTeacher(teacherId, { month: month + 1 });
      setTeacher(data ?? {});
      return data ?? {};
    } catch (err) {
      setError(extractApiErrors(err).message);
      return {};
    } finally {
      setIsLoading(false);
    }
  }, [teacherId, month]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { teacher, isLoading, error, reload, refetch: reload };
}

export function useTeacher(teacherId, month) {
  const { teacher } = useTeacherDetail(teacherId, month);
  return teacher;
}

export function useUserReceiptsQuery() {
  const [receipts, setReceipts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  const reload = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchUserReceipts();
      const list = data ?? [];
      setReceipts(list);
      return list;
    } catch (err) {
      setError(extractApiErrors(err).message);
      return [];
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  return { receipts, isLoading, error, reload, refetch: reload };
}

export function useUserReceipts() {
  const { receipts } = useUserReceiptsQuery();
  return receipts;
}
