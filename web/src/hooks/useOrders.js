import {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useOptimistic,
  useRef,
  useState,
} from "react";
import { atom, useAtom } from "jotai";
import { extractApiErrors } from "@/config/axios.js";
import { confirmAction, notifyError, notifySuccess } from "@/utils/feedback.js";
import { useAsyncAction } from "@/hooks/useAsyncAction.js";
import {
  fetchOrders,
  fetchOrder,
  fetchMyOrders,
  createOrder,
  deleteOrder,
} from "@/services/orders.js";

export const ordersAtom = atom([]);
const ordersRefreshAtom = atom(0);

export function useOrders(params = {}) {
  const [orders, setOrders] = useAtom(ordersAtom);
  const [refresh] = useAtom(ordersRefreshAtom);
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
      const res = await fetchOrders(stableParams);
      if (requestId === requestIdRef.current) {
        setOrders(Array.isArray(res) ? res : (res?.data ?? []));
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
  }, [stableParams, setOrders]);

  useEffect(() => {
    reload();
  }, [refresh, reload]);

  return useMemo(() => {
    const callable = () => reload();
    callable.orders = orders;
    callable.isLoading = isLoading;
    callable.error = error;
    callable.reload = reload;
    return callable;
  }, [reload, orders, isLoading, error]);
}

export function useOrder(id) {
  const [order, setOrder] = useState({});
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const requestIdRef = useRef(0);

  const reload = useCallback(async () => {
    if (!id) {
      setOrder({});
      setIsLoading(false);
      setError(null);
      return null;
    }

    const requestId = ++requestIdRef.current;
    setIsLoading(true);
    setError(null);
    try {
      const data = await fetchOrder(id);
      if (requestId === requestIdRef.current) {
        setOrder(data ?? {});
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

  return { order, isLoading, error, reload };
}

export function useMyOrders() {
  const [orders, setOrders] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const requestIdRef = useRef(0);

  const reload = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetchMyOrders();
      if (requestId === requestIdRef.current) {
        setOrders(Array.isArray(res) ? res : (res?.data ?? []));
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
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  return { orders, isLoading, error, reload };
}

export function useOrderMutation(clientId, onSuccess) {
  const [, increment] = useAtom(ordersRefreshAtom);
  const [state, setState] = useState(null);

  const actionFn = useCallback(
    async (payload) => {
      if (!clientId) {
        throw new Error("Missing client ID for order.");
      }
      const result = await createOrder(clientId, payload);
      increment((r) => r + 1);
      return result;
    },
    [clientId, increment]
  );

  const { execute, isPending, error, fieldErrors, reset } = useAsyncAction(actionFn, {
    successMessage: "Order created",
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

export function useDeleteOrder() {
  const [orders, setOrders] = useAtom(ordersAtom);
  const [, increment] = useAtom(ordersRefreshAtom);
  const [deletingId, setDeletingId] = useState(null);
  const deletingIdRef = useRef(null);

  const [optimisticOrders, removeOptimistic] = useOptimistic(
    orders,
    (state, id) => state.filter((o) => o.id !== id)
  );

  const handleDelete = useCallback(
    async (id) => {
      if (deletingIdRef.current !== null) {
        return { blocked: true, success: false, error: null, fieldErrors: {} };
      }

      const confirmed = await confirmAction({
        title: "Are you sure?",
        text: "Do you really want to delete this order? This action cannot be undone!",
        confirmText: "Yes, delete it!",
      });
      if (!confirmed) {
        return { success: false, cancelled: true, error: null, fieldErrors: {} };
      }

      deletingIdRef.current = id;
      setDeletingId(id);

      return new Promise((resolve) => {
        startTransition(async () => {
          removeOptimistic(id);
          try {
            await deleteOrder(id);
            setOrders((prev) => prev.filter((o) => o.id !== id));
            notifySuccess("Order deleted");
            increment((r) => r + 1);
            resolve({ success: true, error: null, fieldErrors: {} });
          } catch (err) {
            const extracted = extractApiErrors(err);
            notifyError(extracted.message);
            resolve({
              success: false,
              error: extracted.message,
              fieldErrors: extracted.fieldErrors,
            });
          } finally {
            deletingIdRef.current = null;
            setDeletingId(null);
          }
        });
      });
    },
    [increment, removeOptimistic, setOrders]
  );

  return {
    optimisticOrders,
    deleteOrder: handleDelete,
    isPending: deletingId !== null,
    deletingId,
  };
}
