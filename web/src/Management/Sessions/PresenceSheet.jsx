import { useEffect, useRef, useState } from "react";
import moment from "moment";
import { ReactToPrint } from "@/Components/ReactToPrint";
import { toast } from "react-toastify";
import { usePresenceActions } from "@/hooks/useSessions.js";

export function PresenceSheet({ getPresences, presence, setIds, ids }) {
  const [students, setStudents] = useState(presence.students);
  const ComponentRef = useRef();

  const { markPresence, removePresence, cancelSession } = usePresenceActions();

  const cancel_presence = (id) => setIds(ids.filter((item) => item !== id));

  const cancel_session = async (pres) => {
    await cancelSession(pres.id);
    cancel_presence(pres.id);
  };

  const handleMark = async (presenceId, studentId) => {
    await markPresence(presenceId, studentId);
    getPresences();
  };

  const handleRemove = async (presenceId, studentId) => {
    await removePresence(presenceId, studentId);
    getPresences();
  };

  const filter = (input) => {
    setStudents(
      presence.students.filter((item) =>
        item.user.firstname.toLowerCase().includes(input.toLowerCase()),
      ),
    );
  };

  useEffect(() => {
    setStudents(presence.students);
  }, [presence.students]);

  return (
    <div className="p-2 flex flex-col gap-2 my-2 w-full bg-canvas shadow-lg rounded-lg overflow-x-auto">
      <div className="flex flex-col justify-between w-full">
        <div className="w-full flex flex-row justify-between">
          <div>
            <h6 className="p-0 m-0 uppercase font-semibold text-left text-foreground">
              {presence.group.module} {presence.group.type}
            </h6>
            <p className="uppercase font-semibold text-left text-foreground">
              {presence.group.teacher.user.firstname}
            </p>
          </div>
          <div className="flex items-start gap-2">
            <button
              onClick={() => cancel_session(presence)}
              className="text-danger-hover bg-canvas rounded-lg shadow bg-surface w-8 h-8 ease-linear transition-all duration-150"
            >
              <i className="fa-solid fa-close" />
            </button>
            <button
              className="text-success-hover bg-canvas rounded-lg shadow bg-surface w-8 h-8 ease-linear transition-all duration-150"
              onClick={(e) => { e.preventDefault(); cancel_presence(presence.id); }}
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
            {presence.present_count} / {presence.students.length}
          </span>
        </div>
      </div>

      <div className="flex flex-row gap-2 w-full">
        <input
          type="text"
          className=" flex-1 p-2 placeholder-accent text-foreground bg-canvas rounded-lg focus:outline-none focus:ring ease-linear transition-all duration-150"
          placeholder="Search"
          onChange={(e) => filter(e.target.value)}
        />
        <ReactToPrint
          trigger={() => (
            <button className=" p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow bg-surface w-fit ease-linear transition-all duration-150">
              <i className="fa-solid fa-print" />
            </button>
          )}
          onAfterPrint={() => {
            toast.success("Printing completed successful", {
              position: "top-center", autoClose: 3000, hideProgressBar: true,
              closeOnClick: true, theme: "light",
            });
          }}
          content={() => ComponentRef}
        />
      </div>

      <div className="hidden">
        <table className="w-full border-collapse border" ref={ComponentRef}>
          <thead className="sticky top-0">
            <tr>
              <th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">Student</th>
              <th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">Presence</th>
            </tr>
          </thead>
          <tbody>
            {students.map((student, id) => (
              <tr key={id} className="bg-canvas bg-surface">
                <th className="whitespace-nowrap  border-accent text-left align-middle">
                  <span className="font-bold">{student.user.firstname}</span>
                </th>
                <td className=" border-accent h-full">
                  <input
                    type="checkbox"
                    defaultChecked={student.pivot.status === "present"}
                    className="w-4 h-4 text-foreground-hover bg-surface border-accent rounded-lg focus:ring-primary focus:ring-2"
                    onChange={(e) => {
                      if (e.target.checked) handleMark(presence.id, student.id);
                      else handleRemove(presence.id, student.id);
                    }}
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
              <th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">Student</th>
              <th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">Presence</th>
            </tr>
          </thead>
          <tbody>
            {students.map((student, id) => (
              <tr key={id} className="bg-canvas bg-surface">
                <th className="whitespace-nowrap  border-accent text-left align-middle">
                  <span className="font-bold">{student.user.firstname}</span>
                </th>
                <td className=" border-accent align-middle h-full">
                  <input
                    type="checkbox"
                    defaultChecked={student.pivot.status === "present"}
                    className="w-4 h-4 text-foreground-hover bg-surface border-accent rounded-lg focus:ring-primary focus:ring-2"
                    onChange={(e) => {
                      if (e.target.checked) handleMark(presence.id, student.id);
                      else handleRemove(presence.id, student.id);
                    }}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
