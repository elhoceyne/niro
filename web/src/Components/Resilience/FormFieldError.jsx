import React from "react";
import { AlertCircle } from "lucide-react";
import { translateApiMessage } from "@/utils/i18nDynamic.js";

export function FieldError({ error, className = "" }) {
  if (!error) return null;
  return (
    <p
      role="alert"
      className={`mt-1 text-start text-xs font-medium leading-snug text-danger ${className}`}
    >
      {translateApiMessage(error)}
    </p>
  );
}

export function FormErrorBanner({ message, className = "" }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className={`flex items-start gap-2.5 rounded-[20px] border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-start text-sm text-danger ${className}`}
    >
      <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center leading-none">
        <AlertCircle className="h-4 w-4" aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">{translateApiMessage(message)}</span>
    </div>
  );
}
