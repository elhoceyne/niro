import { useState } from "react";
import { Link } from "react-router-dom";
import GroupSessions from "./GroupSessions.jsx";
import { InfoStudent } from "@/Management/Users/Students/InfoStudent.jsx";
import { ProgramEditing } from "@/Management/Sessions/ProgramEditing.jsx";
import FormModal from "@/Components/Dropdowns/FormModal.jsx";
import Loading from "@/Components/Loaders/Loading.jsx";
import Swal from "sweetalert2";
import { useGroupDetails } from "@/hooks/useGroups.js";

export function InfoGroup({ id, hide }) {
  const [option, setOption] = useState("members");
  const [step, setStep] = useState("");
  const [student, setStudent] = useState({});

  const { group, unenrolledStudents, members, setMembers, loading, addMembers, removeMember } =
    useGroupDetails(id);

  const handleAddMember = async () => {
    if (members.length >= group.capacity) {
      const result = await Swal.fire({
        title: "Max class members",
        text: "This group reached max class members",
        icon: "warning",
        showCancelButton: true,
        confirmButtonColor: "#3085d6",
        cancelButtonColor: "#00f23d",
        confirmButtonText: "confirm",
      });
      if (!result.isConfirmed) return;
    }
    await addMembers();
    setOption("members");
  };

  const hideInfo = () => {
    setStep("");
  };

  return (
    <>
      {step !== "" && (
        <FormModal hide={hideInfo} title="Student Info">
          <InfoStudent student={student} hide={hideInfo} step={step} setStep={setStep} />
        </FormModal>
      )}

      <div className="flex gap-4 w-full flex-col p-4">
        <div className="flex flex-row items-center justify-between">
          <div className="flex flex-row gap-4">
            {["members", "sessions", "editing_sessions"].map((opt) => (
              <Link
                key={opt}
                className="text-slate-400 ease-linear transition-all duration-150 hover:text-slate-700 font-bold uppercase"
                role="button"
                onClick={(e) => { e.preventDefault(); setOption(opt); }}
              >
                {opt === "members" ? "Group Members" : opt === "sessions" ? "Group Sessions" : "Edit Group Sessions"}
              </Link>
            ))}
          </div>
          <div className="flex flex-row gap-4">
            {option === "add_members" ? (
              <>
                <Link
                  className="text-slate-400 ease-linear transition-all duration-150 hover:text-slate-700 font-bold uppercase"
                  role="button"
                  onClick={(e) => { e.preventDefault(); setOption("members"); }}
                >
                  <i className="fa-solid fa-close" /> cancel
                </Link>
                <button
                  className="text-slate-400 ease-linear transition-all duration-150 hover:text-slate-700 font-bold uppercase"
                  onClick={(e) => { e.preventDefault(); handleAddMember(); }}
                  disabled={loading}
                >
                  {loading && <Loading width="20px" height="20px" color="white" weight="2px" />}
                  <i className="fa-solid fa-check" /> Save
                </button>
              </>
            ) : (
              <Link
                className="text-slate-400 ease-linear transition-all duration-150 hover:text-slate-700 font-bold uppercase"
                role="button"
                onClick={(e) => { e.preventDefault(); setOption("add_members"); }}
              >
                <i className="fa-solid fa-plus" /> Add Member
              </Link>
            )}
          </div>
        </div>

        <div className="overflow-auto p-4 bg-white rounded-lg">
          {option === "add_members" ? (
            <table className="items-center w-full border-collapse">
              <thead>
                <tr>
                  <th className="border align-middle uppercase whitespace-nowrap font-semibold text-left text-slate-500 bg-slate-50 border-slate-100">Name</th>
                  <th className="border align-middle uppercase whitespace-nowrap font-semibold text-left text-slate-500 bg-slate-50 border-slate-100">Email</th>
                  <th className="border align-middle uppercase whitespace-nowrap font-semibold text-left text-slate-500 bg-slate-50 border-slate-100">Phone Number</th>
                </tr>
              </thead>
              <tbody>
                {group?.students?.map((s, i) => (
                  <tr key={i}>
                    <th className="border align-middle whitespace-nowrap text-left bg-white">
                      <input
                        defaultChecked
                        type="checkbox"
                        className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded-lg focus:ring-blue-500 focus:ring-2"
                        onChange={(e) => {
                          setMembers((prev) => {
                            const next = { ...prev };
                            if (e.target.checked) next[s.id] = s;
                            else delete next[s.id];
                            return next;
                          });
                        }}
                      />
                      <span className="ml-3 font-bold text-slate-600">{s.user.firstname}</span>
                    </th>
                    <td className="border align-middle whitespace-nowrap bg-white">{s.user.email}</td>
                    <td className="border align-middle whitespace-nowrap bg-white">{s.user.phone_number}</td>
                  </tr>
                ))}
                {unenrolledStudents.map((s, i) => (
                  <tr key={`u-${i}`}>
                    <th className="border align-middle whitespace-nowrap text-left bg-white">
                      <input
                        type="checkbox"
                        className="w-4 h-4 text-blue-600 bg-gray-100 border-gray-300 rounded-lg focus:ring-blue-500 focus:ring-2"
                        onChange={(e) => {
                          setMembers((prev) => {
                            const next = { ...prev };
                            if (e.target.checked) next[s.id] = s;
                            else delete next[s.id];
                            return next;
                          });
                        }}
                      />
                      <span className="ml-3 font-bold text-slate-600">{s.user.firstname}</span>
                    </th>
                    <td className="border align-middle whitespace-nowrap bg-white">{s.user.email}</td>
                    <td className="border align-middle whitespace-nowrap bg-white">{s.user.phone_number}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : option === "members" ? (
            <table className="items-center w-full bg-transparent border-collapse">
              <thead>
                <tr>
                  {["Name", "Email", "Phone Number", "Balance", "Status", "Actions"].map((h) => (
                    <th key={h} className="align-middle uppercase whitespace-nowrap font-semibold text-left bg-slate-50 text-slate-500 border-slate-100">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {group?.students?.map((s, i) => {
                  const balance = (s.pivot.nb_session * group.price_per_month) / group.nb_session;
                  const rowClass = balance > 0 ? "bg-white hover:bg-slate-50" : balance === 0 ? "bg-amber-100 hover:bg-amber-200" : "bg-rose-100 hover:bg-rose-200";
                  return (
                    <tr key={i} className={rowClass}>
                      <th className="border align-middle whitespace-nowrap text-left flex items-center">
                        <span className="ml-3 font-bold text-slate-600">{s.user.firstname}</span>
                      </th>
                      <td className="border align-middle whitespace-nowrap">{s.user.email}</td>
                      <td className="border align-middle whitespace-nowrap">{s.user.phone_number}</td>
                      <td className="border align-middle whitespace-nowrap">{balance}</td>
                      <td className="border align-middle whitespace-nowrap">{s.pivot.status}</td>
                      <td className="border align-middle whitespace-nowrap">
                        {s.pivot.debt > 0 && (
                          <div className="flex justify-around">
                            <Link
                              role="button"
                              onClick={() => { setStudent(s); setStep("groups"); }}
                              className="hover:text-green-600 transition duration-150 ease-in-out"
                            >
                              <i className="fa-solid fa-check" />
                            </Link>
                            <Link
                              role="button"
                              onClick={() => removeMember(s.id)}
                              className="hover:text-red-600 transition duration-150 ease-in-out"
                            >
                              <i className="fa-solid fa-trash" />
                            </Link>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : option === "sessions" ? (
            <GroupSessions group={group} />
          ) : option === "editing_sessions" ? (
            <ProgramEditing defaultGroup={group} />
          ) : null}
        </div>
      </div>
    </>
  );
}

export default InfoGroup;
