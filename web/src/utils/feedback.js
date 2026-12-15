import Swal from "sweetalert2";
import { toast } from "react-toastify";
import { translateApiMessage } from "@/utils/i18nDynamic.js";

const TOAST_OPTIONS = {
  position: "top-center",
  autoClose: 3000,
  hideProgressBar: true,
  closeOnClick: true,
  pauseOnHover: true,
  draggable: true,
  theme: "colored",
};

export function notifySuccess(message) {
  if (!message) return;
  toast.success(translateApiMessage(message), TOAST_OPTIONS);
}

export function notifyError(message) {
  if (!message) return;
  toast.error(translateApiMessage(message), TOAST_OPTIONS);
}

export function notifyInfo(message) {
  if (!message) return;
  toast.info(translateApiMessage(message), TOAST_OPTIONS);
}

export async function confirmAction({
  title = "Are you sure?",
  text = "This action cannot be undone.",
  confirmText = "Confirm",
  cancelText = "Cancel",
  icon = "warning",
  confirmButtonColor = "#dc2626",
} = {}) {
  const result = await Swal.fire({
    title: translateApiMessage(title),
    text: translateApiMessage(text),
    icon,
    showCancelButton: true,
    confirmButtonColor,
    cancelButtonColor: "#64748b",
    confirmButtonText: translateApiMessage(confirmText),
    cancelButtonText: translateApiMessage(cancelText),
    reverseButtons: true,
  });
  return Boolean(result.isConfirmed);
}
