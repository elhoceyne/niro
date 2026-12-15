import { useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import moment from "moment";
import { ReactToPrint } from "@/Components/ReactToPrint";
import {
  markDawaratPresence,
  removeDawaratPresence,
  cancelDawaratSession,
} from "@/services/sessions.js";
import { extractApiErrors } from "@/config/axios.js";
import { confirmAction, notifyError, notifySuccess } from "@/utils/feedback.js";
import { InlineSpinner, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { IconButton, SearchInput } from "@/Components/UI/Primitives";

function formatSessionWindow(startsAt, endsAt, locale) {
  const start = moment(startsAt);
  const end = moment(endsAt);
  const startText = start.isValid()
    ? new Intl.DateTimeFormat(locale, {
        weekday: "long",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(start.toDate())
    : "";
  const endText = end.isValid()
    ? new Intl.DateTimeFormat(locale, {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(end.toDate())
    : "";
  return `${startText} - ${endText}`;
}

function PresencePrintHeader({ presence, dateLocale }) {
  return (
    <div className="mb-3 flex items-baseline justify-between border-b border-slate-300 pb-2">
      <div>
        <h4 className="text-base font-bold text-slate-900">
          {presence.group?.module} {presence.group?.type}
        </h4>
        <p className="text-xs text-slate-600">
          {presence.group?.teacher?.user?.firstname}
        </p>
      </div>
      <span className="text-xs font-medium text-slate-700">
        {formatSessionWindow(presence.starts_at, presence.ends_at, dateLocale)}
      </span>
    </div>
  );
}

export function PresenceSheet({ getPresences, presence, setIds, ids }) {
  const { t, i18n } = useTranslation();
  const dateLocale = i18n.language === "ar" ? "ar-DZ" : i18n.language === "fr" ? "fr-FR" : "en-US";
  const [searchTerm, setSearchTerm] = useState("");
  const [pendingStudentId, setPendingStudentId] = useState(null);
  const [isCanceling, setIsCanceling] = useState(false);
  const pendingStudentRef = useRef(null);
  const cancelingRef = useRef(false);
  const ComponentRef = useRef();

  const students = useMemo(() => {
    const list = presence?.students ?? [];
    const term = searchTerm.trim().toLowerCase();
    if (!term) return list;
    return list.filter((s) => (s.user?.firstname ?? "").toLowerCase().includes(term));
  }, [presence?.students, searchTerm]);

  const handleCancel = (id) => {
    setIds(ids.filter((item) => item !== id));
  };

  const handleMarkPresence = async (presenceId, studentId) => {
    if (pendingStudentRef.current !== null || cancelingRef.current) return;
    pendingStudentRef.current = studentId;
    setPendingStudentId(studentId);
    try {
      const res = await markDawaratPresence(presenceId, studentId);
      if (res?.message) {
        notifyError(res.message);
      } else {
        notifySuccess(t("actionCompletedSuccessfully"));
      }
      await getPresences?.();
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    } finally {
      pendingStudentRef.current = null;
      setPendingStudentId(null);
    }
  };

  const handleRemovePresence = async (presenceId, studentId) => {
    if (pendingStudentRef.current !== null || cancelingRef.current) return;
    pendingStudentRef.current = studentId;
    setPendingStudentId(studentId);
    try {
      await removeDawaratPresence(presenceId, studentId);
      notifySuccess(t("actionCompletedSuccessfully"));
      await getPresences?.();
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    } finally {
      pendingStudentRef.current = null;
      setPendingStudentId(null);
    }
  };

  const handleCancelSession = async (p) => {
    if (cancelingRef.current || pendingStudentRef.current !== null) return;
    const confirmed = await confirmAction({
      title: t("cancelSessionConfirmTitle"),
      text: t("cancelSessionConfirmText"),
      confirmText: t("yesCancelSession"),
      cancelText: t("cancel"),
    });
    if (!confirmed) return;

    cancelingRef.current = true;
    setIsCanceling(true);
    try {
      await cancelDawaratSession(p.id);
      notifySuccess(t("actionCompletedSuccessfully"));
      handleCancel(p.id);
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    } finally {
      cancelingRef.current = false;
      setIsCanceling(false);
    }
  };

  const columns = [
    {
      key: "student",
      header: t("roleStudent"),
      cellClassName: "font-semibold",
      render: (student) => student.user?.firstname,
    },
    {
      key: "presence",
      header: t("presence"),
      type: "actions",
      align: "end",
      render: (student) => {
        const isPresent = student.pivot?.status === "present";
        const isRowPending = pendingStudentId === student.id;
        return (
          <>
            {isRowPending && <InlineSpinner className="h-3.5 w-3.5 text-primary" />}
            <input
              type="checkbox"
              checked={isPresent}
              disabled={pendingStudentId !== null || isCanceling}
              aria-label={t("markStudentPresent", {
                name: student.user?.firstname || t("studentFallback"),
              })}
              className="h-4 w-4 cursor-pointer rounded border-md-outline-variant bg-md-surface-lowest text-primary focus:ring-2 focus:ring-primary disabled:cursor-not-allowed disabled:opacity-50"
              onChange={(e) => {
                if (e.target.checked) handleMarkPresence(presence.id, student.id);
                else handleRemovePresence(presence.id, student.id);
              }}
            />
          </>
        );
      },
    },
  ];

  return (
    <SafeBoundary variant="section" title={t("presenceSheetError")}>
      <div className="flex w-full flex-col gap-3 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-4">
        <div className="flex w-full flex-col justify-between gap-3">
          <div className="flex w-full items-start justify-between gap-2">
            <div className="min-w-0">
              <h6 className="truncate text-start text-sm font-semibold text-foreground">
                {presence.group?.module} {presence.group?.type}
              </h6>
              <p className="truncate text-start text-xs font-medium text-muted">
                {presence.group?.teacher?.user?.firstname}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <IconButton
                tone="danger"
                size="md"
                aria-label={t("cancelSession")}
                title={t("cancelSession")}
                loading={isCanceling}
                disabled={isCanceling || pendingStudentId !== null}
                onClick={() => handleCancelSession(presence)}
              >
                <i className="fa-solid fa-xmark" aria-hidden="true" />
              </IconButton>
              <IconButton
                tone="success"
                size="md"
                aria-label={t("closeSheet")}
                title={t("done")}
                disabled={isCanceling}
                onClick={() => handleCancel(presence.id)}
              >
                <i className="fa-solid fa-check" aria-hidden="true" />
              </IconButton>
            </div>
          </div>
          <div className="flex w-full items-center justify-between gap-2 text-xs font-semibold text-foreground">
            <span className="font-mono-num">
              {formatSessionWindow(presence.starts_at, presence.ends_at, dateLocale)}
            </span>
            <span className="font-mono-num rounded-full border border-md-outline-variant bg-md-surface-container px-2.5 py-0.5 text-foreground">
              {presence.present_count} / {presence.students?.length ?? 0}
            </span>
          </div>
        </div>

        <div className="flex w-full items-center gap-2">
          <SearchInput
            value={searchTerm}
            placeholder={t("searchStudentPlaceholder")}
            ariaLabel={t("searchStudentAria")}
            onChange={setSearchTerm}
            className="flex-1"
          />
          <ReactToPrint
            trigger={() => (
              <IconButton
                tone="neutral"
                size="lg"
                aria-label={t("printPresenceSheet")}
                title={t("printPresenceSheet")}
              >
                <i className="fa-solid fa-print" aria-hidden="true" />
              </IconButton>
            )}
            onAfterPrint={() => {
              notifySuccess(t("printingCompleted"));
            }}
            content={() => ComponentRef}
          />
        </div>

        <div className="hidden print:block">
          <div ref={ComponentRef} className="print-surface p-4">
            <PresencePrintHeader presence={presence} dateLocale={dateLocale} />
            <table className="w-full border-collapse border border-slate-300 text-start text-sm text-slate-900">
              <thead>
                <tr className="border-b border-slate-300 bg-slate-100">
                  <th className="px-3 py-2 text-start font-semibold text-slate-900">
                    {t("roleStudent")}
                  </th>
                  <th className="px-3 py-2 text-end font-semibold text-slate-900">
                    {t("presence")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {students.map((student, idx) => (
                  <tr key={student.id ?? idx}>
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
    </SafeBoundary>
  );
}
