import { useEffect, useActionState, startTransition } from "react";
import { atom, useAtom } from "jotai";
import { useOptimistic } from "react";
import Swal from "sweetalert2";
import { toast } from "react-toastify";
import { fetchOrders, createOrder, deleteOrder } from "@/services/orders.js";

export const ordersAtom = atom([]);
const ordersRefreshAtom = atom(0);

export function useOrders(params = {}) {
  const [, setOrders] = useAtom(ordersAtom);
  const [refresh] = useAtom(ordersRefreshAtom);

  const reload = () => {
    fetchOrders(params).then((res) => {
      setOrders(Array.isArray(res) ? res : (res.data ?? []));
    }).catch(() => {});
  };

  useEffect(() => {
    reload();
  }, [refresh, params.page, params.search, params.client_id]);

  return reload;
}

export function useOrderMutation(clientId, onSuccess) {
  const [, increment] = useAtom(ordersRefreshAtom);

  const [state, dispatch, isPending] = useActionState(async (prev, payload) => {
    try {
      await createOrder(clientId, payload);
      toast.success("Order created", {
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

export function useDeleteOrder() {
  const [orders] = useAtom(ordersAtom);
  const [, increment] = useAtom(ordersRefreshAtom);
  const [optimisticOrders, removeOptimistic] = useOptimistic(
    orders,
    (state, id) => state.filter((o) => o.id !== id)
  );

  const handleDelete = async (id) => {
    const result = await Swal.fire({
      title: "Are you sure?",
      text: "Do you really want to delete this order? This action cannot be undone!",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
      confirmButtonText: "Yes, delete it!",
      cancelButtonText: "Cancel",
    });
    if (result.isConfirmed) {
      startTransition(() => removeOptimistic(id));
      await deleteOrder(id).catch(() => {});
      toast.success("Order deleted", {
        position: "top-center", autoClose: 3000, hideProgressBar: true,
        closeOnClick: true, pauseOnHover: true, draggable: true, theme: "light",
      });
      increment((r) => r + 1);
    }
  };

  return { optimisticOrders, deleteOrder: handleDelete };
}
