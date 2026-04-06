import { useActionState, useEffect, useOptimistic, useState, startTransition } from "react";
import { atom, useAtom } from "jotai";
import Swal from "sweetalert2";
import { toast } from "react-toastify";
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
const usersRefreshAtom = atom(0);

export function useUsers({ page, sortBy, sortDirection, perPage, search, gender, role }) {
  const [, setUsers] = useAtom(usersAtom);
  const [refresh] = useAtom(usersRefreshAtom);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    fetchUsers({ page, sortBy, sortDirection, perPage, search, gender, role }).then((data) => {
      setUsers(data?.data ?? []);
      setTotalPages(data?.last_page ?? 1);
    });
  }, [refresh, page, sortBy, sortDirection, perPage, search, gender, role]);

  return totalPages;
}

export function useUserMutation(action, data, onSuccess) {
  const [, increment] = useAtom(usersRefreshAtom);

  const [state, dispatch, isPending] = useActionState(async (prev, formData) => {
    try {
      if (action === "add") {
        await createUser(formData);
      } else {
        await updateUser(data.id, formData);
      }
      increment((r) => r + 1);
      onSuccess?.();
      return { success: true };
    } catch {
      return { error: true };
    }
  }, null);

  return { state, dispatch, isPending };
}

export function useDeleteUser() {
  const [users] = useAtom(usersAtom);
  const [, increment] = useAtom(usersRefreshAtom);
  const [optimisticUsers, removeOptimistic] = useOptimistic(users, (state, id) =>
    state.filter((u) => u.id !== id)
  );

  const deleteUserById = async (id) => {
    const result = await Swal.fire({
      title: "Are you sure?",
      text: "You won't be able to revert this!",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
      confirmButtonText: "Yes, delete it!",
    });
    if (result.isConfirmed) {
      startTransition(() => removeOptimistic(id));
      await deleteUser(id);
      toast.success("User deleted successful", {
        position: "top-center",
        autoClose: 3000,
        hideProgressBar: true,
        closeOnClick: true,
        pauseOnHover: true,
        draggable: true,
        progress: undefined,
        theme: "light",
      });
      increment((r) => r + 1);
    }
  };

  return { optimisticUsers, deleteUser: deleteUserById };
}

export function useUser(userId) {
  const [user, setUser] = useState({});

  const reload = () => {
    if (!userId) return;
    fetchUser(userId).then(setUser).catch(() => {});
  };

  useEffect(() => {
    reload();
  }, [userId]);

  return { user, reload };
}

export function useUserTransactions(userId, period, grouping) {
  const [transactions, setTransactions] = useState([]);
  const [domain, setDomain] = useState([]);

  useEffect(() => {
    if (!userId) return;
    fetchUserTransactions(userId, { period, grouping }).then((data) => {
      const totalValues = (data ?? []).map((t) => parseInt(t.total));
      if (totalValues.length > 0) {
        setDomain([Math.min(...totalValues) - 100, Math.max(...totalValues) + 100]);
      }
      setTransactions(data ?? []);
    });
  }, [userId, period, grouping]);

  return { transactions, domain };
}

export function useUpdateProfile(onSuccess) {
  const [state, dispatch, isPending] = useActionState(async (prev, params) => {
    try {
      await updateProfile(params);
      onSuccess?.();
      return { success: true };
    } catch {
      return { error: true };
    }
  }, null);

  return { state, dispatch, isPending };
}

export function useChangePhoto(onSuccess) {
  const [state, dispatch, isPending] = useActionState(async (prev, photo) => {
    try {
      await changePhoto(photo);
      onSuccess?.();
      return { success: true };
    } catch {
      return { error: true };
    }
  }, null);

  return { state, dispatch, isPending };
}

export function useStudentCheckouts(studentId, groupId) {
  const [checkouts, setCheckouts] = useState([]);

  const reload = () => {
    if (!studentId) return;
    fetchStudentCheckouts(studentId, { group_id: groupId }).then((data) => setCheckouts(data ?? []));
  };

  useEffect(() => {
    reload();
  }, [studentId, groupId]);

  return { checkouts, reload };
}

export function usePayCheckouts(onSuccess) {
  const [state, dispatch, isPending] = useActionState(async (prev, data) => {
    try {
      const receipt = await payCheckouts(data);
      onSuccess?.(receipt);
      return { success: true };
    } catch {
      return { error: true };
    }
  }, null);

  return { state, dispatch, isPending };
}

export function usePayBySession(studentId, onSuccess) {
  const [state, dispatch, isPending] = useActionState(async (prev, data) => {
    try {
      const receipt = await payBySession(studentId, data);
      onSuccess?.(receipt);
      return { success: true };
    } catch {
      return { error: true };
    }
  }, null);

  return { state, dispatch, isPending };
}

export function usePayInscriptionFee(onSuccess) {
  const [state, dispatch, isPending] = useActionState(async (prev, data) => {
    try {
      await payInscriptionFee(data);
      onSuccess?.();
      return { success: true };
    } catch {
      return { error: true };
    }
  }, null);

  return { state, dispatch, isPending };
}

export function useTeacher(teacherId, month) {
  const [teacher, setTeacher] = useState({});

  useEffect(() => {
    if (!teacherId) return;
    fetchTeacher(teacherId, { month: month + 1 }).then(setTeacher).catch(() => {});
  }, [teacherId, month]);

  return teacher;
}

export function useUserReceipts() {
  const [receipts, setReceipts] = useState([]);

  useEffect(() => {
    fetchUserReceipts().then((data) => setReceipts(data ?? [])).catch(() => {});
  }, []);

  return receipts;
}
