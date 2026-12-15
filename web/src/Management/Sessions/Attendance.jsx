import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useAtom } from "jotai";
import { groupsPresenceSheetsAtom } from "@/config/atoms.js";
import { PresenceSheet } from "./PresenceSheet";
import { PresenceForm } from "./PresenceForm";
import { Dialog } from "@/Components/UI/Dialog";
import {
  ActionButton,
  CardGridSkeleton,
  FormErrorBanner,
  SafeBoundary,
} from "@/Components/Resilience";
import { EmptyState } from "@/Components/UI/Primitives";
import { usePresenceSheets } from "@/hooks/useSessions.js";
import { translateApiMessage } from "@/utils/i18nDynamic.js";

export function Attendance() {
  const { t } = useTranslation();
  const [ids, setIds] = useAtom(groupsPresenceSheetsAtom);
  const [form, setForm] = useState(false);

  const { presences, isLoading, error, reload: getPresences } = usePresenceSheets(ids, "");

  return (
    <SafeBoundary title={t("attendanceLoadError")} onReset={getPresences}>
      <Dialog
        open={form}
        onClose={() => setForm(false)}
        dataLabel="presence-sessions-dialog"
        title={t("presenceSessionsTitle")}
        subtitle={t("presenceSessionsSub")}
        closeLabel={t("close")}
        size="xl"
        fixedHeight
      >
        <PresenceForm presences={presences} setIds={setIds} ids={ids} />
      </Dialog>

      <div className="flex w-full flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h4 className="font-display text-lg font-semibold text-foreground">
            {t("presenceSheetsTitle")}
          </h4>
          <ActionButton
            type="button"
            variant="primary"
            size="sm"
            dataLabel="presence-new-btn"
            aria-label={t("presenceSheetCreateAria")}
            onClick={() => setForm(true)}
          >
            <i className="fa-solid fa-plus text-xs" aria-hidden="true" />
            <span>{t("presenceSheetNew")}</span>
          </ActionButton>
        </div>

        {error && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-danger/25 bg-danger/10 px-4 py-3">
            <FormErrorBanner
              message={translateApiMessage(error)}
              className="flex-1 border-0 bg-transparent p-0"
            />
            <ActionButton variant="secondary" size="sm" onClick={getPresences}>
              {t("commonRetry")}
            </ActionButton>
          </div>
        )}

        <div className="flex w-full flex-col">
          {isLoading && presences.length === 0 ? (
            <CardGridSkeleton count={3} columns={3} />
          ) : presences.length === 0 ? (
            <EmptyState
              title={t("presenceSheetsEmptyTitle")}
              description={t("presenceSheetsEmptyDesc")}
              actionLabel={t("presenceSheetNew")}
              onAction={() => setForm(true)}
            />
          ) : (
            <div className="grid w-full grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-5">
              {presences.map((presence) => (
                <PresenceSheet
                  key={presence.id}
                  getPresences={getPresences}
                  presence={presence}
                  setIds={setIds}
                  ids={ids}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </SafeBoundary>
  );
}
