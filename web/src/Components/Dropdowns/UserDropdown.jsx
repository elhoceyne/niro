import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";
import { LayoutDashboard, LogOut, Settings, User as UserIcon } from "lucide-react";
import { userAtom } from "@/Components/Atoms/AuthAtoms";
import { IconButton } from "@/Components/UI/Primitives";
import { getFileUrl } from "@/services/files.js";
import { translateRole } from "@/utils/i18nDynamic.js";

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
  const { t } = useTranslation();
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
    t("account");
  const roleLabel = user?.role || window.localStorage.getItem("role") || "";
  const initials = getInitials(user);

  return (
    <div ref={dropdownRef} className="relative inline-flex">
      <IconButton
        type="button"
        tone="neutral"
        size="md"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={t("account")}
        className="overflow-hidden hover:border-primary/50"
      >
        {avatarUrl && !imgFailed ? (
          <img
            alt={displayName}
            src={avatarUrl}
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover"
          />
        ) : initials ? (
          <span className="font-mono-num text-xs font-bold leading-none text-primary">
            {initials}
          </span>
        ) : (
          <UserIcon className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />
        )}
      </IconButton>

      {open ? (
        <div
          role="menu"
          className="absolute end-0 top-full z-50 mt-2 w-56 overflow-hidden rounded-[24px] border border-md-outline-variant bg-md-surface-lowest text-foreground"
        >
          <div className="border-b border-md-outline-variant bg-md-surface-low/60 px-4 py-3">
            <p className="truncate text-sm font-semibold text-foreground">{displayName}</p>
            {roleLabel ? (
              <p className="mt-0.5 truncate text-xs capitalize text-muted">
                {translateRole(roleLabel)}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-0.5 p-1.5 text-xs">
            <Link
              to="/dashboard"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-full px-3.5 py-2 font-medium text-foreground transition-colors hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-primary"
            >
              <LayoutDashboard className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />
              <span>{t("dashboard")}</span>
            </Link>
            <Link
              to="/profile"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-full px-3.5 py-2 font-medium text-foreground transition-colors hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-primary"
            >
              <UserIcon className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />
              <span>{t("profile")}</span>
            </Link>
            <Link
              to="/settings"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-full px-3.5 py-2 font-medium text-foreground transition-colors hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-primary"
            >
              <Settings className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />
              <span>{t("settings")}</span>
            </Link>
          </div>

          <div className="border-t border-md-outline-variant p-1.5">
            <Link
              to="/logout"
              role="menuitem"
              onClick={() => setOpen(false)}
              className="flex items-center gap-2.5 rounded-full px-3.5 py-2 text-xs font-medium text-danger transition-colors hover:bg-danger/10 focus-visible:outline-2 focus-visible:outline-primary"
            >
              <LogOut className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t("logout")}</span>
            </Link>
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default UserDropdown;
