import { useCallback, useRef, useState } from "react";
import { extractApiErrors } from "@/config/axios.js";
import { validateSchema } from "@/utils/validation.js";
import { notifyError, notifySuccess } from "@/utils/feedback.js";

export function useAsyncAction(actionFn, options = {}) {
  const { schema, successMessage, onSuccess, toastOnError = false } = options;
  const inFlightRef = useRef(false);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});

  const reset = useCallback(() => {
    setError("");
    setFieldErrors({});
  }, []);

  const execute = useCallback(
    async (...args) => {
      if (inFlightRef.current) {
        return { blocked: true, success: false };
      }

      setError("");
      setFieldErrors({});

      if (schema && args.length > 0) {
        const validation = validateSchema(schema, args[0]);
        if (!validation.success) {
          setFieldErrors(validation.fieldErrors);
          setError(validation.message);
          return {
            success: false,
            error: validation.message,
            fieldErrors: validation.fieldErrors,
          };
        }
      }

      inFlightRef.current = true;
      setIsPending(true);

      try {
        const data = await actionFn(...args);
        if (successMessage) {
          notifySuccess(
            typeof successMessage === "function" ? successMessage(data) : successMessage
          );
        }
        await onSuccess?.(data);
        return { success: true, data, fieldErrors: {} };
      } catch (err) {
        const extracted = extractApiErrors(err);
        setError(extracted.message);
        setFieldErrors(extracted.fieldErrors);
        if (toastOnError && Object.keys(extracted.fieldErrors).length === 0) {
          notifyError(extracted.message);
        }
        return {
          success: false,
          error: extracted.message,
          fieldErrors: extracted.fieldErrors,
        };
      } finally {
        inFlightRef.current = false;
        setIsPending(false);
      }
    },
    [actionFn, schema, successMessage, onSuccess, toastOnError]
  );

  return {
    execute,
    isPending,
    error,
    fieldErrors,
    setFieldErrors,
    setError,
    reset,
  };
}
