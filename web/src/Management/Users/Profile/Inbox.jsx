import { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Bell, Check, Trash2 } from "lucide-react";
import {
  ActionButton,
  FormErrorBanner,
  SafeBoundary,
} from "@/Components/Resilience";
import { EmptyState, IconButton, SectionHeader, StatusBadge } from "@/Components/UI/Primitives";
import { useNotifications } from "@/hooks/useProfile.js";

const TYPE_TONE = {
  warning: "warning",
  danger: "danger",
  success: "success",
  info: "info",
};

function InboxListSkeleton({ embedded = false, label }) {
  return (
    <div
      className={`divide-y divide-md-outline-variant ${
        embedded ? "" : "overflow-hidden rounded-[24px] border border-md-outline-variant bg-md-surface-lowest"
      }`}
      aria-busy="true"
      aria-label={label}
    >
      {Array.from({ length: 4 }).map((_, idx) => (
        <div
          key={idx}
          className="flex animate-pulse flex-wrap items-center justify-between gap-4 p-4"
        >
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex items-center gap-2">
              <div className="h-3.5 w-3.5 rounded-full bg-skeleton" />
              <div className="h-3.5 w-44 rounded-full bg-skeleton" />
              <div className="h-4 w-14 rounded-full bg-skeleton" />
            </div>
            <div className="h-3 w-3/4 rounded-full bg-skeleton" />
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <div className="h-8 w-24 rounded-full bg-skeleton" />
            <div className="h-8 w-8 rounded-full bg-skeleton" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function Inbox({ embedded = false } = {}) {
  const { t } = useTranslation();
  const [pendingAction, setPendingAction] = useState(null);
  const {
    notifications,
    isLoading,
    error,
    isPending,
    deletingId,
    reload,
    markAllSeen,
    clearAll,
    markSeen,
    deleteNotification,
  } = useNotifications();

  const busy = isPending || deletingId !== null || pendingAction !== null;
  const hasUnreadNotifications = notifications.some((n) => !n?.displayed);
  const hasReadNotifications = notifications.some((n) => Boolean(n?.displayed));

  const runAction = async (key, fn) => {
    setPendingAction(key);
    try {
      await fn();
    } finally {
      setPendingAction(null);
    }
  };

  const actions = (
    <>
      <ActionButton
        type="button"
        variant="secondary"
        size="sm"
        data-label="inbox-mark-all-seen-btn"
        loading={pendingAction === "markAll"}
        disabled={busy || !hasUnreadNotifications}
        onClick={() => runAction("markAll", markAllSeen)}
      >
        {t("markAllSeen")}
      </ActionButton>
      <ActionButton
        type="button"
        variant="danger"
        size="sm"
        data-label="inbox-clear-all-btn"
        loading={pendingAction === "clearAll"}
        disabled={busy || !hasReadNotifications}
        onClick={() => runAction("clearAll", clearAll)}
      >
        {t("clearAll")}
      </ActionButton>
    </>
  );

  const typeLabels = {
    warning: t("alertWarning"),
    danger: t("alertDanger"),
    success: t("alertSuccess"),
    info: t("alertInfo"),
  };

  return (
    <SafeBoundary>
      <div className={embedded ? "space-y-4" : "space-y-6"}>
        {embedded ? (
          notifications.length > 0 ? (
            <div className="flex flex-wrap items-center justify-end gap-2">{actions}</div>
          ) : null
        ) : (
          <SectionHeader
            title={t("liveAlerts")}
            subtitle={t("liveAlertsSub")}
            action={actions}
          />
        )}

        {error ? (
          <div className="flex flex-col gap-3 rounded-[20px] border border-danger/30 bg-danger/10 p-3.5 sm:flex-row sm:items-center sm:justify-between">
            <FormErrorBanner message={error} className="flex-1 border-0 bg-transparent p-0" />
            <ActionButton
              type="button"
              variant="secondary"
              size="sm"
              data-label="inbox-retry-btn"
              onClick={reload}
              className="shrink-0"
            >
              {t("commonRetry")}
            </ActionButton>
          </div>
        ) : null}

        {isLoading ? (
          <InboxListSkeleton embedded={embedded} label={t("loadingNotifications")} />
        ) : notifications.length === 0 ? (
          <EmptyState
            title={t("allCaughtUp")}
            description={t("noNotificationsHint")}
          />
        ) : (
          <div
            className={`divide-y divide-md-outline-variant ${
              embedded ? "" : "overflow-hidden rounded-[24px] border border-md-outline-variant bg-md-surface-lowest"
            }`}
          >
            {notifications.map((notification, idx) => {
              const isUnread = !notification.displayed;
              const internalUrl =
                typeof notification.url === "string" && notification.url.startsWith("/")
                  ? notification.url
                  : null;
              const rowBody = (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    <Bell
                      className={`h-3.5 w-3.5 shrink-0 ${
                        isUnread ? "text-primary" : "text-muted"
                      }`}
                      aria-hidden="true"
                    />
                    <span className="text-xs font-semibold text-foreground">
                      {notification.title}
                    </span>
                    {isUnread ? (
                      <StatusBadge tone="primary">{t("unread")}</StatusBadge>
                    ) : null}
                    {notification.type ? (
                      <StatusBadge tone={TYPE_TONE[notification.type] || "neutral"}>
                        {typeLabels[notification.type] || notification.type}
                      </StatusBadge>
                    ) : null}
                  </div>
                  {notification.content ? (
                    <p className="text-xs text-muted">{notification.content}</p>
                  ) : null}
                </>
              );

              return (
                <div
                  key={notification.id ?? idx}
                  className={`flex flex-wrap items-center justify-between gap-4 p-4 transition-colors hover:bg-md-surface-low ${
                    isUnread ? "bg-md-primary-container/25" : ""
                  }`}
                >
                  {internalUrl ? (
                    <Link
                      to={internalUrl}
                      onClick={() => {
                        if (isUnread) markSeen(notification.id);
                      }}
                      className="min-w-0 flex-1 space-y-1 text-start"
                    >
                      {rowBody}
                    </Link>
                  ) : (
                    <div className="min-w-0 flex-1 space-y-1 text-start">{rowBody}</div>
                  )}

                  <div className="flex shrink-0 items-center gap-2">
                    {isUnread ? (
                      <ActionButton
                        type="button"
                        variant="secondary"
                        size="sm"
                        data-label={`mark-seen-${notification.id}`}
                        loading={pendingAction === `seen-${notification.id}`}
                        disabled={busy}
                        onClick={() => runAction(`seen-${notification.id}`, () => markSeen(notification.id))}
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{t("markSeen")}</span>
                      </ActionButton>
                    ) : null}
                    <IconButton
                      tone="danger"
                      size="md"
                      data-label={`delete-notification-${notification.id}`}
                      loading={deletingId === notification.id}
                      disabled={busy}
                      aria-label={t("deleteNotification")}
                      onClick={() => deleteNotification(notification.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </IconButton>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </SafeBoundary>
  );
}
