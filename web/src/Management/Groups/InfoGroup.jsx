import { useCallback, useEffect, useRef, useState } from "react";
import { GroupSessions } from "./GroupSessions";
import { InfoStudent } from "@/Management/Users/Students/InfoStudent";
import { ProgramEditing } from "@/Management/Sessions/ProgramEditing";
import { FormModal } from "@/Components/Dropdowns/FormModal";
import {
  ActionButton,
  DetailSkeleton,
  FormErrorBanner,
  InlineSpinner,
  SafeBoundary,
  TableSkeleton,
} from "@/Components/Resilience";
import { extractApiErrors } from "@/config/axios.js";
import { confirmAction, notifyError, notifySuccess } from "@/utils/feedback.js";
import { useGroupDetail } from "@/hooks/useGroups.js";
import {
  addGroupStudents,
  fetchUnenrolledStudents,
  removeGroupStudent,
} from "@/services/groups.js";

export function InfoGroup({ id }) {
  const [option, setOption] = useState("members");
  const [step, setStep] = useState("");
  const [student, setStudent] = useState({});
  const [members, setMembers] = useState({});
  const [unenrolledStudents, setUnenrolledStudents] = useState([]);
  const [loadingUnenrolled, setLoadingUnenrolled] = useState(false);
  const [unenrolledError, setUnenrolledError] = useState("");
  const [savingMembers, setSavingMembers] = useState(false);
  const [removingId, setRemovingId] = useState(null);
  const mutationRef = useRef(false);
  const unenrolledReqRef = useRef(0);

  const { group, isLoading, error, reload } = useGroupDetail(id, {
    include: "workspace",
    enabled: Boolean(id),
  });

  useEffect(() => {
    const memberMap = {};
    group?.students?.forEach((s) => {
      memberMap[s.id] = s;
    });
    setMembers(memberMap);
  }, [group]);

  const loadUnenrolled = useCallback(async () => {
    if (!id) return;
    const reqId = ++unenrolledReqRef.current;
    setLoadingUnenrolled(true);
    setUnenrolledError("");
    try {
      const data = await fetchUnenrolledStudents(id);
      if (reqId !== unenrolledReqRef.current) return;
      setUnenrolledStudents(Array.isArray(data) ? data : []);
    } catch (err) {
      if (reqId !== unenrolledReqRef.current) return;
      const { message } = extractApiErrors(err);
      setUnenrolledError(message);
    } finally {
      if (reqId === unenrolledReqRef.current) {
        setLoadingUnenrolled(false);
      }
    }
  }, [id]);

  useEffect(() => {
    if (option !== "add_members" || !id) return;
    loadUnenrolled();
    return () => {
      unenrolledReqRef.current += 1;
    };
  }, [option, id, loadUnenrolled]);

  const handleAddMember = async () => {
    if (mutationRef.current || !group?.id) return;
    const selectedCount = Object.keys(members || {}).length;
    if (group?.capacity != null && selectedCount >= group.capacity) {
      const confirmed = await confirmAction({
        title: "Max class members",
        text: "This group reached max class members",
        confirmText: "Confirm",
        confirmButtonColor: "#3085d6",
      });
      if (!confirmed) return;
    }

    mutationRef.current = true;
    setSavingMembers(true);
    try {
      await addGroupStudents(group.id, Object.keys(members || {}));
      notifySuccess("Group members updated");
      await reload();
      setOption("members");
    } catch (err) {
      const { message } = extractApiErrors(err);
      notifyError(message);
    } finally {
      mutationRef.current = false;
      setSavingMembers(false);
    }
  };

  const removeMember = async (studentId) => {
    if (mutationRef.current || !group?.id) return;
    const confirmed = await confirmAction({
      title: "Remove member?",
      text: "Are you sure you want to remove this student from the group?",
      confirmText: "Yes, remove",
    });
    if (!confirmed) return;

    mutationRef.current = true;
    setRemovingId(studentId);
    try {
      await removeGroupStudent(group.id, studentId);
      notifySuccess("Group member removed");
      await reload();
    } catch (err) {
      const { message } = extractApiErrors(err);
      notifyError(message);
    } finally {
      mutationRef.current = false;
      setRemovingId(null);
    }
  };

  const hideInfo = () => {
    setStep("");
  };

  return (
    <SafeBoundary title="Unable to display group details" onReset={reload}>
      {step !== "" && (
        <FormModal hide={hideInfo} title="Student Info">
          <InfoStudent student={student} hide={hideInfo} step={step} setStep={setStep} />
        </FormModal>
      )}

      {isLoading ? (
        <DetailSkeleton />
      ) : error && !group ? (
        <div className="flex flex-col gap-3 p-4">
          <FormErrorBanner message={error} />
          <div>
            <ActionButton variant="secondary" onClick={reload}>
              Retry
            </ActionButton>
          </div>
        </div>
      ) : (
        <div className="flex gap-4 w-full flex-col p-4">
          <div className="flex flex-row items-center justify-between flex-wrap gap-2">
            <div className="flex flex-wrap flex-row gap-4">
              {["members", "sessions", "editing_sessions"].map((opt) => (
                <button
                  key={opt}
                  type="button"
                  className={`ease-linear transition-all duration-150 font-bold uppercase ${
                    option === opt ? "text-primary underline" : "text-foreground"
                  }`}
                  onClick={() => setOption(opt)}
                >
                  {opt === "members"
                    ? "Group Members"
                    : opt === "sessions"
                      ? "Group Sessions"
                      : "Edit Group Sessions"}
                </button>
              ))}
            </div>
            <div className="flex flex-row items-center gap-4">
              {option === "add_members" ? (
                <>
                  <button
                    type="button"
                    disabled={savingMembers}
                    className="text-foreground ease-linear transition-all duration-150 font-bold uppercase disabled:opacity-50"
                    onClick={() => setOption("members")}
                  >
                    <i className="fa-solid fa-close" /> cancel
                  </button>
                  <ActionButton
                    type="button"
                    loading={savingMembers}
                    loadingText="Saving..."
                    onClick={handleAddMember}
                    className="font-bold uppercase"
                  >
                    <i className="fa-solid fa-check" /> Save
                  </ActionButton>
                </>
              ) : (
                <button
                  type="button"
                  className="text-foreground ease-linear transition-all duration-150 font-bold uppercase"
                  onClick={() => setOption("add_members")}
                >
                  <i className="fa-solid fa-plus" /> Add Member
                </button>
              )}
            </div>
          </div>

          <div className="overflow-auto p-4 bg-canvas rounded-lg">
            {option === "add_members" ? (
              loadingUnenrolled ? (
                <TableSkeleton rows={4} columns={3} />
              ) : unenrolledError ? (
                <div className="flex flex-col gap-2">
                  <FormErrorBanner message={unenrolledError} />
                  <div>
                    <ActionButton variant="secondary" onClick={loadUnenrolled}>
                      Retry
                    </ActionButton>
                  </div>
                </div>
              ) : (
                <table className="items-center w-full border-collapse">
                  <thead>
                    <tr>
                      <th className=" align-middle uppercase whitespace-nowrap font-semibold text-start text-foreground bg-surface border-acccent">
                        Name
                      </th>
                      <th className=" align-middle uppercase whitespace-nowrap font-semibold text-start text-foreground bg-surface border-acccent">
                        Email
                      </th>
                      <th className=" align-middle uppercase whitespace-nowrap font-semibold text-start text-foreground bg-surface border-acccent">
                        Phone Number
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {(group?.students ?? []).map((s, i) => (
                      <tr key={s.id ?? i}>
                        <th className=" align-middle whitespace-nowrap text-start bg-canvas">
                          <input
                            checked={Boolean(members[s.id])}
                            type="checkbox"
                            disabled={savingMembers}
                            className="w-4 h-4 text-foreground-hover bg-surface border-accent rounded-lg focus:ring-primary focus:ring-2"
                            onChange={(e) => {
                              setMembers((prev) => {
                                const next = { ...prev };
                                if (e.target.checked) next[s.id] = s;
                                else delete next[s.id];
                                return next;
                              });
                            }}
                          />
                          <span className="ms-3 font-bold text-foreground">
                            {s.user?.firstname}
                          </span>
                        </th>
                        <td className=" align-middle whitespace-nowrap bg-canvas">
                          {s.user?.email}
                        </td>
                        <td className=" align-middle whitespace-nowrap bg-canvas">
                          {Array.isArray(s.user?.phone_numbers)
                            ? s.user.phone_numbers.map((p) => (typeof p === "string" ? p : p?.value)).filter(Boolean).join(", ")
                            : s.user?.phone_numbers}
                        </td>
                      </tr>
                    ))}
                    {unenrolledStudents.map((s, i) => (
                      <tr key={`u-${s.id ?? i}`}>
                        <th className=" align-middle whitespace-nowrap text-start bg-canvas">
                          <input
                            checked={Boolean(members[s.id])}
                            type="checkbox"
                            disabled={savingMembers}
                            className="w-4 h-4 text-foreground-hover bg-surface border-accent rounded-lg focus:ring-primary focus:ring-2"
                            onChange={(e) => {
                              setMembers((prev) => {
                                const next = { ...prev };
                                if (e.target.checked) next[s.id] = s;
                                else delete next[s.id];
                                return next;
                              });
                            }}
                          />
                          <span className="ms-3 font-bold text-foreground">
                            {s.user?.firstname}
                          </span>
                        </th>
                        <td className=" align-middle whitespace-nowrap bg-canvas">
                          {s.user?.email}
                        </td>
                        <td className=" align-middle whitespace-nowrap bg-canvas">
                          {Array.isArray(s.user?.phone_numbers)
                            ? s.user.phone_numbers.map((p) => (typeof p === "string" ? p : p?.value)).filter(Boolean).join(", ")
                            : s.user?.phone_numbers}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )
            ) : option === "members" ? (
              <table className="items-center w-full bg-transparent border-collapse">
                <thead>
                  <tr>
                    {["Name", "Email", "Phone Number", "Balance", "Status", "Actions"].map((h) => (
                      <th
                        key={h}
                        className="align-middle uppercase whitespace-nowrap font-semibold text-start bg-surface text-foreground border-acccent"
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {(group?.students ?? []).map((s, i) => {
                    const balance = group?.nb_session
                      ? ((s.pivot?.nb_session ?? 0) * (group.price_per_month ?? 0)) /
                        group.nb_session
                      : 0;
                    const rowClass =
                      balance > 0
                        ? "bg-canvas hover:bg-surface-elevated"
                        : balance === 0
                          ? "bg-surface-elevated/60 hover:bg-surface-elevated"
                          : "bg-danger/10 hover:bg-danger/20";
                    const isRemoving = removingId === s.id;
                    return (
                      <tr key={s.id ?? i} className={rowClass}>
                        <th className=" align-middle whitespace-nowrap text-start flex items-center">
                          <span className="ms-3 font-bold text-foreground">
                            {s.user?.firstname}
                          </span>
                        </th>
                        <td className=" align-middle whitespace-nowrap">{s.user?.email}</td>
                        <td className=" align-middle whitespace-nowrap">
                          {Array.isArray(s.user?.phone_numbers)
                            ? s.user.phone_numbers.map((p) => (typeof p === "string" ? p : p?.value)).filter(Boolean).join(", ")
                            : s.user?.phone_numbers}
                        </td>
                        <td className=" align-middle whitespace-nowrap">{balance}</td>
                        <td className=" align-middle whitespace-nowrap">{s.pivot?.status}</td>
                        <td className=" align-middle whitespace-nowrap">
                          {(s.pivot?.debt ?? 0) > 0 && (
                            <div className="flex justify-around items-center">
                              <button
                                type="button"
                                disabled={removingId !== null}
                                onClick={() => {
                                  setStudent(s);
                                  setStep("groups");
                                }}
                                aria-label="Pay student debt"
                                className="hover:text-success-hover transition duration-150 ease-in-out disabled:opacity-50"
                              >
                                <i className="fa-solid fa-check" />
                              </button>
                              <button
                                type="button"
                                disabled={removingId !== null}
                                onClick={() => removeMember(s.id)}
                                aria-label="Remove member"
                                className="text-danger transition duration-150 ease-in-out disabled:opacity-50 disabled:cursor-not-allowed"
                              >
                                {isRemoving ? (
                                  <InlineSpinner className="h-3.5 w-3.5" />
                                ) : (
                                  <i className="fa-solid fa-trash" />
                                )}
                              </button>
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
      )}
    </SafeBoundary>
  );
}

