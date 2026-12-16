import { useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import moment from "moment";
import { ReactToPrint } from "@/Components/ReactToPrint";
import { InlineSpinner } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { IconButton, SearchInput, StatusBadge } from "@/Components/UI/Primitives";
import { confirmAction, notifySuccess } from "@/utils/feedback.js";
import { usePresenceActions } from "@/hooks/useSessions.js";

const CATEGORY_META = {
  paid: { key: "sessionCatPaid", tone: "neutral" },
  recovery_teacher_absence: { key: "sessionCatRecovery", tone: "warning" },
  free_extra: { key: "sessionCatFreeExtra", tone: "info" },
  early_reschedule: { key: "sessionCatEarly", tone: "primary" },
};

const GROUP_TYPE_KEYS = {
  normal: "groupTypeNormal",
  special: "groupTypeSpecial",
  individual: "groupTypeIndividual",
  revision: "groupTypeRevision",
};

function formatPresenceSlot(startsAt, endsAt, language) {
  const locale = language?.startsWith("ar")
    ? "ar-DZ"
    : language?.startsWith("fr")
      ? "fr-FR"
      : "en-US";
  const start = moment.utc(startsAt);
  const end = moment.utc(endsAt);
  const startLabel = start.isValid()
    ? new Intl.DateTimeFormat(locale, {
        timeZone: "UTC",
        weekday: "long",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(start.toDate())
    : "—";
  const endLabel = end.isValid()
    ? new Intl.DateTimeFormat(locale, {
        timeZone: "UTC",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(end.toDate())
    : "—";
  return `${startLabel} - ${endLabel}`;
}

function PresencePrintHeader({ presence, language, typeLabel }) {
  return (
    <div className="mb-3 flex items-baseline justify-between border-b border-slate-300 pb-2">
      <div>
        <h4 className="text-base font-bold text-slate-900">
          {presence.group?.module} {typeLabel}
        </h4>
        <p className="text-xs text-slate-600">
          {presence.group?.teacher?.user?.firstname}
        </p>
      </div>
      <span className="text-xs font-medium text-slate-700">
        {formatPresenceSlot(presence.starts_at, presence.ends_at, language)}
      </span>
    </div>
  );
}

export function PresenceSheet({ getPresences, presence, setIds, ids }) {
  const { t, i18n } = useTranslation();
  const [searchTerm, setSearchTerm] = useState("");
  const [pendingStudentId, setPendingStudentId] = useState(null);
  const [isCanceling, setIsCanceling] = useState(false);
  const ComponentRef = useRef();

  const { markPresence, removePresence, cancelSession } = usePresenceActions();

  const typeKey = presence.group?.type
    ? GROUP_TYPE_KEYS[String(presence.group.type).trim().toLowerCase()]
    : null;
  const typeLabel = typeKey ? t(typeKey) : presence.group?.type || "";

  const students = useMemo(() => {
    const list = presence?.students ?? [];
    if (!searchTerm.trim()) return list;
    const term = searchTerm.toLowerCase();
    return list.filter((item) =>
      (item.user?.firstname ?? "").toLowerCase().includes(term),
    );
  }, [presence?.students, searchTerm]);

  const cancel_presence = (id) => setIds(ids.filter((item) => item !== id));

  const cancel_session = async (pres) => {
    if (isCanceling || pendingStudentId !== null) return;
    const confirmed = await confirmAction({
      title: t("sessionCancelConfirmTitle"),
      text: t("sessionCancelConfirmText"),
      confirmText: t("sessionCancelConfirmBtn"),
      cancelText: t("cancel"),
    });
    if (!confirmed) return;

    setIsCanceling(true);
    try {
      const res = await cancelSession(pres.id);
      if (res?.success) {
        cancel_presence(pres.id);
      }
    } finally {
      setIsCanceling(false);
    }
  };

  const handleTogglePresence = async (presenceId, studentId, checked) => {
    if (isCanceling || pendingStudentId !== null) return;
    setPendingStudentId(studentId);
    try {
      const res = checked
        ? await markPresence(presenceId, studentId)
        : await removePresence(presenceId, studentId);
      if (res?.success) {
        await getPresences?.();
      }
    } finally {
      setPendingStudentId(null);
    }
  };

  const columns = [
    {
      key: "student",
      header: t("roleStudent"),
      cellClassName: "font-semibold",
      render: (student) => (
        <div className="flex flex-wrap items-center gap-1.5">
          <span>{student.user?.firstname}</span>
          {student.pivot?.attendance_mode === "makeup_absence" ? (
            <StatusBadge tone="info" data-label={`presence-makeup-badge-${student.id}`}>
              {t("presenceModeMakeup", { defaultValue: "Makeup" })}
            </StatusBadge>
          ) : null}
        </div>
      ),
    },
    {
      key: "presence",
      header: t("presenceColumn"),
      type: "actions",
      align: "end",
      render: (student) => (
        <>
          {pendingStudentId === student.id && (
            <InlineSpinner className="h-3.5 w-3.5 text-primary" />
          )}
          <input
            type="checkbox"
            data-label={`presence-checkbox-${student.id}`}
            checked={student.pivot?.status === "present"}
            disabled={isCanceling || pendingStudentId !== null}
            aria-label={t("presenceMarkStudentAria", {
              name: student.user?.firstname || t("roleStudent"),
            })}
            className="h-4 w-4 cursor-pointer rounded border-md-outline-variant bg-md-surface-lowest text-primary accent-primary focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-50"
            onChange={(e) =>
              handleTogglePresence(presence.id, student.id, e.target.checked)
            }
          />
        </>
      ),
    },
  ];

  const categoryMeta =
    CATEGORY_META[presence.session_category] || CATEGORY_META.paid;

  return (
    <div
      data-label={`presence-sheet-${presence.id}`}
      className="flex w-full flex-col gap-3 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-4"
    >
      <div className="flex w-full flex-col justify-between gap-3">
        <div className="flex w-full items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <h6 className="truncate text-start text-sm font-semibold text-foreground">
                {presence.group?.module} {typeLabel}
              </h6>
              <StatusBadge
                tone={categoryMeta.tone}
                data-label={`presence-category-badge-${presence.id}`}
              >
                {t(categoryMeta.key)}
              </StatusBadge>
            </div>
            <p className="truncate text-start text-xs font-medium text-muted">
              {presence.group?.teacher?.user?.firstname}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <IconButton
              tone="danger"
              size="md"
              dataLabel={`presence-cancel-${presence.id}`}
              loading={isCanceling}
              disabled={isCanceling || pendingStudentId !== null}
              onClick={() => cancel_session(presence)}
              aria-label={t("sessionCancel")}
            >
              <i className="fa-solid fa-xmark" aria-hidden="true" />
            </IconButton>
            <IconButton
              tone="success"
              size="md"
              dataLabel={`presence-dismiss-${presence.id}`}
              disabled={isCanceling}
              onClick={(e) => {
                e.preventDefault();
                cancel_presence(presence.id);
              }}
              aria-label={t("presenceSheetDismiss")}
            >
              <i className="fa-solid fa-check" aria-hidden="true" />
            </IconButton>
          </div>
        </div>
        <div className="flex w-full items-center justify-between gap-2 text-xs font-semibold text-foreground">
          <span className="font-mono-num">
            {formatPresenceSlot(presence.starts_at, presence.ends_at, i18n.language)}
          </span>
          <span className="font-mono-num rounded-full border border-md-outline-variant bg-md-surface-container px-2.5 py-0.5 text-foreground">
            {presence.present_count} / {presence.students?.length ?? 0}
          </span>
        </div>
      </div>

      <div className="flex w-full items-center gap-2">
        <SearchInput
          value={searchTerm}
          dataLabel={`presence-search-${presence.id}`}
          placeholder={t("searchStudentPlaceholder")}
          onChange={setSearchTerm}
          className="flex-1"
        />
        <ReactToPrint
          trigger={() => (
            <IconButton
              tone="neutral"
              size="lg"
              dataLabel={`presence-print-${presence.id}`}
              aria-label={t("presenceSheetPrint")}
            >
              <i className="fa-solid fa-print" aria-hidden="true" />
            </IconButton>
          )}
          onAfterPrint={() => notifySuccess(t("printingSuccess"))}
          content={() => ComponentRef}
        />
      </div>

      <div className="hidden print:block">
        <div ref={ComponentRef} className="print-surface p-4">
          <PresencePrintHeader
            presence={presence}
            language={i18n.language}
            typeLabel={typeLabel}
          />
          <table className="w-full border-collapse border border-slate-300 text-sm">
            <thead>
              <tr className="border-b border-slate-300 bg-slate-100">
                <th className="px-3 py-2 text-start font-semibold text-slate-900">
                  {t("roleStudent")}
                </th>
                <th className="px-3 py-2 text-end font-semibold text-slate-900">
                  {t("presenceColumn")}
                </th>
              </tr>
            </thead>
            <tbody>
              {students.map((student, idx) => (
                <tr key={student.id ?? idx} className="border-b border-slate-200">
                  <td className="px-3 py-2 text-start font-medium text-slate-900">
                    {student.user?.firstname}
                  </td>
                  <td className="px-3 py-2 text-end">
                    <input
                      type="checkbox"
                      checked={student.pivot?.status === "present"}
                      readOnly
                      className="h-4 w-4 rounded border-slate-400"
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <DataTable
        compact
        stickyHeader
        columns={columns}
        data={students}
        rowKey={(student, idx) => student.id ?? idx}
        emptyMessage={t("noStudentsFound")}
        tableWrapperClassName="max-h-48 overflow-y-auto"
        className="rounded-[20px] shadow-none"
      />
    </div>
  );
}
