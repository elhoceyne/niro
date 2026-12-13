import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAtomValue } from "jotai";
import { userAtom } from "@/Components/Atoms/AuthAtoms";
import { getFileUrl } from "@/services/files.js";

function getInitials(user) {
  const first = (user?.firstname || "").trim();
  const last = (user?.lastname || "").trim();
  if (first || last) {
    return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase();
  }
  const email = (user?.email || "").trim();
  if (email) return email.charAt(0).toUpperCase();
  return "";
}

export const UserDropdown = () => {
  const [open, setOpen] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);
  const dropdownRef = useRef(null);
  const user = useAtomValue(userAtom);

  const rawAvatar =
    user?.profile_picture?.url ||
    user?.profile_picture ||
    window.localStorage.getItem("profile_picture_url") ||
    "";
  const avatarUrl = rawAvatar ? getFileUrl(rawAvatar) : "";

  useEffect(() => {
    setImgFailed(false);
  }, [avatarUrl]);

  useEffect(() => {
    if (!open) return undefined;

    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setOpen(false);
    };

    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const displayName =
    [user?.firstname, user?.lastname].filter(Boolean).join(" ") ||
    user?.name ||
    "Account";
  const roleLabel = user?.role || window.localStorage.getItem("role") || "";
  const initials = getInitials(user);

  return (
    <div ref={dropdownRef} className="relative inline-flex">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label="User menu"
        className="inline-flex h-9 w-9 items-center justify-center overflow-hidden rounded-full border border-border bg-surface-elevated text-foreground transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        {avatarUrl && !imgFailed ? (
          <img
            alt={displayName}
            src={avatarUrl}
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover"
          />
        ) : initials ? (
          <span className="text-xs font-bold text-primary">{initials}</span>
        ) : (
          <i className="fa-solid fa-user text-sm text-muted" />
        )}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute end-0 top-full z-50 mt-2 w-56 overflow-hidden rounded-xl border border-border bg-surface text-foreground shadow-xl"
        >
          <div className="border-b border-border px-4 py-3">
            <p className="truncate text-sm font-semibold text-foreground">{displayName}</p>
            {roleLabel ? (
              <p className="mt-0.5 truncate text-xs capitalize text-muted">{roleLabel}</p>
            ) : null}
          </div>

          <div className="flex flex-col gap-0.5 p-1.5 text-sm">
            <Link
              to="/dashboard"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-foreground transition-colors hover:bg-surface-elevated"
            >
              <i className="fa-solid fa-gauge-high w-4 text-center text-xs text-primary" />
              <span>Dashboard</span>
            </Link>
            <Link
              to="/profile"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-foreground transition-colors hover:bg-surface-elevated"
            >
              <i className="fa-solid fa-circle-user w-4 text-center text-xs text-primary" />
              <span>Profile</span>
            </Link>
            <Link
              to="/settings"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-foreground transition-colors hover:bg-surface-elevated"
            >
              <i className="fa-solid fa-gear w-4 text-center text-xs text-primary" />
              <span>Settings</span>
            </Link>
          </div>

          <div className="border-t border-border p-1.5">
            <Link
              to="/logout"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-danger transition-colors hover:bg-danger/10"
            >
              <i className="fa-solid fa-right-from-bracket w-4 text-center text-xs" />
              <span>Logout</span>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserDropdown;
