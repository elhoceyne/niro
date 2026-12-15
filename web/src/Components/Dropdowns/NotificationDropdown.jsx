import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAtom } from "jotai";
import { useTranslation } from "react-i18next";
import { Bell, Check, CheckCheck, ChevronRight } from "lucide-react";
import { niroToast } from "@/Components/Feedback/feedbackStore.js";
import notificationSound from "@/assets/audio/notification-1.wav";
import useEcho from "@/config/echo";
import i18n from "@/config/i18n.js";
import { bootstrapAtom } from "@/config/atoms.js";
import { extractApiErrors } from "@/config/axios.js";
import { notificationsAtom } from "@/hooks/useNotifications.js";
import {
  fetchNotifications,
  markAllNotificationsSeen,
  markNotificationSeen,
} from "@/services/notifications.js";
import { ActionButton, InlineSpinner } from "@/Components/Resilience";
import { Dialog } from "@/Components/UI/Dialog";
import { IconButton } from "@/Components/UI/Primitives";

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

  niroToast.notify({
    title: i18n.t("notifDesktopTitle", { defaultValue: "Niro — Live Alert" }),
    description: i18n.t("notifNewToast", { defaultValue: "You have new notifications" }),
    tone: "info",
    duration: 5000,
  });

  if (typeof Notification !== "undefined" && Notification.permission === "granted") {
    new Notification(i18n.t("notifDesktopTitle", { defaultValue: "Niro — New Notification" }));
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
      niroToast.error(extractApiErrors(err).message);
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
      niroToast.success(t("notifAllMarkedRead", { defaultValue: "All notifications marked as seen." }));
    } catch (err) {
      niroToast.error(extractApiErrors(err).message);
    } finally {
      actionLockRef.current = false;
      setIsMarkingAll(false);
    }
  };

  const unreadCount = items.length;

  return (
    <>
      <ActionButton
        type="button"
        variant="secondary"
        size="sm"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={t("liveAlerts")}
        className="px-3"
      >
        <Bell className="h-3.5 w-3.5 shrink-0 text-muted" aria-hidden="true" />
        <span
          className={`font-mono-num text-xs font-semibold ${
            unreadCount > 0 ? "text-primary" : "text-foreground"
          }`}
        >
          {unreadCount > 99 ? "99+" : unreadCount}
        </span>
      </ActionButton>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        variant="drawer"
        size="md"
        title={t("liveAlerts")}
        subtitle={t("liveAlertsSub")}
        closeLabel={t("close")}
        className="no-print"
        bodyClassName="flex flex-col overflow-hidden! p-0!"
        headerExtra={
          unreadCount > 0 ? (
            <span className="font-mono-num rounded-full bg-md-primary-container px-2.5 py-0.5 text-xs font-semibold text-md-on-primary-container">
              {unreadCount}
            </span>
          ) : null
        }
      >
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-md-outline-variant bg-md-surface-low px-4 py-2.5">
          <ActionButton
            type="button"
            variant="secondary"
            size="sm"
            loading={isMarkingAll}
            disabled={Boolean(markingId) || unreadCount === 0}
            onClick={handleMarkAllSeen}
          >
            {!isMarkingAll ? (
              <CheckCheck className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
            ) : null}
            <span>{t("markAllRead")}</span>
          </ActionButton>

          <Link
            to="/inbox"
            onClick={() => setOpen(false)}
            className="inline-flex h-8 items-center justify-center gap-1.5 rounded-full border border-primary bg-primary px-3.5 text-xs font-medium leading-none text-on-primary transition-[border-radius,background-color,border-color] hover:border-primary-hover hover:bg-primary-hover active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <span>{t("openInbox")}</span>
            <ChevronRight className="h-3.5 w-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
          </Link>
        </div>

        <div className="flex-1 divide-y divide-md-outline-variant overflow-y-auto">
          {isLoading && items.length === 0 ? (
            <div className="flex items-center justify-center gap-2 py-12 text-xs text-muted">
              <InlineSpinner className="h-4 w-4 text-primary" />
              <span>{t("loadingNotifications")}</span>
            </div>
          ) : error ? (
            <div
              role="alert"
              className="m-4 rounded-[20px] border border-danger/25 bg-danger/10 p-4 text-center text-xs text-danger"
            >
              <p>{error}</p>
              <ActionButton
                variant="secondary"
                size="xs"
                onClick={() => reload()}
                className="mt-2"
              >
                {t("retry")}
              </ActionButton>
            </div>
          ) : items.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-6 py-16 text-center text-muted">
              <Bell className="mb-2 h-6 w-6 opacity-40" aria-hidden="true" />
              <p className="text-xs font-medium text-foreground">{t("allCaughtUp")}</p>
              <p className="mt-1 text-xs text-muted">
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
                  className={`flex items-start justify-between gap-3 p-4 text-xs transition-colors hover:bg-md-surface-low ${typeStyle}`}
                >
                  <Link
                    to="/inbox"
                    onClick={() => setOpen(false)}
                    className="min-w-0 flex-1 space-y-1 rounded-sm text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    <div className="font-semibold text-foreground">
                      {notification.title}
                    </div>
                    {notification.content ? (
                      <p className="line-clamp-2 text-muted">{notification.content}</p>
                    ) : null}
                  </Link>
                  {notification.id ? (
                    <IconButton
                      tone="neutral"
                      size="sm"
                      loading={markingId === notification.id}
                      disabled={isItemBusy}
                      onClick={() => handleMarkSeen(notification.id)}
                      tooltip={t("notifMarkAsRead", { defaultValue: "Mark as read" })}
                      aria-label={t("notifMarkAsReadAria", { defaultValue: "Mark notification as read" })}
                    >
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    </IconButton>
                  ) : null}
                </div>
              );
            })
          )}
        </div>
      </Dialog>
    </>
  );
}

export default NotificationDropdown;
