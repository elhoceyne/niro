import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";

/**
 * Lightweight portal hover/focus popover so icon actions explain what they do
 * cleanly without getting clipped by overflow-hidden tables, dialogs, or navbars.
 */
export function ActionTooltip({
  label,
  description,
  placement = "top",
  disabled = false,
  children,
}) {
  const tooltipId = useId();
  const triggerRef = useRef(null);
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState({ top: 0, left: 0, actualPlacement: placement });

  const updatePosition = useCallback(() => {
    const el = triggerRef.current;
    if (!el || typeof window === "undefined") return;
    const rect = el.getBoundingClientRect();
    let actualPlacement = placement;
    if (placement === "top" && rect.top < 44) {
      actualPlacement = "bottom";
    } else if (placement === "bottom" && window.innerHeight - rect.bottom < 44) {
      actualPlacement = "top";
    }

    const rawLeft = rect.left + rect.width / 2;
    const clampedLeft = Math.max(12, Math.min(window.innerWidth - 12, rawLeft));
    const top = actualPlacement === "bottom" ? rect.bottom + 8 : rect.top - 8;

    setCoords({ top, left: clampedLeft, actualPlacement });
  }, [placement]);

  const handleOpen = useCallback(() => {
    if (disabled || !label) return;
    updatePosition();
    setOpen(true);
  }, [disabled, label, updatePosition]);

  const handleClose = useCallback(() => {
    setOpen(false);
  }, []);

  useEffect(() => {
    if (!open || typeof window === "undefined") return undefined;

    const handleKey = (e) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
    };
    const handleReposition = () => updatePosition();

    window.addEventListener("keydown", handleKey);
    window.addEventListener("scroll", handleReposition, true);
    window.addEventListener("resize", handleReposition);
    return () => {
      window.removeEventListener("keydown", handleKey);
      window.removeEventListener("scroll", handleReposition, true);
      window.removeEventListener("resize", handleReposition);
    };
  }, [open, updatePosition]);

  if (!label || disabled || !React.isValidElement(children)) {
    return children;
  }

  const childProps = children.props || {};
  const existingDescribedBy = childProps["aria-describedby"];

  const cloned = React.cloneElement(children, {
    ref: (node) => {
      triggerRef.current = node;
      const origRef = children.ref;
      if (typeof origRef === "function") {
        origRef(node);
      } else if (origRef && typeof origRef === "object") {
        origRef.current = node;
      }
    },
    "aria-describedby": open
      ? [existingDescribedBy, tooltipId].filter(Boolean).join(" ")
      : existingDescribedBy,
    onMouseEnter: (e) => {
      handleOpen();
      childProps.onMouseEnter?.(e);
    },
    onMouseLeave: (e) => {
      handleClose();
      childProps.onMouseLeave?.(e);
    },
    onFocus: (e) => {
      handleOpen();
      childProps.onFocus?.(e);
    },
    onBlur: (e) => {
      handleClose();
      childProps.onBlur?.(e);
    },
    onPointerDown: (e) => {
      handleClose();
      childProps.onPointerDown?.(e);
    },
  });

  const isBottom = coords.actualPlacement === "bottom";

  return (
    <>
      {cloned}
      {open && typeof document !== "undefined"
        ? createPortal(
            <div
              id={tooltipId}
              role="tooltip"
              style={{
                position: "fixed",
                top: `${coords.top}px`,
                left: `${coords.left}px`,
                transform: isBottom ? "translate(-50%, 0)" : "translate(-50%, -100%)",
              }}
              className="pointer-events-none z-[140] rounded-xl border border-md-outline-variant/25 bg-foreground px-2.5 py-1.5 text-[11px] font-medium leading-tight text-md-surface-lowest shadow-lg whitespace-nowrap"
            >
              <div>{label}</div>
              {description ? (
                <div className="mt-0.5 text-[10px] font-normal opacity-80">{description}</div>
              ) : null}
              <span
                aria-hidden="true"
                className={`absolute left-1/2 h-2 w-2 -translate-x-1/2 rotate-45 bg-foreground ${
                  isBottom ? "-top-1" : "-bottom-1"
                }`}
              />
            </div>,
            document.body
          )
        : null}
    </>
  );
}

export default ActionTooltip;
