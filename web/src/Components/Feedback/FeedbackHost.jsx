import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { ActionTooltip } from "@/Components/UI/ActionTooltip";
import {
  dismissToast,
  getFeedbackSnapshot,
  pauseToast,
  resolveActiveAlert,
  resumeToast,
  subscribeFeedback,
} from "./feedbackStore";

// Pure inline SVG icons — zero external library dependency
function ToneIcon({ type, className = "h-5 w-5" }) {
  switch (type) {
    case "success":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
          <path d="m8.5 12.5 2.4 2.4 4.8-5.2" />
        </svg>
      );
    case "error":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
          <path d="m15 9-6 6" />
          <path d="m9 9 6 6" />
        </svg>
      );
    case "warning":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0Z" />
          <path d="M12 9v4" />
          <path d="M12 17h.01" />
        </svg>
      );
    case "question":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
          <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
          <path d="M12 17h.01" />
        </svg>
      );
    case "loading":
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" className={`niro-spin ${className}`} aria-hidden="true">
          <path d="M21 12a9 9 0 1 1-6.219-8.56" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
          <circle cx="12" cy="12" r="10" />
          <path d="M12 16v-4" />
          <path d="M12 8h.01" />
        </svg>
      );
  }
}

function CloseIcon({ className = "h-4 w-4" }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M18 6 6 18" />
      <path d="m6 6 12 12" />
    </svg>
  );
}

const TOAST_TONES = {
  success: {
    container: "border-emerald-500/35 bg-md-surface-lowest text-foreground shadow-lg shadow-emerald-950/10",
    iconWrap: "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400",
    bar: "bg-emerald-500",
  },
  error: {
    container: "border-red-500/35 bg-md-surface-lowest text-foreground shadow-lg shadow-red-950/10",
    iconWrap: "bg-red-500/12 text-red-600 dark:text-red-400",
    bar: "bg-red-500",
  },
  warning: {
    container: "border-amber-500/35 bg-md-surface-lowest text-foreground shadow-lg shadow-amber-950/10",
    iconWrap: "bg-amber-500/12 text-amber-600 dark:text-amber-400",
    bar: "bg-amber-500",
  },
  info: {
    container: "border-primary/30 bg-md-surface-lowest text-foreground shadow-lg shadow-blue-950/10",
    iconWrap: "bg-md-primary-container text-primary",
    bar: "bg-primary",
  },
  loading: {
    container: "border-md-outline-variant bg-md-surface-lowest text-foreground shadow-lg",
    iconWrap: "bg-md-surface-container text-primary",
    bar: "bg-primary",
  },
};

const ALERT_BUTTON_TONES = {
  primary:
    "border-primary bg-primary text-on-primary hover:border-primary-hover hover:bg-primary-hover",
  danger:
    "border-danger bg-danger text-white hover:opacity-90",
  warning:
    "border-warning bg-warning text-slate-950 hover:opacity-90",
  success:
    "border-success bg-success text-white hover:opacity-90",
  neutral:
    "border-md-outline-variant bg-md-surface-low text-foreground hover:bg-md-surface-high",
};

