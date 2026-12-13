import React, { useEffect, useLayoutEffect, useRef, useState } from "react";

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
      ? "Section"
      : targetType === "column"
      ? "Column"
      : "Widget";

  const items = [
    {
      label: `Edit ${typeLabel}`,
      icon: "fa-solid fa-pen",
      onClick: onEdit,
    },
    {
      label: "Duplicate",
      icon: "fa-regular fa-clone",
      shortcut: "Ctrl+D",
      onClick: onDuplicate,
    },
    { divider: true },
    {
      label: "Copy",
      icon: "fa-regular fa-copy",
      onClick: onCopy,
    },
    {
      label: "Paste",
      icon: "fa-regular fa-paste",
      disabled: !canPaste,
      onClick: onPaste,
    },
    {
      label: "Copy Style",
      icon: "fa-solid fa-brush",
      onClick: onCopyStyle,
    },
    {
      label: "Paste Style",
      icon: "fa-solid fa-fill-drip",
      disabled: !canPasteStyle,
      onClick: onPasteStyle,
    },
    {
      label: "Reset Style",
      icon: "fa-solid fa-rotate-left",
      onClick: onResetStyle,
    },
    ...(targetType === "section"
      ? [
          { divider: true },
          {
            label: "Save as Template",
            icon: "fa-regular fa-bookmark",
            onClick: onSaveAsTemplate,
          },
        ]
      : []),
    { divider: true },
    {
      label: `Delete ${typeLabel}`,
      icon: "fa-solid fa-trash",
      danger: true,
      shortcut: "Del",
      onClick: onDelete,
    },
  ];

  return (
    <div
      ref={menuRef}
      style={{ left: `${coords.left}px`, top: `${coords.top}px` }}
      onContextMenu={(e) => e.preventDefault()}
      className="fixed z-[90] min-w-[210px] rounded-lg border border-[#353945] bg-[#1e2128] py-1.5 text-xs text-slate-200 shadow-2xl"
    >
      <div className="mb-1 border-b border-[#2d313d] px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
        {typeLabel} Actions
      </div>
      {items.map((item, idx) => {
        if (item.divider) {
          return <div key={`div-${idx}`} className="my-1 border-t border-[#2d313d]" />;
        }
        return (
          <button
            key={item.label}
            type="button"
            disabled={item.disabled}
            onClick={() => {
              if (item.disabled) return;
              item.onClick?.();
              onClose?.();
            }}
            className={`flex w-full items-center justify-between gap-3 px-3 py-1.5 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
              item.danger
                ? "text-rose-400 hover:bg-rose-500/15"
                : "text-slate-200 hover:bg-[#2c303b]"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <i className={`${item.icon} w-3.5 text-center text-[11px]`} />
              <span>{item.label}</span>
            </span>
            {item.shortcut && (
              <span className="text-[10px] text-slate-500">{item.shortcut}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export default ContextMenu;
