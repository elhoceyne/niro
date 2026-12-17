import { memo, useCallback, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { X } from "lucide-react";
import { ActionTooltip } from "@/Components/UI/ActionTooltip";
import { SafeBoundary } from "@/Components/Resilience/SafeBoundary";
import {
  DetailSkeleton,
  FormSkeleton,
  TableSkeleton,
} from "@/Components/Resilience/Skeletons";

let openDialogCount = 0;
let savedScrollState = null;

export function acquireDialogScrollLock() {
  if (typeof document === "undefined") return () => {};
  const html = document.documentElement;
  const body = document.body;
  if (openDialogCount === 0) {
    savedScrollState = {
      htmlOverflow: html.style.overflow,
      htmlOverscroll: html.style.overscrollBehavior,
      bodyOverflow: body.style.overflow,
      bodyOverscroll: body.style.overscrollBehavior,
    };
    html.style.overflow = "hidden";
    html.style.overscrollBehavior = "none";
    body.style.overflow = "hidden";
    body.style.overscrollBehavior = "none";
  }
  openDialogCount += 1;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    openDialogCount = Math.max(0, openDialogCount - 1);
    if (openDialogCount === 0 && savedScrollState) {
      html.style.overflow = savedScrollState.htmlOverflow;
      html.style.overscrollBehavior = savedScrollState.htmlOverscroll;
      body.style.overflow = savedScrollState.bodyOverflow;
      body.style.overscrollBehavior = savedScrollState.bodyOverscroll;
      savedScrollState = null;
    }
  };
}

const DIALOG_SIZES = {
  sm: "w-[min(28rem,calc(100vw-2rem))]",
  md: "w-[min(42rem,calc(100vw-2rem))]",
  lg: "w-[min(56rem,calc(100vw-2rem))]",
  xl: "w-[min(68rem,calc(100vw-2rem))]",
  "2xl": "w-[min(76rem,calc(100vw-2rem))]",
  full: "w-[min(84rem,calc(100vw-2rem))]",
};

const DRAWER_SIZES = {
  sm: "w-[min(24rem,100vw)]",
  md: "w-[min(28rem,100vw)]",
  lg: "w-[min(36rem,100vw)]",
  xl: "w-[min(44rem,100vw)]",
};

function renderLoadingFallback(loadingVariant) {
  if (loadingVariant === "detail") return <DetailSkeleton variant="modal" />;
  if (loadingVariant === "table") return <TableSkeleton rows={5} columns={4} bare />;
  return <FormSkeleton />;
}

