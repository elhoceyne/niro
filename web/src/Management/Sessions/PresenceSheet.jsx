import { useMemo, useRef, useState } from "react";
import moment from "moment";
import { ReactToPrint } from "@/Components/ReactToPrint";
import { InlineSpinner } from "@/Components/Resilience";
import { confirmAction, notifySuccess } from "@/utils/feedback.js";
import { usePresenceActions } from "@/hooks/useSessions.js";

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

  return (
    <div className="p-2 flex flex-col gap-2 my-2 w-full bg-canvas shadow-lg rounded-lg overflow-x-auto">
      <div className="flex flex-col justify-between w-full">
        <div className="w-full flex flex-row justify-between">
          <div>
            <h6 className="p-0 m-0 uppercase font-semibold text-left text-foreground">
              {presence.group?.module} {presence.group?.type}
            </h6>
            <p className="uppercase font-semibold text-left text-foreground">
              {presence.group?.teacher?.user?.firstname}
            </p>
          </div>
          <div className="flex items-start gap-2">
            <button
              type="button"
              disabled={isCanceling || pendingStudentId !== null}
              onClick={() => cancel_session(presence)}
              aria-label="Cancel session"
              className="flex items-center justify-center text-danger-hover bg-canvas rounded-lg shadow bg-surface w-8 h-8 ease-linear transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isCanceling ? <InlineSpinner className="h-3.5 w-3.5" /> : <i className="fa-solid fa-close" />}
            </button>
            <button
              type="button"
              disabled={isCanceling}
              className="text-success-hover bg-canvas rounded-lg shadow bg-surface w-8 h-8 ease-linear transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed"
              onClick={(e) => {
                e.preventDefault();
                cancel_presence(presence.id);
              }}
              aria-label="Dismiss presence sheet"
            >
              <i className="fa-solid fa-check" />
            </button>
          </div>
        </div>
        <div className="flex flex-row w-full justify-between font-bold mt-4">
          <span>
            {moment(presence.starts_at).format("dddd HH:mm")}
            {" - "}
            {moment(presence.ends_at).format("HH:mm")}
          </span>
          <span>
            {presence.present_count} / {presence.students?.length ?? 0}
          </span>
        </div>
      </div>

      <div className="flex flex-row gap-2 w-full">
        <input
          type="text"
          value={searchTerm}
          className=" flex-1 p-2 placeholder-accent text-foreground bg-canvas rounded-lg focus:outline-none focus:ring ease-linear transition-all duration-150"
          placeholder="Search"
          onChange={(e) => setSearchTerm(e.target.value)}
        />
        <ReactToPrint
          trigger={() => (
            <button
              type="button"
              className=" p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow bg-surface w-fit ease-linear transition-all duration-150"
            >
              <i className="fa-solid fa-print" />
            </button>
          )}
          onAfterPrint={() => notifySuccess("Printing completed successfully")}
          content={() => ComponentRef}
        />
      </div>

      <div className="hidden">
        <table className="w-full border-collapse border" ref={ComponentRef}>
          <thead className="sticky top-0">
            <tr>
              <th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">
                Student
              </th>
              <th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">
                Presence
              </th>
            </tr>
          </thead>
          <tbody>
            {students.map((student, idx) => (
              <tr key={student.id ?? idx} className="bg-canvas bg-surface">
                <th className="whitespace-nowrap  border-accent text-left align-middle">
                  <span className="font-bold">{student.user?.firstname}</span>
                </th>
                <td className=" border-accent h-full">
                  <input
                    type="checkbox"
                    checked={student.pivot?.status === "present"}
                    disabled={isCanceling || pendingStudentId !== null}
                    className="w-4 h-4 text-foreground-hover bg-surface border-accent rounded-lg focus:ring-primary focus:ring-2"
                    onChange={(e) =>
                      handleTogglePresence(presence.id, student.id, e.target.checked)
                    }
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="max-h-36 overflow-auto">
        <table className="w-full border-collapse border">
          <thead className="sticky top-0">
            <tr>
              <th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">
                Student
              </th>
              <th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">
                Presence
              </th>
            </tr>
          </thead>
          <tbody>
            {students.map((student, idx) => (
              <tr key={student.id ?? idx} className="bg-canvas bg-surface">
                <th className="whitespace-nowrap  border-accent text-left align-middle">
                  <span className="font-bold">{student.user?.firstname}</span>
                </th>
                <td className=" border-accent align-middle h-full">
                  <div className="inline-flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={student.pivot?.status === "present"}
                      disabled={isCanceling || pendingStudentId !== null}
                      className="w-4 h-4 text-foreground-hover bg-surface border-accent rounded-lg focus:ring-primary focus:ring-2 disabled:opacity-50 disabled:cursor-not-allowed"
                      onChange={(e) =>
                        handleTogglePresence(presence.id, student.id, e.target.checked)
                      }
                    />
                    {pendingStudentId === student.id && (
                      <InlineSpinner className="h-3.5 w-3.5 text-primary" />
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
