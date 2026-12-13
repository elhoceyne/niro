import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAtom } from "jotai";
import { toast } from "react-toastify";
import notificationSound from "@/assets/audio/notification-1.wav";
import useEcho from "@/config/echo";
import { bootstrapAtom } from "@/config/atoms.js";
import { extractApiErrors } from "@/config/axios.js";
import { notificationsAtom } from "@/hooks/useNotifications.js";
import {
  fetchNotifications,
  markAllNotificationsSeen,
  markNotificationSeen,
} from "@/services/notifications.js";
import { InlineSpinner } from "@/Components/Resilience";
import { NiroLogo } from "@/Components/Brand/NiroLogo";

const ICON_MAP = {
  warning: "fa-solid fa-triangle-exclamation text-warning",
  info: "fa-solid fa-circle-info text-info",
  success: "fa-solid fa-circle-check text-success",
  danger: "fa-solid fa-circle-xmark text-danger",
};

const BG_MAP = {
  warning: "border-warning/25 bg-warning/5",
  danger: "border-danger/25 bg-danger/5",
  success: "border-success/25 bg-success/5",
  info: "border-info/25 bg-info/5",
};

const notifyIncoming = async () => {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) {
      const audioContext = new AudioCtx();
      const audioElement = new Audio(notificationSound);
      audioElement.addEventListener("canplaythrough", () => {
        try {
          const audioSource = audioContext.createMediaElementSource(audioElement);
          audioSource.connect(audioContext.destination);
          audioElement.play().catch(() => {});
        } catch {
          // Ignore browser autoplay restrictions
        }
      });
    }
  } catch {
    // Ignore audio context errors
  }

  toast.info("You have new notifications", {
    position: "top-right",
    hideProgressBar: true,
    closeOnClick: true,
    pauseOnHover: true,
  });

  if (typeof Notification !== "undefined" && Notification.permission === "granted") {
    new Notification("Niro — New Notification");
  }
};

