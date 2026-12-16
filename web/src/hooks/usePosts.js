import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { atom, useAtom, useSetAtom } from "jotai";
import { z } from "zod";
import { extractApiErrors } from "@/config/axios.js";
import { confirmAction, notifyError, notifySuccess } from "@/utils/feedback.js";
import { requiredString, validateSchema } from "@/utils/validation.js";
import {
  fetchPosts,
  fetchPost,
  createPost,
  updatePost,
  deletePost,
} from "@/services/posts.js";

export const postsAtom = atom([]);
const postsRefreshAtom = atom(0);

const postSchema = z.object({
  title: requiredString("Title"),
  content: requiredString("Content"),
});

export function usePosts(params = {}) {
  const [posts, setPosts] = useAtom(postsAtom);
  const [refresh, increment] = useAtom(postsRefreshAtom);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const paramsKey = JSON.stringify(params ?? {});

  const reload = useCallback(() => {
    increment((r) => r + 1);
  }, [increment]);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setError(null);

    const parsedParams = JSON.parse(paramsKey);
    fetchPosts(parsedParams)
      .then((data) => {
        if (cancelled) return;
        setPosts(Array.isArray(data) ? data : data?.data ?? []);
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
  }, [refresh, paramsKey, setPosts]);

  return { posts, isLoading, error, reload, refetch: reload };
}

export function usePost(id) {
  const [post, setPost] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);

  const reload = useCallback(async () => {
    if (!id) {
      setPost(null);
      setIsLoading(false);
      return null;
    }

    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchPost(id);
      setPost(data ?? null);
      return data;
    } catch (err) {
      setError(extractApiErrors(err).message);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { post, isLoading, error, reload, refetch: reload };
}

export function usePostMutation(action, postData, onSuccess) {
  const increment = useSetAtom(postsRefreshAtom);
  const [state, setState] = useState({ success: false, error: null, fieldErrors: {} });
  const [isPending, setIsPending] = useState(false);
  const inFlightRef = useRef(false);

  const dispatch = useCallback(
    async (payload) => {
      if (inFlightRef.current) return state;

      const title =
        payload instanceof FormData
          ? String(payload.get("title") ?? "")
          : String(payload?.title ?? "");
      const content =
        payload instanceof FormData
          ? String(payload.get("content") ?? "")
          : String(payload?.content ?? "");

      const validation = validateSchema(postSchema, { title, content });
      if (!validation.success) {
        const nextState = {
          success: false,
          error: validation.message,
          fieldErrors: validation.fieldErrors,
        };
        setState(nextState);
        notifyError(validation.message);
        return nextState;
      }

      inFlightRef.current = true;
      setIsPending(true);
      try {
        if (action === "add") {
          await createPost(payload);
        } else {
          await updatePost(postData?.id, payload);
        }
        notifySuccess(action === "add" ? "Post created successfully" : "Post updated successfully");
        increment((r) => r + 1);
        const nextState = { success: true, error: null, fieldErrors: {} };
        setState(nextState);
        onSuccess?.();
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
    [action, increment, onSuccess, postData?.id, state]
  );

  return {
    state,
    dispatch,
    isPending,
    error: state?.error ?? null,
    fieldErrors: state?.fieldErrors ?? {},
  };
}

export function useDeletePost() {
  const [posts, setPosts] = useAtom(postsAtom);
  const increment = useSetAtom(postsRefreshAtom);
  const [deletingId, setDeletingId] = useState(null);
  const deletingRef = useRef(null);

  const optimisticPosts = useMemo(
    () => (deletingId == null ? posts : posts.filter((p) => p.id !== deletingId)),
    [posts, deletingId]
  );

  const handleDelete = useCallback(
    async (id) => {
      if (!id || deletingRef.current === id) return;

      const confirmed = await confirmAction({
        title: "Are you sure?",
        text: "Do you really want to delete this post? This action cannot be undone!",
        confirmText: "Yes, delete it!",
      });
      if (!confirmed) return;

      deletingRef.current = id;
      setDeletingId(id);
      try {
        await deletePost(id);
        setPosts((prev) => prev.filter((p) => p.id !== id));
        notifySuccess("Post deleted successfully");
        increment((r) => r + 1);
      } catch (err) {
        notifyError(extractApiErrors(err).message);
        increment((r) => r + 1);
      } finally {
        deletingRef.current = null;
        setDeletingId(null);
      }
    },
    [increment, setPosts]
  );

  return {
    optimisticPosts,
    deletePost: handleDelete,
    deletingId,
    isPending: deletingId !== null,
  };
}
