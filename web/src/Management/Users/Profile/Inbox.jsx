import { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Bell, Check, Trash2 } from "lucide-react";
import {
  ActionButton,
  FormErrorBanner,
  SafeBoundary,
  TableSkeleton,
} from "@/Components/Resilience";
import { EmptyState, SectionHeader, StatusBadge } from "@/Components/UI/Primitives";
import { useNotifications } from "@/hooks/useProfile.js";

const TYPE_TONE = {
  warning: "warning",
  danger: "danger",
  success: "success",
  info: "info",
};

export function Inbox() {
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

  const runAction = async (key, fn) => {
    setPendingAction(key);
    try {
      await fn();
    } finally {
      setPendingAction(null);
    }
  };

  return (
    <SafeBoundary>
      <div className="space-y-6">
        <SectionHeader
          title={t("liveAlerts")}
          subtitle={t("liveAlertsSub")}
          action={
            <>
              <ActionButton
                type="button"
                variant="secondary"
                loading={pendingAction === "markAll"}
                disabled={busy || notifications.length === 0}
                onClick={() => runAction("markAll", markAllSeen)}
              >
                {t("markAllSeen")}
              </ActionButton>
              <ActionButton
                type="button"
                variant="danger"
                loading={pendingAction === "clearAll"}
                disabled={busy || notifications.length === 0}
                onClick={() => runAction("clearAll", clearAll)}
              >
                {t("clearAll")}
              </ActionButton>
            </>
          }
        />

        {error ? (
          <div className="flex flex-col gap-3 rounded-xl border border-danger/30 bg-danger/5 p-3 sm:flex-row sm:items-center sm:justify-between">
            <FormErrorBanner message={error} className="flex-1 border-0 bg-transparent p-0" />
            <ActionButton type="button" variant="secondary" onClick={reload} className="shrink-0">
              Retry
            </ActionButton>
          </div>
        ) : null}

        {isLoading ? (
          <TableSkeleton rows={4} columns={2} />
        ) : notifications.length === 0 ? (
          <EmptyState
            title={t("allCaughtUp")}
            description={t("noNotificationsHint")}
          />
        ) : (
          <div className="divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface">
            {notifications.map((notification, idx) => (
              <div
                key={notification.id ?? idx}
                className="flex flex-wrap items-center justify-between gap-4 p-4 transition-colors hover:bg-surface-elevated/40"
              >
                <Link
                  to={notification.url || "#"}
                  className="min-w-0 flex-1 space-y-1 text-start"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <Bell className="h-3.5 w-3.5 shrink-0 text-primary" />
                    <span className="text-xs font-semibold text-foreground">
                      {notification.title}
                    </span>
                    {notification.type ? (
                      <StatusBadge tone={TYPE_TONE[notification.type] || "neutral"}>
                        {notification.type}
                      </StatusBadge>
                    ) : null}
                  </div>
                  {notification.content ? (
                    <p className="text-xs text-muted">{notification.content}</p>
                  ) : null}
                </Link>

                <div className="flex shrink-0 items-center gap-2">
                  {!notification.displayed ? (
                    <ActionButton
                      type="button"
                      variant="secondary"
                      loading={pendingAction === `seen-${notification.id}`}
                      disabled={busy}
                      onClick={() => runAction(`seen-${notification.id}`, () => markSeen(notification.id))}
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Mark seen</span>
                    </ActionButton>
                  ) : null}
                  <ActionButton
                    type="button"
                    variant="ghost"
                    loading={deletingId === notification.id}
                    disabled={busy}
                    aria-label="Delete notification"
                    onClick={() => deleteNotification(notification.id)}
                    className="text-danger hover:bg-danger/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </ActionButton>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </SafeBoundary>
  );
}
