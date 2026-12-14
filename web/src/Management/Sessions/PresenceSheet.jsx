import { useMemo, useRef, useState } from "react";
import moment from "moment";
import { ReactToPrint } from "@/Components/ReactToPrint";
import { InlineSpinner } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { IconButton, SearchInput } from "@/Components/UI/Primitives";
import { confirmAction, notifySuccess } from "@/utils/feedback.js";
import { usePresenceActions } from "@/hooks/useSessions.js";

function PresencePrintHeader({ presence }) {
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
        {moment(presence.starts_at).format("dddd HH:mm")} -{" "}
        {moment(presence.ends_at).format("HH:mm")}
      </span>
    </div>
  );
}

export function PresenceSheet({ getPresences, presence, setIds, ids }) {
  const [searchTerm, setSearchTerm] = useState("");
  const [pendingStudentId, setPendingStudentId] = useState(null);
  const [isCanceling, setIsCanceling] = useState(false);
  const ComponentRef = useRef();

  const { markPresence, removePresence, cancelSession } = usePresenceActions();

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
      title: "Cancel this session?",
      text: "This will cancel the session and remove its presence sheet.",
      confirmText: "Yes, cancel session",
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
      header: "Student",
      cellClassName: "font-semibold",
      render: (student) => student.user?.firstname,
    },
    {
      key: "presence",
      header: "Presence",
      type: "actions",
      align: "end",
      render: (student) => (
        <>
          {pendingStudentId === student.id && (
            <InlineSpinner className="h-3.5 w-3.5 text-primary" />
          )}
          <input
            type="checkbox"
            checked={student.pivot?.status === "present"}
            disabled={isCanceling || pendingStudentId !== null}
            aria-label={`Mark ${student.user?.firstname || "student"} present`}
            className="h-4 w-4 cursor-pointer rounded border-md-outline-variant bg-md-surface-lowest text-primary accent-primary focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-50"
            onChange={(e) =>
              handleTogglePresence(presence.id, student.id, e.target.checked)
            }
          />
        </>
      ),
    },
  ];

  return (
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
              loading={isCanceling}
              disabled={isCanceling || pendingStudentId !== null}
              onClick={() => cancel_session(presence)}
              aria-label="Cancel session"
              title="Cancel session"
            >
              <i className="fa-solid fa-xmark" aria-hidden="true" />
            </IconButton>
            <IconButton
              tone="success"
              size="md"
              disabled={isCanceling}
              onClick={(e) => {
                e.preventDefault();
                cancel_presence(presence.id);
              }}
              aria-label="Dismiss presence sheet"
              title="Dismiss presence sheet"
            >
              <i className="fa-solid fa-check" aria-hidden="true" />
            </IconButton>
          </div>
        </div>
        <div className="flex w-full items-center justify-between gap-2 text-xs font-semibold text-foreground">
          <span className="font-mono-num">
            {moment(presence.starts_at).format("dddd HH:mm")}
            {" - "}
            {moment(presence.ends_at).format("HH:mm")}
          </span>
          <span className="font-mono-num rounded-full border border-md-outline-variant bg-md-surface-container px-2.5 py-0.5 text-foreground">
            {presence.present_count} / {presence.students?.length ?? 0}
          </span>
        </div>
      </div>

      <div className="flex w-full items-center gap-2">
        <SearchInput
          value={searchTerm}
          placeholder="Search student..."
          onChange={setSearchTerm}
          className="flex-1"
        />
        <ReactToPrint
          trigger={() => (
            <IconButton
              tone="neutral"
              size="lg"
              aria-label="Print presence sheet"
              title="Print presence sheet"
            >
              <i className="fa-solid fa-print" aria-hidden="true" />
            </IconButton>
          )}
          onAfterPrint={() => notifySuccess("Printing completed successfully")}
          content={() => ComponentRef}
        />
      </div>

      <div className="hidden print:block">
        <div ref={ComponentRef} className="print-surface p-4">
          <PresencePrintHeader presence={presence} />
          <table className="w-full border-collapse border border-slate-300 text-sm">
            <thead>
              <tr className="border-b border-slate-300 bg-slate-100">
                <th className="px-3 py-2 text-start font-semibold text-slate-900">
                  Student
                </th>
                <th className="px-3 py-2 text-end font-semibold text-slate-900">
                  Presence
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
        emptyMessage="No students found."
        tableWrapperClassName="max-h-48 overflow-y-auto"
        className="rounded-[20px] shadow-none"
      />
    </div>
  );
}