export function Dialog({
  open = true,
  onClose,
  hide,
  title,
  subtitle,
  headerExtra,
  footer,
  children,
  size = "md",
  fixedHeight = false,
  variant = "modal",
  tone = "default",
  loading = false,
  loadingVariant = "form",
  closeLabel,
  closeOnBackdrop = true,
  hideHeader = false,
  width,
  height,
  bodyClassName = "",
  className = "",
  dataLabel,
  "data-label": dataLabelAttr,
}) {
  const { t } = useTranslation();
  const resolvedCloseLabel = closeLabel ?? t("close");
  const dialogRef = useRef(null);
  const handleClose = useCallback(() => {
    const fn = onClose ?? hide;
    fn?.();
  }, [onClose, hide]);

  useEffect(() => {
    if (!open) return undefined;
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
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        handleClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, handleClose]);

  useEffect(() => {
    if (!open || typeof document === "undefined") return undefined;
    return acquireDialogScrollLock();
  }, [open]);

  if (!open) return null;

  const isDrawer = variant === "drawer";
  const isDark = tone === "dark";

  const sizeClass = width
    ? "max-w-full"
    : isDrawer
      ? DRAWER_SIZES[size] || DRAWER_SIZES.md
      : DIALOG_SIZES[size] || DIALOG_SIZES.md;

  const heightClass = isDrawer
    ? "h-dvh max-h-dvh rounded-none sm:rounded-s-[28px]"
    : height
      ? "max-h-[calc(100dvh-2rem)] rounded-[28px]"
      : fixedHeight
        ? "h-[min(85dvh,800px)] max-h-[calc(100dvh-2rem)] rounded-[28px]"
        : "max-h-[calc(100dvh-2rem)] rounded-[28px]";

  const surfaceClass = isDark
    ? "border-[#2d313d] bg-[#16181e] text-slate-100"
    : "border-md-outline-variant bg-md-surface-lowest text-foreground";

  const headerClass = isDark
    ? "border-[#2d313d] bg-[#1e2128]"
    : "border-md-outline-variant bg-md-surface-container/75";

  const closeBtnClass = isDark
    ? "border-[#353945] bg-[#262932] text-slate-300 hover:border-slate-500 hover:bg-[#2d3d3d] hover:text-white"
    : "border-md-outline-variant bg-md-surface-lowest text-muted hover:border-md-outline hover:bg-md-surface-high hover:text-foreground";

  const footerClass = isDark
    ? "border-[#2d313d] bg-[#1e2128]"
    : "border-md-outline-variant bg-md-surface-container/55";

  const accessibleLabel =
    typeof title === "string" && title.trim()
      ? title
      : t("dialogAriaDefault", { defaultValue: "Dialog" });

  return (
    <dialog
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-label={accessibleLabel}
      data-label={dataLabelAttr || dataLabel || accessibleLabel}
      data-variant={variant}
      onCancel={(event) => {
        event.preventDefault();
        handleClose();
      }}
      onClick={(event) => {
        if (closeOnBackdrop && event.target === dialogRef.current) {
          handleClose();
        }
      }}
      className="niro-dialog"
    >
      <div
        style={{
          ...(width ? { width } : {}),
          ...(height
            ? { height, maxHeight: isDrawer ? "100dvh" : "calc(100dvh - 2rem)" }
            : {}),
        }}
        className={`flex min-h-0 flex-col overflow-hidden border ${surfaceClass} ${sizeClass} ${heightClass} ${className}`}
      >
        {!hideHeader ? (
          <div
            className={`flex shrink-0 items-center justify-between gap-4 border-b px-5 py-3.5 ${headerClass}`}
          >
            <div className="min-w-0 flex-1">
              <h2 className="font-display truncate text-base font-semibold text-inherit">
                {title || t("dialogDefaultTitle", { defaultValue: "Details" })}
              </h2>
              {subtitle ? (
                <p
                  className={`mt-0.5 truncate text-xs ${
                    isDark ? "text-slate-400" : "text-muted"
                  }`}
                >
                  {subtitle}
                </p>
              ) : null}
            </div>
            <div className="flex shrink-0 items-center gap-2">
              {headerExtra}
              <ActionTooltip label={resolvedCloseLabel}>
                <button
                  type="button"
                  onClick={handleClose}
                  aria-label={resolvedCloseLabel}
                  data-label="dialog-close"
                  className={`inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border leading-none transition-[border-radius,background-color,border-color,color] hover:bg-md-surface-high active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${closeBtnClass}`}
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </ActionTooltip>
            </div>
          </div>
        ) : null}

        <div
          className={`w-full min-h-0 flex-1 overflow-y-auto overscroll-contain p-5 sm:p-6 ${bodyClassName}`}
        >
          <SafeBoundary
            variant="section"
            title={t("dialogContentError", { defaultValue: "Dialog content error" })}
            fallback={<FormSkeleton />}
          >
            {loading ? renderLoadingFallback(loadingVariant) : children}
          </SafeBoundary>
        </div>

        {footer ? (
          <div
            className={`flex shrink-0 flex-wrap items-center justify-end gap-2.5 border-t px-5 py-3.5 ${footerClass}`}
          >
            {footer}
          </div>
        ) : null}
      </div>
    </dialog>
  );
}

export default memo(Dialog);
