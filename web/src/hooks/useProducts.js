import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { atom, useAtom } from "jotai";
import { extractApiErrors } from "@/config/axios.js";
import { confirmAction, notifyError, notifySuccess } from "@/utils/feedback.js";
import { useAsyncAction } from "@/hooks/useAsyncAction.js";
import {
  fetchProducts,
  fetchProduct,
  createProduct,
  updateProduct,
  deleteProduct,
} from "@/services/products.js";

export const productsAtom = atom([]);
export const productsTotalPagesAtom = atom(1);
export const productsRefreshAtom = atom(0);

export function useProducts(params = {}) {
  const [products, setProducts] = useAtom(productsAtom);
  const [totalPages, setTotalPages] = useAtom(productsTotalPagesAtom);
  const [refresh] = useAtom(productsRefreshAtom);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const requestIdRef = useRef(0);

  const paramsKey = JSON.stringify(params ?? {});
  const stableParams = useMemo(() => JSON.parse(paramsKey), [paramsKey]);

  const reload = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetchProducts(stableParams);
      if (requestId === requestIdRef.current) {
        setProducts(res?.data ?? []);
        setTotalPages(res?.last_page ?? 1);
      }
      return res;
    } catch (err) {
      if (requestId === requestIdRef.current) {
        const extracted = extractApiErrors(err);
        setError(extracted.message);
      }
      return null;
    } finally {
      if (requestId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, [stableParams, setProducts, setTotalPages]);

  useEffect(() => {
    reload();
  }, [refresh, reload]);

  return useMemo(() => {
    const callable = () => reload();
    callable.products = products;
    callable.totalPages = totalPages;
    callable.isLoading = isLoading;
    callable.error = error;
    callable.reload = reload;
    return callable;
  }, [reload, products, totalPages, isLoading, error]);
}

export function useProduct(id) {
  const [product, setProduct] = useState({});
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const requestIdRef = useRef(0);

  const reload = useCallback(async () => {
    if (!id) {
      setProduct({});
      setIsLoading(false);
      setError(null);
      return null;
    }

    const requestId = ++requestIdRef.current;
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchProduct(id);
      if (requestId === requestIdRef.current) {
        setProduct(data ?? {});
      }
      return data;
    } catch (err) {
      if (requestId === requestIdRef.current) {
        const extracted = extractApiErrors(err);
        setError(extracted.message);
      }
      return null;
    } finally {
      if (requestId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, [id]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { product, isLoading, error, reload };
}

export function useProductMutation(action, productData, onSuccess) {
  const [, increment] = useAtom(productsRefreshAtom);
  const [state, setState] = useState(null);

  const actionFn = useCallback(
    async (payload) => {
      if (action === "add") {
        const result = await createProduct(payload);
        increment((r) => r + 1);
        return result;
      }
      if (!productData?.id) {
        throw new Error("Missing product ID for update.");
      }
      const result = await updateProduct(productData.id, payload);
      increment((r) => r + 1);
      return result;
    },
    [action, productData?.id, increment]
  );

  const { execute, isPending, error, fieldErrors, reset } = useAsyncAction(actionFn, {
    successMessage:
      action === "add"
        ? "Product created successfully"
        : "Product updated successfully",
    onSuccess,
    toastOnError: true,
  });

  const dispatch = useCallback(
    async (payload) => {
      const res = await execute(payload);
      const nextState = {
        success: Boolean(res.success),
        data: res.data,
        error: res.error ?? null,
        fieldErrors: res.fieldErrors ?? {},
        ...(res.blocked ? { blocked: true } : {}),
      };
      setState(nextState);
      return nextState;
    },
    [execute]
  );

  return { state, dispatch, isPending, error, fieldErrors, reset };
}

export function useDeleteProduct() {
  const [, increment] = useAtom(productsRefreshAtom);
  const [deletingId, setDeletingId] = useState(null);
  const deletingIdRef = useRef(null);

  const handleDelete = useCallback(
    async (id) => {
      if (deletingIdRef.current !== null) {
        return { blocked: true, success: false, error: null, fieldErrors: {} };
      }

      const confirmed = await confirmAction({
        title: "Are you sure?",
        text: "Do you really want to delete this product? This action cannot be undone!",
        confirmText: "Yes, delete it!",
      });
      if (!confirmed) {
        return { success: false, cancelled: true, error: null, fieldErrors: {} };
      }

      deletingIdRef.current = id;
      setDeletingId(id);
      try {
        await deleteProduct(id);
        notifySuccess("Product deleted successfully");
        increment((r) => r + 1);
        return { success: true, error: null, fieldErrors: {} };
      } catch (err) {
        const extracted = extractApiErrors(err);
        notifyError(extracted.message);
        return {
          success: false,
          error: extracted.message,
          fieldErrors: extracted.fieldErrors,
        };
      } finally {
        deletingIdRef.current = null;
        setDeletingId(null);
      }
    },
    [increment]
  );

  return useMemo(() => {
    const callable = (id) => handleDelete(id);
    callable.deleteProduct = handleDelete;
    callable.isPending = deletingId !== null;
    callable.deletingId = deletingId;
    return callable;
  }, [handleDelete, deletingId]);
}
