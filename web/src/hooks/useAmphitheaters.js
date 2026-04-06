import { useActionState, useEffect, startTransition } from "react";
import { atom, useAtom } from "jotai";
import { useOptimistic } from "react";
import Swal from "sweetalert2";
import { toast } from "react-toastify";
import {
  fetchAmphitheaters,
  createAmphitheater,
  updateAmphitheater,
  deleteAmphitheater,
} from "@/services/amphitheaters.js";

export const amphitheatersAtom = atom([]);
const amphitheatersRefreshAtom = atom(0);

export function useAmphitheaters(params = {}) {
  const [, setAmphitheaters] = useAtom(amphitheatersAtom);
  const [refresh] = useAtom(amphitheatersRefreshAtom);

  useEffect(() => {
    fetchAmphitheaters(params).then((res) => {
      setAmphitheaters(res.data ?? res ?? []);
    }).catch(() => {});
  }, [refresh, params.sortBy, params.sortDirection, params.search, params.group_id, params.student_id]);
}

export function useAmphitheaterMutation(action, amphiData, onSuccess) {
  const [, increment] = useAtom(amphitheatersRefreshAtom);

  const [state, dispatch, isPending] = useActionState(async (prev, payload) => {
    try {
      if (action === "add") {
        await createAmphitheater(payload);
        toast.success("Amphi created successfully", {
          position: "top-center", autoClose: 3000, hideProgressBar: true,
          closeOnClick: true, pauseOnHover: true, draggable: true, theme: "light",
        });
      } else {
        await updateAmphitheater(amphiData.id, payload);
        toast.success("Amphi updated successfully", {
          position: "top-center", autoClose: 3000, hideProgressBar: true,
          closeOnClick: true, pauseOnHover: true, draggable: true, theme: "light",
        });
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

export function useDeleteAmphitheater() {
  const [amphitheaters] = useAtom(amphitheatersAtom);
  const [, increment] = useAtom(amphitheatersRefreshAtom);
  const [optimisticAmphitheaters, removeOptimistic] = useOptimistic(
    amphitheaters,
    (state, id) => state.filter((a) => a.id !== id)
  );

  const handleDelete = async (id) => {
    const result = await Swal.fire({
      title: "Are you sure?",
      text: "Do you really want to delete this amphitheater? This action cannot be undone!",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
      confirmButtonText: "Yes, delete it!",
      cancelButtonText: "Cancel",
    });
    if (result.isConfirmed) {
      startTransition(() => removeOptimistic(id));
      await deleteAmphitheater(id).catch(() => {});
      toast.success("Amphitheater deleted successfully", {
        position: "top-center", autoClose: 3000, hideProgressBar: true,
        closeOnClick: true, pauseOnHover: true, draggable: true, theme: "light",
      });
      increment((r) => r + 1);
    }
  };

  return { optimisticAmphitheaters, deleteAmphitheater: handleDelete };
}