export function NotificationDropdown() {
  const echo = useEcho();
  const [open, setOpen] = useState(false);
  const [bootstrap, setBootstrap] = useAtom(bootstrapAtom);
  const [notifications, setNotifications] = useAtom(notificationsAtom);
  const [isLoading, setIsLoading] = useState(false);
  const [markingId, setMarkingId] = useState(null);
  const [isMarkingAll, setIsMarkingAll] = useState(false);
  const [error, setError] = useState(null);
  const dropdownRef = useRef(null);
  const actionLockRef = useRef(false);

  const items =
    notifications?.length > 0
      ? notifications
      : bootstrap?.unread_notifications ?? [];

  const reload = useCallback(
    async ({ notifyOnFlag = false } = {}) => {
      setIsLoading(true);
      setError(null);
      try {
        const data = await fetchNotifications();
        const list = data?.notifications ?? [];
        setNotifications(list);
        setBootstrap((prev) =>
          prev
            ? {
                ...prev,
                unread_notifications: list,
                unread_count: list.length,
              }
            : prev
        );
        if (notifyOnFlag && data?.notify) {
          notifyIncoming();
        }
      } catch (err) {
        setError(extractApiErrors(err).message);
      } finally {
        setIsLoading(false);
      }
    },
    [setBootstrap, setNotifications]
  );

  // Only fetch standalone notifications if bootstrap isn't present
  useEffect(() => {
    if (bootstrap === null && notifications.length === 0) {
      reload();
    }
  }, [bootstrap, notifications.length, reload]);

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

  const activeUserId =
    bootstrap?.user?.id || window.localStorage.getItem("user_id") || null;

  useEffect(() => {
    if (!activeUserId || !echo) return undefined;

    const channelName = `notifications.${activeUserId}`;
    const channel = echo
      .private(channelName)
      .listen("NewNotifications", () => {
        reload({ notifyOnFlag: true });
      });
    return () => {
      channel.stopListening("NewNotifications");
      echo.leave(channelName);
    };
  }, [activeUserId, echo, reload]);

  const handleMarkSeen = async (id) => {
    if (!id || actionLockRef.current) return;
    actionLockRef.current = true;
    setMarkingId(id);
    try {
      await markNotificationSeen(id);
      setNotifications((prev) => prev.filter((item) => item.id !== id));
      setBootstrap((prev) => {
        if (!prev) return prev;
        const nextList = (prev.unread_notifications ?? []).filter(
          (item) => item.id !== id
        );
        return {
          ...prev,
          unread_notifications: nextList,
          unread_count: Math.max(0, nextList.length),
        };
      });
    } catch (err) {
      toast.error(extractApiErrors(err).message);
    } finally {
      actionLockRef.current = false;
      setMarkingId(null);
    }
  };

  const handleMarkAllSeen = async () => {
    if (actionLockRef.current || items.length === 0) return;
    actionLockRef.current = true;
    setIsMarkingAll(true);
    try {
      await markAllNotificationsSeen();
      setNotifications([]);
      setBootstrap((prev) =>
        prev
          ? { ...prev, unread_notifications: [], unread_count: 0 }
          : prev
      );
      toast.success("All notifications marked as seen.");
    } catch (err) {
      toast.error(extractApiErrors(err).message);
    } finally {
      actionLockRef.current = false;
      setIsMarkingAll(false);
    }
  };

  const unreadCount = items.length;

  return (
    <div ref={dropdownRef} className="relative inline-flex">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="true"
        aria-label="Notifications"
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-foreground transition-colors hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <i className="fa-solid fa-bell text-sm text-foreground" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -end-1 inline-flex min-w-[18px] items-center justify-center rounded-full bg-danger px-1 py-0.5 text-[10px] font-bold leading-none text-white shadow-sm">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute end-0 top-full z-50 mt-2 w-80 overflow-hidden rounded-xl border border-border bg-surface text-foreground shadow-xl sm:w-96">
          <div className="flex items-center justify-between border-b border-border bg-surface px-4 py-3">
            <div className="flex items-center gap-2">
              <NiroLogo size="sm" showText={false} />
              <span className="text-sm font-bold text-foreground">
                Notifications
              </span>
              {unreadCount > 0 && (
                <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-semibold text-primary">
                  {unreadCount}
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  type="button"
                  disabled={isMarkingAll || Boolean(markingId)}
                  onClick={handleMarkAllSeen}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-primary transition-colors hover:bg-primary/10 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isMarkingAll ? (
                    <InlineSpinner className="h-3 w-3" />
                  ) : (
                    <i className="fa-solid fa-check-double text-[11px]" />
                  )}
                  <span>Mark all</span>
                </button>
              )}
              <Link
                to="/inbox"
                onClick={() => setOpen(false)}
                className="inline-flex items-center gap-1 rounded-lg bg-primary px-2.5 py-1 text-xs font-semibold text-on-primary transition-colors hover:bg-primary-hover"
              >
                <span>See all</span>
                <i className="fa-solid fa-chevron-right text-[10px] rtl:rotate-180" />
              </Link>
            </div>
          </div>

          <div className="max-h-80 overflow-y-auto p-3">
            {isLoading && items.length === 0 ? (
              <div className="flex items-center justify-center gap-2 py-8 text-xs text-muted">
                <InlineSpinner className="h-4 w-4 text-primary" />
                <span>Loading notifications...</span>
              </div>
            ) : error ? (
              <div className="rounded-lg border border-danger/25 bg-danger/10 p-3 text-center text-xs text-danger">
                <p>{error}</p>
                <button
                  type="button"
                  onClick={() => reload()}
                  className="mt-2 font-semibold underline"
                >
                  Retry
                </button>
              </div>
            ) : items.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center text-muted">
                <i className="fa-regular fa-bell-slash mb-2 text-xl" />
                <p className="text-xs font-medium">You&apos;re all caught up</p>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {items.map((notification, idx) => {
                  const isItemBusy = markingId === notification.id || isMarkingAll;
                  return (
                    <div
                      key={notification.id ?? idx}
                      className={`flex items-start justify-between gap-2 rounded-lg border p-3 transition-colors ${
                        BG_MAP[notification.type] ?? "border-border bg-surface-elevated/60"
                      }`}
                    >
                      <Link
                        to="/inbox"
                        onClick={() => setOpen(false)}
                        className="flex min-w-0 flex-1 flex-col gap-1 text-start"
                      >
                        <p className="flex items-center gap-2 text-xs font-semibold text-foreground">
                          {ICON_MAP[notification.type] && (
                            <i className={ICON_MAP[notification.type]} />
                          )}
                          <span className="truncate">{notification.title}</span>
                        </p>
                        {notification.content ? (
                          <p className="line-clamp-2 text-xs text-muted">
                            {notification.content}
                          </p>
                        ) : null}
                      </Link>
                      {notification.id ? (
                        <button
                          type="button"
                          disabled={isItemBusy}
                          onClick={() => handleMarkSeen(notification.id)}
                          title="Mark as read"
                          aria-label="Mark notification as read"
                          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-border bg-surface text-muted transition-colors hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          {markingId === notification.id ? (
                            <InlineSpinner className="h-3 w-3" />
                          ) : (
                            <i className="fa-solid fa-check text-[11px]" />
                          )}
                        </button>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default NotificationDropdown;
