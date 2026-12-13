import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAtom } from "jotai";
import { useTranslation } from "react-i18next";
import { toast } from "react-toastify";
import { Bell, Check, CheckCheck, ChevronRight, X } from "lucide-react";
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
import { PortalWrapper } from "@/Layouts/PortalWrapper";

const TYPE_STYLES = {
  warning: "border-amber-500/30 bg-amber-500/5",
  danger: "border-red-500/30 bg-red-500/5",
  success: "border-emerald-500/30 bg-emerald-500/5",
  info: "border-sky-500/30 bg-sky-500/5",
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
  const { t } = useTranslation();
  const echo = useEcho();
  const [open, setOpen] = useState(false);
  const [bootstrap, setBootstrap] = useAtom(bootstrapAtom);
  const [notifications, setNotifications] = useAtom(notificationsAtom);
  const [isLoading, setIsLoading] = useState(false);
  const [markingId, setMarkingId] = useState(null);
  const [isMarkingAll, setIsMarkingAll] = useState(false);
  const [error, setError] = useState(null);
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
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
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
    <>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label="Live Alerts"
        className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 text-xs font-medium text-foreground whitespace-nowrap transition-colors hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <Bell className="h-3.5 w-3.5 text-muted" />
        <span className="font-mono-num text-xs font-semibold">
          {unreadCount > 99 ? "99+" : unreadCount}
        </span>
      </button>

      {open ? (
        <PortalWrapper>
          <div
            role="dialog"
            aria-modal="true"
            aria-label={t("liveAlerts")}
            className="no-print fixed inset-0 z-50 flex justify-end"
          >
            <div
              className="flex-1 bg-slate-950/40 backdrop-blur-[1px]"
              onClick={() => setOpen(false)}
              aria-hidden="true"
            />
            <aside className="flex h-full w-full max-w-sm flex-col border-s border-border bg-surface text-foreground shadow-2xl">
              <div className="flex items-center justify-between border-b border-border px-5 py-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-display text-sm font-semibold text-foreground">
                      {t("liveAlerts")}
                    </h2>
                    {unreadCount > 0 ? (
                      <span className="font-mono-num rounded-sm bg-primary/10 px-1.5 py-0.5 text-[11px] font-semibold text-primary">
                        {unreadCount}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-0.5 text-[11px] text-muted">
                    {t("liveAlertsSub")}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label={t("close")}
                  className="inline-flex h-7 w-7 items-center justify-center rounded-md text-muted hover:bg-surface-elevated hover:text-foreground"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-2.5">
                <button
                  type="button"
                  disabled={isMarkingAll || Boolean(markingId) || unreadCount === 0}
                  onClick={handleMarkAllSeen}
                  className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-elevated disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {isMarkingAll ? (
                    <InlineSpinner className="h-3 w-3" />
                  ) : (
                    <CheckCheck className="h-3.5 w-3.5 text-primary" />
                  )}
                  <span>{t("markAllRead")}</span>
                </button>

                <Link
                  to="/inbox"
                  onClick={() => setOpen(false)}
                  className="inline-flex items-center gap-1 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-on-primary transition-colors hover:bg-primary-hover"
                >
                  <span>{t("openInbox")}</span>
                  <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" />
                </Link>
              </div>

              <div className="flex-1 divide-y divide-border overflow-y-auto">
                {isLoading && items.length === 0 ? (
                  <div className="flex items-center justify-center gap-2 py-12 text-xs text-muted">
                    <InlineSpinner className="h-4 w-4 text-primary" />
                    <span>{t("loadingNotifications")}</span>
                  </div>
                ) : error ? (
                  <div className="m-4 rounded-lg border border-danger/25 bg-danger/10 p-4 text-center text-xs text-danger">
                    <p>{error}</p>
                    <button
                      type="button"
                      onClick={() => reload()}
                      className="mt-2 font-semibold underline"
                    >
                      {t("retry")}
                    </button>
                  </div>
                ) : items.length === 0 ? (
                  <div className="flex flex-col items-center justify-center px-6 py-16 text-center text-muted">
                    <Bell className="mb-2 h-6 w-6 opacity-40" />
                    <p className="text-xs font-medium text-foreground">{t("allCaughtUp")}</p>
                    <p className="mt-1 text-[11px] text-muted">
                      {t("noNotificationsHint")}
                    </p>
                  </div>
                ) : (
                  items.map((notification, idx) => {
                    const isItemBusy = markingId === notification.id || isMarkingAll;
                    const typeStyle = TYPE_STYLES[notification.type] || "";
                    return (
                      <div
                        key={notification.id ?? idx}
                        className={`flex items-start justify-between gap-3 p-4 text-xs transition-colors hover:bg-surface-elevated/50 ${typeStyle}`}
                      >
                        <Link
                          to="/inbox"
                          onClick={() => setOpen(false)}
                          className="min-w-0 flex-1 space-y-1 text-start"
                        >
                          <div className="font-semibold text-foreground">
                            {notification.title}
                          </div>
                          {notification.content ? (
                            <p className="line-clamp-2 text-muted">{notification.content}</p>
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
                              <Check className="h-3.5 w-3.5" />
                            )}
                          </button>
                        ) : null}
                      </div>
                    );
                  })
                )}
              </div>
            </aside>
          </div>
        </PortalWrapper>
      ) : null}
    </>
  );
}

export default NotificationDropdown;
