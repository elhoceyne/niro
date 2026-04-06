import { useActionState, useEffect, useOptimistic, useState, startTransition } from "react";
import { atom, useAtom } from "jotai";
import { toast } from "react-toastify";
import Swal from "sweetalert2";
import { fetchParents } from "@/services/parents.js";
import { createUser, updateUser, deleteUser } from "@/services/users.js";

export const parentsAtom = atom([]);
const parentsRefreshAtom = atom(0);

export function useParents({ page, sortBy, sortDirection, perPage, search, gender }) {
  const [, setParents] = useAtom(parentsAtom);
  const [refresh] = useAtom(parentsRefreshAtom);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    fetchParents({ page, sortBy, sortDirection, perPage, search, gender }).then((data) => {
      setParents(data?.data ?? []);
      setTotalPages(data?.last_page ?? 1);
    }).catch(() => {});
  }, [refresh, page, sortBy, sortDirection, perPage, search, gender]);

  return totalPages;
}

export function useParentMutation(action, parentData, onSuccess) {
  const [, increment] = useAtom(parentsRefreshAtom);

  const [state, dispatch, isPending] = useActionState(async (prev, formData) => {
    try {
      if (action === "add") {
        await createUser({ ...formData, role: "supervisor" });
      } else {
        await updateUser(parentData.user.id, formData);
      }
      toast.success(`Parent ${action}ed`, {
        position: "top-center", autoClose: 3000, hideProgressBar: true,
        closeOnClick: true, pauseOnHover: true, draggable: true, theme: "light",
      });
      increment((r) => r + 1);
      onSuccess?.();
      return { success: true };
    } catch {
      return { error: true };
    }
  }, null);

  return { state, dispatch, isPending };
}

export function useDeleteParent() {
  const [parents] = useAtom(parentsAtom);
  const [, increment] = useAtom(parentsRefreshAtom);
  const [optimisticParents, removeOptimistic] = useOptimistic(parents, (state, id) =>
    state.filter((p) => p.user.id !== id)
  );

  const deleteParent = async (id) => {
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
      toast.success("Parent deleted successful", {
        position: "top-center", autoClose: 3000, hideProgressBar: true,
        closeOnClick: true, pauseOnHover: true, draggable: true, theme: "light",
      });
      increment((r) => r + 1);
    }
  };

  return { optimisticParents, deleteParent };
}
