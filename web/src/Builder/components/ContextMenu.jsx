import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActionButton } from "@/Components/Resilience";

export function ContextMenu({
  position,
  targetType,
  canPaste = false,
  canPasteStyle = false,
  onEdit,
  onDuplicate,
  onCopy,
  onPaste,
  onCopyStyle,
  onPasteStyle,
  onResetStyle,
  onSaveAsTemplate,
  onDelete,
  onClose,
}) {
  const { t } = useTranslation();
  const menuRef = useRef(null);
  const [coords, setCoords] = useState({ left: position?.x ?? 0, top: position?.y ?? 0 });

  useLayoutEffect(() => {
    if (!position) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const rect = menuRef.current?.getBoundingClientRect();
    const width = rect?.width || 210;
    const height = rect?.height || 320;
    setCoords({
      left: Math.max(8, Math.min(position.x, vw - width - 8)),
      top: Math.max(8, Math.min(position.y, vh - height - 8)),
    });
  }, [position]);

  useEffect(() => {
    if (!position) return undefined;
    const handlePointerDown = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        onClose?.();
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    const handleScroll = () => onClose?.();

    window.addEventListener("mousedown", handlePointerDown);
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleScroll, true);
    return () => {
      window.removeEventListener("mousedown", handlePointerDown);
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleScroll, true);
    };
  }, [position, onClose]);

  if (!position) return null;

  const typeLabel =
    targetType === "section"
      ? t("builderSection")
      : targetType === "column"
      ? t("builderColumn")
      : t("builderWidget");

  const items = [
    {
      id: "edit",
      label: t("builderEditElement", { element: typeLabel }),
      icon: "fa-solid fa-pen",
      onClick: onEdit,
    },
    {
      id: "duplicate",
      label: t("builderDuplicate"),
      icon: "fa-regular fa-clone",
      shortcut: "Ctrl+D",
      onClick: onDuplicate,
    },
    { divider: true },
    {
      id: "copy",
      label: t("builderCopy"),
      icon: "fa-regular fa-copy",
      onClick: onCopy,
    },
    {
      id: "paste",
      label: t("builderPaste"),
      icon: "fa-regular fa-paste",
      disabled: !canPaste,
      onClick: onPaste,
    },
    {
      id: "copy-style",
      label: t("builderCopyStyle"),
      icon: "fa-solid fa-brush",
      onClick: onCopyStyle,
    },
    {
      id: "paste-style",
      label: t("builderPasteStyle"),
      icon: "fa-solid fa-fill-drip",
      disabled: !canPasteStyle,
      onClick: onPasteStyle,
    },
    {
      id: "reset-style",
      label: t("builderResetStyle"),
      icon: "fa-solid fa-rotate-left",
      onClick: onResetStyle,
    },
    ...(targetType === "section"
      ? [
          { divider: true },
          {
            id: "save-template",
            label: t("builderSaveAsTemplate"),
            icon: "fa-regular fa-bookmark",
            onClick: onSaveAsTemplate,
          },
        ]
      : []),
    { divider: true },
    {
      id: "delete",
      label: t("builderDeleteElement", { element: typeLabel }),
      icon: "fa-solid fa-trash",
      danger: true,
      shortcut: "Del",
      onClick: onDelete,
    },
  ];

  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label={t("builderElementActions", { element: typeLabel })}
      style={{ left: `${coords.left}px`, top: `${coords.top}px` }}
      onContextMenu={(e) => e.preventDefault()}
      className="fixed z-[90] min-w-[210px] rounded-2xl border border-[#353945] bg-[#1e2128] py-1.5 text-xs text-slate-200"
    >
      <div className="mb-1 border-b border-[#2d313d] px-3 py-1 text-xs font-semibold text-slate-400">
        {t("builderElementActions", { element: typeLabel })}
      </div>
      {items.map((item, idx) => {
        if (item.divider) {
          return <div key={`div-${idx}`} role="separator" className="my-1 border-t border-[#2d313d]" />;
        }
        return (
          <ActionButton
            key={item.id || item.label}
            role="menuitem"
            variant="ghost"
            size="xs"
            disabled={item.disabled}
            onClick={() => {
              if (item.disabled) return;
              item.onClick?.();
              onClose?.();
            }}
            className={`mx-1 h-auto! w-[calc(100%-0.5rem)] justify-between! gap-3 rounded-xl! border-0! px-3! py-1.5! text-start font-normal! disabled:opacity-40 ${
              item.danger
                ? "text-rose-400! hover:bg-rose-500/15!"
                : "text-slate-200! hover:bg-[#2c303b]!"
            }`}
          >
            <span className="inline-flex items-center gap-2.5 leading-none">
              <i
                className={`${item.icon} inline-flex w-3.5 items-center justify-center text-xs`}
                aria-hidden="true"
              />
              <span>{item.label}</span>
            </span>
            {item.shortcut && (
              <span className="font-mono text-xs text-slate-400">{item.shortcut}</span>
            )}
          </ActionButton>
        );
      })}
    </div>
  );
}

export default ContextMenu;
