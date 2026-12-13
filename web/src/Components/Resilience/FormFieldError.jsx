import React from "react";

export function FieldError({ error, className = "" }) {
  if (!error) return null;
  return (
    <p role="alert" className={`mt-1 text-xs font-medium text-danger ${className}`}>
      {error}
    </p>
  );
}

export function FormErrorBanner({ message, className = "" }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className={`flex items-start gap-2.5 rounded-xl border border-danger/30 bg-danger/10 px-3.5 py-2.5 text-sm text-danger ${className}`}
    >
      <i className="fa-solid fa-circle-exclamation mt-0.5 shrink-0" />
      <span>{message}</span>
    </div>
  );
}
