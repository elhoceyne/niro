import { niroAlert, niroToast } from "@/Components/Feedback/feedbackStore.js";
import { translateApiMessage } from "@/utils/i18nDynamic.js";

export { niroAlert, niroToast };

export function notifySuccess(message, options) {
  if (!message) return null;
  return niroToast.success(translateApiMessage(message), options);
}

export function notifyError(message, options) {
  if (!message) return null;
  return niroToast.error(translateApiMessage(message), options);
}

export function notifyWarning(message, options) {
  if (!message) return null;
  return niroToast.warning(translateApiMessage(message), options);
}

export function notifyInfo(message, options) {
  if (!message) return null;
  return niroToast.info(translateApiMessage(message), options);
}

export function notifyLoading(message, options) {
  return niroToast.loading(translateApiMessage(message || "Working..."), options);
}

export function notifyNotification({
  title,
  description,
  message,
  tone = "info",
  action,
  duration,
} = {}) {
  return niroToast.notify({
    title: title ? translateApiMessage(title) : "",
    description: translateApiMessage(description || message || ""),
    tone,
    action,
    duration,
  });
}

export function notifyPromise(promiseOrFn, { loading, success, error } = {}) {
  return niroToast.promise(promiseOrFn, {
    loading: translateApiMessage(loading || "Working..."),
    success:
      typeof success === "function"
        ? (res) => translateApiMessage(success(res))
        : translateApiMessage(success || "Completed successfully."),
    error:
      typeof error === "function"
        ? (err) => translateApiMessage(error(err))
        : error
          ? translateApiMessage(error)
          : undefined,
  });
}

export async function confirmAction({
  title = "Are you sure?",
  text = "This action cannot be undone.",
  confirmText = "Confirm",
  cancelText = "Cancel",
  icon = "warning",
  confirmButtonColor = "#dc2626",
  confirmTone,
} = {}) {
  const result = await niroAlert.fire({
    title: translateApiMessage(title),
    text: translateApiMessage(text),
    icon,
    showCancelButton: true,
    confirmButtonColor,
    confirmTone,
    confirmButtonText: translateApiMessage(confirmText),
    cancelButtonText: translateApiMessage(cancelText),
    reverseButtons: true,
  });
  return Boolean(result.isConfirmed);
}

export async function alertMessage({
  title,
  text,
  icon = "info",
  confirmText = "OK",
} = {}) {
  return niroAlert.fire({
    title: title ? translateApiMessage(title) : "",
    text: text ? translateApiMessage(text) : "",
    icon,
    confirmButtonText: translateApiMessage(confirmText),
  });
}

export async function promptAction({
  title,
  text,
  input = "text",
  inputLabel,
  inputPlaceholder,
  inputValue = "",
  inputOptions,
  inputValidator,
  confirmText = "Confirm",
  cancelText = "Cancel",
} = {}) {
  return niroAlert.prompt({
    title: title ? translateApiMessage(title) : "",
    text: text ? translateApiMessage(text) : "",
    input,
    inputLabel: inputLabel ? translateApiMessage(inputLabel) : "",
    inputPlaceholder: inputPlaceholder ? translateApiMessage(inputPlaceholder) : "",
    inputValue,
    inputOptions,
    inputValidator,
    confirmButtonText: translateApiMessage(confirmText),
    cancelButtonText: translateApiMessage(cancelText),
  });
}