function ToastItem({ toast }) {
  const { t } = useTranslation();
  const [dragX, setDragX] = useState(0);
  const swipeStartRef = useRef(null);
  const tone = TOAST_TONES[toast.type] || TOAST_TONES.info;
  const isError = toast.type === "error";

  const handlePointerDown = (e) => {
    if (e.target.closest("button")) return;
    swipeStartRef.current = e.clientX;
  };

  const handlePointerMove = (e) => {
    if (swipeStartRef.current === null) return;
    setDragX(e.clientX - swipeStartRef.current);
  };

  const handlePointerUp = () => {
    if (swipeStartRef.current === null) return;
    if (Math.abs(dragX) > 72) {
      dismissToast(toast.id);
    } else {
      setDragX(0);
    }
    swipeStartRef.current = null;
  };

  const progressPct =
    toast.duration > 0 ? Math.max(0, Math.min(100, (toast.remaining / toast.duration) * 100)) : 0;

  return (
    <div
      role={isError ? "alert" : "status"}
      aria-live={isError ? "assertive" : "polite"}
      data-label="niro-toast"
      data-toast-type={toast.type}
      data-toast-kind={toast.kind}
      onMouseEnter={() => pauseToast(toast.id)}
      onMouseLeave={() => resumeToast(toast.id)}
      onFocus={() => pauseToast(toast.id)}
      onBlur={() => resumeToast(toast.id)}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      style={
        dragX !== 0
          ? { transform: `translateX(${dragX}px)`, opacity: Math.max(0.25, 1 - Math.abs(dragX) / 160) }
          : undefined
      }
      className={`niro-toast-enter pointer-events-auto relative w-full overflow-hidden rounded-[20px] border p-3.5 backdrop-blur-md transition-opacity ${tone.container}`}
    >
      <div className="flex items-start gap-3">
        <div
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl ${tone.iconWrap}`}
        >
          <ToneIcon type={toast.type} className="h-4.5 w-4.5" />
        </div>

        <div className="min-w-0 flex-1 pt-0.5">
          {toast.title ? (
            <p className="font-display text-xs font-semibold leading-snug text-foreground">
              {toast.title}
            </p>
          ) : null}
          {toast.description ? (
            <p
              className={`text-xs leading-relaxed ${
                toast.title ? "mt-0.5 text-muted" : "font-medium text-foreground"
              }`}
            >
              {toast.description}
            </p>
          ) : null}

          {toast.action?.label ? (
            <div className="mt-2">
              <button
                type="button"
                onClick={() => {
                  toast.action.onClick?.();
                  dismissToast(toast.id);
                }}
                className="inline-flex h-7 items-center rounded-full border border-primary/30 bg-md-primary-container px-3 text-[11px] font-semibold text-md-on-primary-container transition-[border-radius,background-color] hover:bg-md-primary-container/80 active:rounded-xl"
              >
                {toast.action.label}
              </button>
            </div>
          ) : null}
        </div>

        <ActionTooltip label={t("close", { defaultValue: "Close" })}>
          <button
            type="button"
            onClick={() => dismissToast(toast.id)}
            aria-label={t("close", { defaultValue: "Close" })}
            data-label="niro-toast-close"
            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-md-surface-high hover:text-foreground"
          >
            <CloseIcon className="h-3.5 w-3.5" />
          </button>
        </ActionTooltip>
      </div>

      {toast.duration > 0 ? (
        <div className="absolute inset-x-0 bottom-0 h-0.5 bg-md-surface-container">
          <div
            key={`${toast.id}-${toast.resumedAt}-${toast.paused}`}
            className={`h-full origin-left rtl:origin-right ${tone.bar}`}
            style={{
              width: `${progressPct}%`,
              animation: toast.paused
                ? "none"
                : `niro-countdown ${toast.remaining}ms linear forwards`,
            }}
          />
        </div>
      ) : null}
    </div>
  );
}

function ToastViewport({ toasts }) {
  if (!toasts || toasts.length === 0) return null;

  return (
    <section
      aria-label="Notifications"
      data-label="niro-toast-viewport"
      className="no-print pointer-events-none fixed top-4 end-4 z-[90] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2.5"
    >
      {toasts.map((item) => (
        <ToastItem key={item.id} toast={item} />
      ))}
    </section>
  );
}

function AlertDialogViewport({ alert }) {
  const { t } = useTranslation();
  const [inputValue, setInputValue] = useState("");
  const [validationError, setValidationError] = useState("");
  const [confirmLoading, setConfirmLoading] = useState(false);
  const confirmBtnRef = useRef(null);
  const inputRef = useRef(null);
  const dialogRef = useRef(null);

  useEffect(() => {
    if (!alert) return undefined;
    const el = dialogRef.current;
    if (!el) return undefined;

    if (typeof el.showModal === "function") {
      if (!el.open) {
        try {
          el.showModal();
        } catch {
          el.setAttribute("open", "");
        }
      }
    } else {
      el.setAttribute("open", "");
    }

    return () => {
      if (typeof el.close === "function" && el.open) {
        try {
          el.close();
        } catch {
          el.removeAttribute("open");
        }
      } else {
        el.removeAttribute("open");
      }
    };
  }, [alert]);

  useEffect(() => {
    if (!alert) return;
    setInputValue(alert.inputValue ?? "");
    setValidationError("");
    setConfirmLoading(false);

    const timer = window.setTimeout(() => {
      if (alert.input && inputRef.current) {
        inputRef.current.focus();
      } else if (confirmBtnRef.current) {
        confirmBtnRef.current.focus();
      }
    }, 10);

    return () => window.clearTimeout(timer);
  }, [alert]);

  useEffect(() => {
    if (!alert || !alert.allowEscapeKey) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape" && !confirmLoading) {
        event.preventDefault();
        resolveActiveAlert({
          isConfirmed: false,
          isDenied: false,
          isDismissed: true,
          dismiss: "esc",
        });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [alert, confirmLoading]);

  if (!alert) return null;

  const iconToneClass =
    alert.icon === "error"
      ? "bg-red-500/12 text-red-600 dark:text-red-400"
      : alert.icon === "warning"
        ? "bg-amber-500/12 text-amber-600 dark:text-amber-400"
        : alert.icon === "success"
          ? "bg-emerald-500/12 text-emerald-600 dark:text-emerald-400"
          : "bg-md-primary-container text-primary";

  const handleConfirm = async () => {
    if (confirmLoading) return;
    if (alert.input && alert.inputValidator) {
      const errMsg = await alert.inputValidator(inputValue);
      if (errMsg) {
        setValidationError(String(errMsg));
        return;
      }
    }

    let finalValue = alert.input ? inputValue : true;
    if (alert.preConfirm) {
      setConfirmLoading(true);
      setValidationError("");
      try {
        const res = await alert.preConfirm(alert.input ? inputValue : undefined);
        if (res === false) {
          setConfirmLoading(false);
          return;
        }
        if (res !== undefined) {
          finalValue = res;
        }
      } catch (err) {
        setValidationError(err?.message || "Action failed.");
        setConfirmLoading(false);
        return;
      }
    }

    resolveActiveAlert({
      isConfirmed: true,
      isDenied: false,
      isDismissed: false,
      value: finalValue,
    });
  };

  const handleDeny = () => {
    if (confirmLoading) return;
    resolveActiveAlert({
      isConfirmed: false,
      isDenied: true,
      isDismissed: false,
      value: false,
    });
  };

  const handleDismiss = (reason = "cancel") => {
    if (confirmLoading) return;
    resolveActiveAlert({
      isConfirmed: false,
      isDenied: false,
      isDismissed: true,
      dismiss: reason,
    });
  };

  const confirmBtn = alert.showConfirmButton ? (
    <button
      key="confirm"
      ref={confirmBtnRef}
      type="button"
      disabled={confirmLoading}
      onClick={handleConfirm}
      data-label="niro-alert-confirm"
      className={`inline-flex h-10 min-w-[96px] items-center justify-center gap-2 rounded-full border px-5 text-xs font-semibold leading-none whitespace-nowrap transition-[border-radius,background-color,opacity] active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary disabled:opacity-60 ${
        ALERT_BUTTON_TONES[alert.confirmTone] || ALERT_BUTTON_TONES.primary
      }`}
    >
      {confirmLoading ? <ToneIcon type="loading" className="h-3.5 w-3.5" /> : null}
      <span>{alert.confirmButtonText}</span>
    </button>
  ) : null;

  const denyBtn = alert.showDenyButton ? (
    <button
      key="deny"
      type="button"
      disabled={confirmLoading}
      onClick={handleDeny}
      data-label="niro-alert-deny"
      className={`inline-flex h-10 min-w-[88px] items-center justify-center rounded-full border px-4 text-xs font-semibold leading-none whitespace-nowrap transition-[border-radius,background-color] active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
        ALERT_BUTTON_TONES[alert.denyTone] || ALERT_BUTTON_TONES.neutral
      }`}
    >
      {alert.denyButtonText}
    </button>
  ) : null;

  const cancelBtn = alert.showCancelButton ? (
    <button
      key="cancel"
      type="button"
      disabled={confirmLoading}
      onClick={() => handleDismiss("cancel")}
      data-label="niro-alert-cancel"
      className="inline-flex h-10 min-w-[88px] items-center justify-center rounded-full border border-md-outline-variant bg-md-surface-low px-4 text-xs font-medium leading-none text-foreground whitespace-nowrap transition-[border-radius,background-color] hover:bg-md-surface-high active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      {alert.cancelButtonText}
    </button>
  ) : null;

  const buttons = alert.reverseButtons
    ? [cancelBtn, denyBtn, confirmBtn].filter(Boolean)
    : [confirmBtn, denyBtn, cancelBtn].filter(Boolean);

  return (
    <dialog
      ref={dialogRef}
      onCancel={(e) => {
        e.preventDefault();
        if (alert.allowEscapeKey && !confirmLoading) {
          handleDismiss("esc");
        }
      }}
      className="niro-backdrop-enter no-print fixed inset-0 z-[100] m-0 flex h-screen w-screen max-h-none max-w-none items-center justify-center border-0 bg-slate-950/60 p-4 backdrop-blur-sm backdrop:bg-transparent"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && alert.allowOutsideClick) {
          handleDismiss("backdrop");
        }
      }}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="niro-alert-title"
        aria-describedby={alert.text ? "niro-alert-desc" : undefined}
        data-label="niro-alert-dialog"
        data-alert-icon={alert.icon}
        className="niro-alert-enter relative flex max-h-[calc(100dvh-2rem)] w-full max-w-md flex-col overflow-hidden rounded-[28px] border border-md-outline-variant bg-md-surface-lowest p-6 text-foreground shadow-2xl"
      >
        {alert.showCloseButton ? (
          <ActionTooltip label={t("close", { defaultValue: "Close" })}>
            <button
              type="button"
              onClick={() => handleDismiss("close")}
              aria-label={t("close", { defaultValue: "Close" })}
              data-label="niro-alert-close"
              className="absolute top-4 end-4 z-10 inline-flex h-8 w-8 items-center justify-center rounded-full border border-md-outline-variant bg-md-surface-low text-muted transition-colors hover:bg-md-surface-high hover:text-foreground"
            >
              <CloseIcon className="h-4 w-4" />
            </button>
          </ActionTooltip>
        ) : null}

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pe-1">
        <div className="flex flex-col items-center text-center">
          <div
            className={`mb-4 flex h-14 w-14 items-center justify-center rounded-[20px] ${iconToneClass}`}
          >
            <ToneIcon type={alert.icon} className="h-7 w-7" />
          </div>

          {alert.badge ? (
            <span className="mb-2 rounded-full bg-md-surface-container px-2.5 py-0.5 text-[11px] font-semibold text-muted">
              {alert.badge}
            </span>
          ) : null}

          {alert.title ? (
            <h2
              id="niro-alert-title"
              className="font-display text-lg font-bold tracking-tight text-foreground"
            >
              {alert.title}
            </h2>
          ) : null}

          {alert.subtitle ? (
            <p className="mt-1 text-xs font-medium text-muted">{alert.subtitle}</p>
          ) : null}

          {alert.text ? (
            <p
              id="niro-alert-desc"
              className="mt-2 max-w-sm text-sm leading-relaxed text-muted"
            >
              {alert.text}
            </p>
          ) : null}
        </div>

        {alert.input ? (
          <div className="mt-4 space-y-1.5">
            {alert.inputLabel ? (
              <label className="block text-xs font-medium text-foreground">
                {alert.inputLabel}
              </label>
            ) : null}
            {alert.input === "textarea" ? (
              <textarea
                ref={inputRef}
                rows={3}
                value={inputValue}
                placeholder={alert.inputPlaceholder}
                onChange={(e) => {
                  setInputValue(e.target.value);
                  if (validationError) setValidationError("");
                }}
                className="w-full rounded-2xl border border-md-outline-variant bg-md-surface-low p-3 text-sm text-foreground placeholder:text-placeholder focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
              />
            ) : alert.input === "select" && alert.inputOptions ? (
              <select
                ref={inputRef}
                value={inputValue}
                onChange={(e) => {
                  setInputValue(e.target.value);
                  if (validationError) setValidationError("");
                }}
                className="h-10 w-full rounded-xl border border-md-outline-variant bg-md-surface-low px-3 text-sm text-foreground focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
              >
                {Object.entries(alert.inputOptions).map(([val, label]) => (
                  <option key={val} value={val}>
                    {label}
                  </option>
                ))}
              </select>
            ) : (
              <input
                ref={inputRef}
                type={alert.input}
                value={inputValue}
                placeholder={alert.inputPlaceholder}
                onChange={(e) => {
                  setInputValue(e.target.value);
                  if (validationError) setValidationError("");
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleConfirm();
                  }
                }}
                className="h-10 w-full rounded-xl border border-md-outline-variant bg-md-surface-low px-3 text-sm text-foreground placeholder:text-placeholder focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
              />
            )}
            {validationError ? (
              <p role="alert" className="text-xs font-medium text-danger">
                {validationError}
              </p>
            ) : null}
          </div>
        ) : validationError ? (
          <p role="alert" className="mt-3 text-center text-xs font-medium text-danger">
            {validationError}
          </p>
        ) : null}
        </div>

        {buttons.length > 0 ? (
          <div className="mt-5 flex shrink-0 flex-wrap items-center justify-center gap-2.5">
            {buttons}
          </div>
        ) : null}

        {alert.timer && alert.timerProgressBar ? (
          <div className="absolute inset-x-0 bottom-0 h-1 bg-md-surface-container">
            <div
              className="h-full origin-left bg-primary"
              style={{ animation: `niro-countdown ${alert.timer}ms linear forwards` }}
            />
          </div>
        ) : null}
      </div>
    </dialog>
  );
}

export function FeedbackHost() {
  const snapshot = useSyncExternalStore(
    subscribeFeedback,
    getFeedbackSnapshot,
    getFeedbackSnapshot
  );

  if (typeof document === "undefined") return null;

  return createPortal(
    <>
      <ToastViewport toasts={snapshot.toasts} />
      <AlertDialogViewport alert={snapshot.activeAlert} />
    </>,
    document.body
  );
}

export default FeedbackHost;
