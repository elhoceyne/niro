import { useEffect, useState, useActionState } from "react";
import { atom, useAtom } from "jotai";
import Swal from "sweetalert2";
import { toast } from "react-toastify";
import {
  fetchDawarats,
  fetchDawarat,
  createDawarat,
  updateDawarat,
  deleteDawarat,
} from "@/services/dawarat.js";

export const dawaratsAtom = atom([]);
export const dawaratsTotalPagesAtom = atom(1);
const dawaratsRefreshAtom = atom(0);

export function useDawarats(params = {}) {
  const [, setDawarats] = useAtom(dawaratsAtom);
  const [, setTotalPages] = useAtom(dawaratsTotalPagesAtom);
  const [refresh] = useAtom(dawaratsRefreshAtom);

  useEffect(() => {
    fetchDawarats(params).then((res) => {
      setDawarats(res.data ?? []);
      setTotalPages(res.last_page ?? 1);
    }).catch(() => {});
  }, [refresh, params.page, params.sortBy, params.sortDirection, params.search, params.level_id, params.teacher_id]);
}

export function useDawaratMutation(action, dawaratData, onSuccess) {
  const [, increment] = useAtom(dawaratsRefreshAtom);

  const [state, dispatch, isPending] = useActionState(async (prev, payload) => {
    try {
      let result;
      if (action === "add") {
        result = await createDawarat(payload);
        toast.success("Dawarat created successfully", {
          position: "top-center", autoClose: 3000, hideProgressBar: true,
          closeOnClick: true, pauseOnHover: true, draggable: true, theme: "light",
        });
      } else {
        result = await updateDawarat(dawaratData.id, payload);
        toast.success("Dawarat updated successfully", {
          position: "top-center", autoClose: 3000, hideProgressBar: true,
          closeOnClick: true, pauseOnHover: true, draggable: true, theme: "light",
        });
      }
      increment((r) => r + 1);
      onSuccess?.(result);
      return { success: true, data: result };
    } catch {
      return { error: true };
    }
  }, null);

  return { state, dispatch, isPending };
}

export function useDeleteDawarat() {
  const [, increment] = useAtom(dawaratsRefreshAtom);

  const handleDelete = async (id) => {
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
      await deleteDawarat(id).catch(() => {});
      toast.success("Dawarat deleted successfully", {
        position: "top-center", autoClose: 3000, hideProgressBar: true,
        closeOnClick: true, pauseOnHover: true, draggable: true, theme: "light",
      });
      increment((r) => r + 1);
    }
  };

  return { deleteDawarat: handleDelete };
}

export function useDawarat(id) {
  const [dawarat, setDawarat] = useState({});

  const reload = () => {
    if (id) fetchDawarat(id).then(setDawarat).catch(() => {});
  };

  useEffect(() => {
    reload();
  }, [id]);

  return { dawarat, reload };
}
