import { useActionState, useEffect, useOptimistic } from "react";
import { atom, useAtom, useSetAtom } from "jotai";
import { toast } from "react-toastify";
import Swal from "sweetalert2";
import * as levelsService from "@/services/levels.js";

export const levelsAtom = atom([]);
export const levelsTotalPagesAtom = atom(1);
const levelsRefreshAtom = atom(0);

// ---------------------------------------------------------------------------
// List
// ---------------------------------------------------------------------------

export function useLevels(params) {
  const setLevels = useSetAtom(levelsAtom);
  const setTotalPages = useSetAtom(levelsTotalPagesAtom);
  const [refreshKey] = useAtom(levelsRefreshAtom);

  useEffect(() => {
    levelsService.fetchLevels(params).then((data) => {
      setLevels(data?.data ?? []);
      setTotalPages(data?.last_page ?? 1);
    });
  }, [params.page, params.sortBy, params.sortDirection, params.perPage, params.search, refreshKey]);
}

// ---------------------------------------------------------------------------
// Create / Update
// ---------------------------------------------------------------------------

export function useLevelMutation(onSuccess) {
  const setRefreshKey = useSetAtom(levelsRefreshAtom);

  const [state, dispatch, isPending] = useActionState(
    async (_, { id, levelData }) => {
      try {
        id
          ? await levelsService.updateLevel(id, levelData)
          : await levelsService.createLevel(levelData);
        toast.success(`Level ${id ? "updated" : "added"}`, {
          position: "top-center", autoClose: 3000, hideProgressBar: true,
          closeOnClick: true, theme: "light",
        });
        setRefreshKey((k) => k + 1);
        onSuccess?.();
        return { error: null };
      } catch (err) {
        return { error: err?.response?.data?.message ?? "Failed to save level" };
      }
    },
    { error: null },
  );

  return { state, dispatch, isPending };
}

// ---------------------------------------------------------------------------
// Delete
// ---------------------------------------------------------------------------

export function useDeleteLevel() {
  const [levels, setLevels] = useAtom(levelsAtom);
  const setRefreshKey = useSetAtom(levelsRefreshAtom);
  const [optimisticLevels, removeOptimistically] = useOptimistic(
    levels,
    (current, deletedId) => current.filter((l) => l.id !== deletedId),
  );

  const deleteLevel = (id) => {
    Swal.fire({
      title: "Are you sure?",
      text: "You won't be able to revert this!",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
      confirmButtonText: "Yes, delete it!",
    }).then(async (result) => {
      if (!result.isConfirmed) return;
      removeOptimistically(id);
      await levelsService.deleteLevel(id);
      setLevels((prev) => prev.filter((l) => l.id !== id));
      setRefreshKey((k) => k + 1);
      toast.success("Level deleted successfully", {
        position: "top-center", autoClose: 3000, hideProgressBar: true,
        closeOnClick: true, theme: "light",
      });
    });
  };

  return { optimisticLevels, deleteLevel };
}
