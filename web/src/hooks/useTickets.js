import {
  startTransition,
  useCallback,
  useEffect,
  useMemo,
  useOptimistic,
  useRef,
  useState,
} from "react";
import { atom, useAtom, useAtomValue } from "jotai";
import { activeDepartmentIdAtom, activeSchoolIdAtom } from "@/config/tenantAtoms.js";
import { extractApiErrors } from "@/config/axios.js";
import { confirmAction, notifyError, notifySuccess } from "@/utils/feedback.js";
import { useAsyncAction } from "@/hooks/useAsyncAction.js";
import {
  fetchTickets,
  fetchWaitingTickets,
  createTicket,
  updateTicket,
  deleteTicket,
  payTicket,
  cancelTicket,
} from "@/services/tickets.js";

export const ticketsAtom = atom([]);
export const waitingTicketsAtom = atom([]);
const ticketsRefreshAtom = atom(0);

export function useTickets(params = {}) {
  const [tickets, setTickets] = useAtom(ticketsAtom);
  const [refresh] = useAtom(ticketsRefreshAtom);
  const activeSchoolId = useAtomValue(activeSchoolIdAtom);
  const activeDepartmentId = useAtomValue(activeDepartmentIdAtom);
  const [totalPages, setTotalPages] = useState(1);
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
      const res = await fetchTickets(stableParams);
      if (requestId === requestIdRef.current) {
        setTickets(res?.data ?? []);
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
  }, [stableParams, setTickets]);

  useEffect(() => {
    reload();
  }, [refresh, activeSchoolId, activeDepartmentId, reload]);

  return useMemo(() => {
    const callable = () => reload();
    callable.tickets = tickets;
    callable.totalPages = totalPages;
    callable.isLoading = isLoading;
    callable.error = error;
    callable.reload = reload;
    return callable;
  }, [reload, tickets, totalPages, isLoading, error]);
}

export function useWaitingTickets(params = {}) {
  const [tickets, setTickets] = useAtom(waitingTicketsAtom);
  const [refresh] = useAtom(ticketsRefreshAtom);
  const activeSchoolId = useAtomValue(activeSchoolIdAtom);
  const activeDepartmentId = useAtomValue(activeDepartmentIdAtom);
  const [totalPages, setTotalPages] = useState(1);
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
      const res = await fetchWaitingTickets(stableParams);
      if (requestId === requestIdRef.current) {
        setTickets(res?.data ?? []);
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
  }, [stableParams, setTickets]);

  useEffect(() => {
    reload();
  }, [refresh, activeSchoolId, activeDepartmentId, reload]);

  return { tickets, totalPages, isLoading, error, reload };
}

export function useTicketMutation(action, ticketData, onSuccess) {
  const [, increment] = useAtom(ticketsRefreshAtom);
  const [state, setState] = useState(null);

  const actionFn = useCallback(
    async (payload) => {
      if (action === "add") {
        const result = await createTicket(payload);
        increment((r) => r + 1);
        return result;
      }
      if (!ticketData?.id) {
        throw new Error("Missing ticket ID for update.");
      }
      const result = await updateTicket(ticketData.id, payload);
      increment((r) => r + 1);
      return result;
    },
    [action, ticketData?.id, increment]
  );

  const { execute, isPending, error, fieldErrors, reset } = useAsyncAction(actionFn, {
    successMessage:
      action === "add" ? "Ticket created successfully" : "Ticket updated successfully",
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

export function useDeleteTicket() {
  const [tickets, setTickets] = useAtom(ticketsAtom);
  const [, increment] = useAtom(ticketsRefreshAtom);
  const [deletingId, setDeletingId] = useState(null);
  const deletingIdRef = useRef(null);

  const [optimisticTickets, removeOptimistic] = useOptimistic(
    tickets,
    (state, id) => state.filter((t) => t.id !== id)
  );

  const handleDelete = useCallback(
    async (id) => {
      if (deletingIdRef.current !== null) {
        return { blocked: true, success: false, error: null, fieldErrors: {} };
      }

      const confirmed = await confirmAction({
        title: "Are you sure?",
        text: "Do you really want to delete this ticket? This action cannot be undone!",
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
            await deleteTicket(id);
            setTickets((prev) => prev.filter((t) => t.id !== id));
            notifySuccess("Ticket deleted successfully");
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
    [increment, removeOptimistic, setTickets]
  );

  return {
    optimisticTickets,
    deleteTicket: handleDelete,
    isPending: deletingId !== null,
    deletingId,
  };
}

export function usePayTicket(reload) {
  const [, increment] = useAtom(ticketsRefreshAtom);
  const [actioningId, setActioningId] = useState(null);
  const actioningIdRef = useRef(null);

  const handlePay = useCallback(
    async (ticket) => {
      if (!ticket?.id || actioningIdRef.current !== null) {
        return { blocked: true, success: false, error: null, fieldErrors: {} };
      }

      const confirmed = await confirmAction({
        title: "Are you sure?",
        text: "Do you really want to mark this ticket as paid? This action cannot be undone!",
        confirmText: "Yes, pay it!",
        confirmButtonColor: "#16a34a",
      });
      if (!confirmed) {
        return { success: false, cancelled: true, error: null, fieldErrors: {} };
      }

      actioningIdRef.current = ticket.id;
      setActioningId(ticket.id);
      try {
        await payTicket(ticket.id);
        notifySuccess("Ticket paid successfully");
        if (typeof reload === "function") {
          await reload();
        } else {
          increment((r) => r + 1);
        }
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
        actioningIdRef.current = null;
        setActioningId(null);
      }
    },
    [reload, increment]
  );

  return useMemo(() => {
    const callable = (ticket) => handlePay(ticket);
    callable.payTicket = handlePay;
    callable.isPending = actioningId !== null;
    callable.actioningId = actioningId;
    return callable;
  }, [handlePay, actioningId]);
}

export function useCancelTicket(reload) {
  const [, increment] = useAtom(ticketsRefreshAtom);
  const [actioningId, setActioningId] = useState(null);
  const actioningIdRef = useRef(null);

  const handleCancel = useCallback(
    async (ticket) => {
      if (!ticket?.id || actioningIdRef.current !== null) {
        return { blocked: true, success: false, error: null, fieldErrors: {} };
      }

      const confirmed = await confirmAction({
        title: "Are you sure?",
        text: "Do you really want to cancel this ticket? This action cannot be undone!",
        confirmText: "Yes, cancel it!",
      });
      if (!confirmed) {
        return { success: false, cancelled: true, error: null, fieldErrors: {} };
      }

      actioningIdRef.current = ticket.id;
      setActioningId(ticket.id);
      try {
        await cancelTicket(ticket.id);
        notifySuccess("Ticket canceled successfully");
        if (typeof reload === "function") {
          await reload();
        } else {
          increment((r) => r + 1);
        }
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
        actioningIdRef.current = null;
        setActioningId(null);
      }
    },
    [reload, increment]
  );

  return useMemo(() => {
    const callable = (ticket) => handleCancel(ticket);
    callable.cancelTicket = handleCancel;
    callable.isPending = actioningId !== null;
    callable.actioningId = actioningId;
    return callable;
  }, [handleCancel, actioningId]);
}
