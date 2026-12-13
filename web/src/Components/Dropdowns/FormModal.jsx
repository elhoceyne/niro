import { memo, useEffect, useRef } from "react";
import { X } from "lucide-react";
import { PortalWrapper } from "@/Layouts/PortalWrapper";
import { SafeBoundary } from "@/Components/Resilience/SafeBoundary";
import { FormSkeleton } from "@/Components/Resilience/Skeletons";

export function FormModal({ children, hide, title, width, height }) {
  const modalRef = useRef(null);

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        hide?.();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [hide]);

  return (
    <PortalWrapper>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title || "Dialog"}
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs sm:p-6"
        onClick={(event) => {
          if (event.currentTarget === event.target) {
            hide?.();
          }
        }}
      >
        <div
          ref={modalRef}
          style={{ width, height }}
          className="z-50 flex max-h-[92vh] w-fit max-w-full flex-col overflow-hidden rounded-lg border border-border bg-surface text-foreground shadow-2xl xl:max-w-6xl"
        >
          <div className="flex items-center justify-between gap-4 border-b border-border bg-canvas/70 px-5 py-3.5">
            <h6 className="font-display text-sm font-semibold capitalize text-foreground">
              {title || "Details"}
            </h6>
            <button
              type="button"
              onClick={() => hide?.()}
              aria-label="Close modal"
              className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-surface-elevated hover:text-foreground"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="w-full overflow-auto p-5 sm:p-6">
            <SafeBoundary
              variant="section"
              title="Form error"
              fallback={<FormSkeleton />}
            >
              {children}
            </SafeBoundary>
          </div>
        </div>
      </div>
    </PortalWrapper>
  );
}

export default memo(FormModal);
