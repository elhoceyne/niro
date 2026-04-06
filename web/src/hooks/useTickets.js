import { useEffect, useActionState, startTransition } from "react";
import { atom, useAtom } from "jotai";
import { useOptimistic } from "react";
import Swal from "sweetalert2";
import { toast } from "react-toastify";
import {
  fetchTickets,
  createTicket,
  updateTicket,
  deleteTicket,
  payTicket,
  cancelTicket,
} from "@/services/tickets.js";

export const ticketsAtom = atom([]);
const ticketsRefreshAtom = atom(0);

export function useTickets(params = {}) {
  const [, setTickets] = useAtom(ticketsAtom);
  const [refresh] = useAtom(ticketsRefreshAtom);

  const reload = () => {
    fetchTickets(params).then((res) => {
      setTickets(res.data ?? []);
    }).catch(() => {});
  };

  useEffect(() => {
    reload();
  }, [refresh, params.sortBy, params.sortDirection, params.search, params.group_id, params.student_id]);

  return reload;
}

export function useTicketMutation(action, ticketData, onSuccess) {
  const [, increment] = useAtom(ticketsRefreshAtom);

  const [state, dispatch, isPending] = useActionState(async (prev, payload) => {
    try {
      if (action === "add") {
        await createTicket(payload);
      } else {
        await updateTicket(ticketData.id, payload);
      }
      toast.success(`Ticket ${action}ed`, {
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

export function useDeleteTicket() {
  const [tickets] = useAtom(ticketsAtom);
  const [, increment] = useAtom(ticketsRefreshAtom);
  const [optimisticTickets, removeOptimistic] = useOptimistic(
    tickets,
    (state, id) => state.filter((t) => t.id !== id)
  );

  const handleDelete = async (id) => {
    const result = await Swal.fire({
      title: "Are you sure?",
      text: "Do you really want to delete this ticket? This action cannot be undone!",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
      confirmButtonText: "Yes, delete it!",
      cancelButtonText: "Cancel",
    });
    if (result.isConfirmed) {
      startTransition(() => removeOptimistic(id));
      await deleteTicket(id).catch(() => {});
      toast.success("Ticket deleted successfully", {
        position: "top-center", autoClose: 3000, hideProgressBar: true,
        closeOnClick: true, pauseOnHover: true, draggable: true, theme: "light",
      });
      increment((r) => r + 1);
    }
  };

  return { optimisticTickets, deleteTicket: handleDelete };
}

export function usePayTicket(reload) {
  const handlePay = async (ticket) => {
    const result = await Swal.fire({
      title: "Are you sure?",
      text: "Do you really want to mark this ticket as paid? This action cannot be undone!",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
      confirmButtonText: "Yes, pay it!",
      cancelButtonText: "Cancel",
    });
    if (result.isConfirmed) {
      await payTicket(ticket.id).catch(() => {});
      toast.success("Ticket paid successfully", {
        position: "top-center", autoClose: 3000, hideProgressBar: true,
        closeOnClick: true, pauseOnHover: true, draggable: true, theme: "light",
      });
      reload();
    }
  };
  return handlePay;
}

export function useCancelTicket(reload) {
  const handleCancel = async (ticket) => {
    const result = await Swal.fire({
      title: "Are you sure?",
      text: "Do you really want to cancel this ticket? This action cannot be undone!",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
      confirmButtonText: "Yes, cancel it!",
      cancelButtonText: "Cancel",
    });
    if (result.isConfirmed) {
      await cancelTicket(ticket.id).catch(() => {});
      toast.success("Ticket canceled successfully", {
        position: "top-center", autoClose: 3000, hideProgressBar: true,
        closeOnClick: true, pauseOnHover: true, draggable: true, theme: "light",
      });
      reload();
    }
  };
  return handleCancel;
}
