import { useActionState, useEffect, startTransition } from "react";
import { atom, useAtom } from "jotai";
import { useOptimistic } from "react";
import Swal from "sweetalert2";
import { toast } from "react-toastify";
import { fetchPosts, createPost, updatePost, deletePost } from "@/services/posts.js";

export const postsAtom = atom([]);
const postsRefreshAtom = atom(0);

export function usePosts(params = {}) {
  const [, setPosts] = useAtom(postsAtom);
  const [refresh] = useAtom(postsRefreshAtom);

  useEffect(() => {
    fetchPosts(params).then(setPosts).catch(() => {});
  }, [refresh]);
}

export function usePostMutation(action, postData, onSuccess) {
  const [, increment] = useAtom(postsRefreshAtom);

  const [state, dispatch, isPending] = useActionState(async (prev, payload) => {
    try {
      if (action === "add") {
        await createPost(payload);
      } else {
        await updatePost(postData.id, payload);
      }
      toast.success("Post " + action + "ed", {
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
      onSuccess?.();
      return { success: true };
    } catch {
      return { error: true };
    }
  }, null);

  return { state, dispatch, isPending };
}

export function useDeletePost() {
  const [posts] = useAtom(postsAtom);
  const [, increment] = useAtom(postsRefreshAtom);
  const [optimisticPosts, removeOptimistic] = useOptimistic(posts, (state, id) =>
    state.filter((p) => p.id !== id)
  );

  const handleDelete = async (id) => {
    const result = await Swal.fire({
      title: "Are you sure?",
      text: "Do you really want to delete this post? This action cannot be undone!",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
      confirmButtonText: "Yes, delete it!",
      cancelButtonText: "Cancel",
    });
    if (result.isConfirmed) {
      startTransition(() => removeOptimistic(id));
      await deletePost(id).catch(() => {});
      toast.success("Post deleted successfully", {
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

  return { optimisticPosts, deletePost: handleDelete };
}
