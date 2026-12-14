import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { GroupSessions } from "./GroupSessions";
import { InfoStudent } from "@/Management/Users/Students/InfoStudent";
import { ProgramEditing } from "@/Management/Sessions/ProgramEditing";
import {
  ActionButton,
  DetailSkeleton,
  FormErrorBanner,
  SafeBoundary,
} from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import {
  IconButton,
  SegmentedTabs,
  StatusBadge,
} from "@/Components/UI/Primitives";
import { extractApiErrors } from "@/config/axios.js";
import { confirmAction, notifyError, notifySuccess } from "@/utils/feedback.js";
import { useGroupDetail } from "@/hooks/useGroups.js";
import {
  addGroupStudents,
  fetchUnenrolledStudents,
  removeGroupStudent,
} from "@/services/groups.js";

const GROUP_TABS = [
  { id: "members", label: "Group Members" },
  { id: "sessions", label: "Group Sessions" },
  { id: "editing_sessions", label: "Edit Group Sessions" },
];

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

  const formatPhones = (phones) =>
    Array.isArray(phones)
      ? phones
          .map((p) => (typeof p === "string" ? p : p?.value))
          .filter(Boolean)
          .join(", ")
      : phones;

  const computeBalance = (s) =>
    group?.nb_session
      ? ((s.pivot?.nb_session ?? 0) * (group.price_per_month ?? 0)) /
        group.nb_session
      : 0;

  const candidateStudents = useMemo(
    () => [
      ...(group?.students ?? []).map((s, idx) => ({
        ...s,
        _rowKey: `m-${s.id ?? idx}`,
      })),
      ...unenrolledStudents.map((s, idx) => ({
        ...s,
        _rowKey: `u-${s.id ?? idx}`,
      })),
    ],
    [group?.students, unenrolledStudents],
  );

  const addMemberColumns = [
    {
      key: "name",
      header: "Name",
      skeletonWidth: "w-40",
      render: (s) => (
        <label className="inline-flex cursor-pointer items-center gap-3 font-semibold text-foreground">
          <input
            checked={Boolean(members[s.id])}
            type="checkbox"
            disabled={savingMembers}
            className="h-4 w-4 rounded border-md-outline-variant bg-md-surface-lowest text-primary accent-primary focus:ring-2 focus:ring-primary/20"
            onChange={(e) => {
              setMembers((prev) => {
                const next = { ...prev };
                if (e.target.checked) next[s.id] = s;
                else delete next[s.id];
                return next;
              });
            }}
          />
          <span>{s.user?.firstname}</span>
        </label>
      ),
    },
    {
      key: "email",
      header: "Email",
      skeletonWidth: "w-48",
      render: (s) => s.user?.email || "—",
    },
    {
      key: "phone",
      header: "Phone Number",
      mono: true,
      skeletonWidth: "w-32",
      render: (s) => formatPhones(s.user?.phone_numbers) || "—",
    },
  ];

  const memberColumns = [
    {
      key: "name",
      header: "Name",
      cellClassName: "font-semibold",
      render: (s) => s.user?.firstname || "—",
    },
    {
      key: "email",
      header: "Email",
      render: (s) => s.user?.email || "—",
    },
    {
      key: "phone",
      header: "Phone Number",
      mono: true,
      render: (s) => formatPhones(s.user?.phone_numbers) || "—",
    },
    {
      key: "balance",
      header: "Balance",
      mono: true,
      render: (s) => computeBalance(s),
    },
    {
      key: "status",
      header: "Status",
      render: (s) =>
        s.pivot?.status ? (
          <StatusBadge
            tone={
              s.pivot.status === "active"
                ? "success"
                : s.pivot.status === "pending"
                  ? "warning"
                  : "neutral"
            }
          >
            {s.pivot.status}
          </StatusBadge>
        ) : (
          "—"
        ),
    },
    {
      key: "actions",
      header: "Actions",
      type: "actions",
      align: "end",
      skeletonActions: 2,
      render: (s) => {
        const isRemoving = removingId === s.id;
        return (s.pivot?.debt ?? 0) > 0 ? (
          <>
            <IconButton
              tone="success"
              size="sm"
              disabled={removingId !== null}
              onClick={() => {
                setStudent(s);
                setStep("groups");
              }}
              aria-label="Pay student debt"
              title="Pay student debt"
            >
              <i className="fa-solid fa-check" aria-hidden="true" />
            </IconButton>
            <IconButton
              tone="danger"
              size="sm"
              loading={isRemoving}
              disabled={removingId !== null}
              onClick={() => removeMember(s.id)}
              aria-label="Remove member"
              title="Remove member"
            >
              <i className="fa-solid fa-trash" aria-hidden="true" />
            </IconButton>
          </>
        ) : null;
      },
    },
  ];

  return (
    <SafeBoundary title="Unable to display group details" onReset={reload}>
      <Dialog
        open={step !== ""}
        onClose={hideInfo}
        title="Student Info"
        size="xl"
        fixedHeight
      >
        <InfoStudent student={student} hide={hideInfo} step={step} setStep={setStep} />
      </Dialog>

      {isLoading ? (
        <DetailSkeleton variant="modal" />
      ) : error && !group ? (
        <div className="flex flex-col gap-3">
          <FormErrorBanner message={error} />
          <div>
            <ActionButton variant="secondary" size="sm" onClick={reload}>
              Retry
            </ActionButton>
          </div>
        </div>
      ) : (
        <div className="flex w-full flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SegmentedTabs
              items={GROUP_TABS}
              activeId={option}
              onChange={setOption}
            />
            <div className="flex flex-wrap items-center gap-2">
              {option === "add_members" ? (
                <>
                  <ActionButton
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={savingMembers}
                    onClick={() => setOption("members")}
                  >
                    <i className="fa-solid fa-xmark" aria-hidden="true" />
                    <span>Cancel</span>
                  </ActionButton>
                  <ActionButton
                    type="button"
                    variant="primary"
                    size="sm"
                    loading={savingMembers}
                    loadingText="Saving..."
                    onClick={handleAddMember}
                  >
                    <i className="fa-solid fa-check" aria-hidden="true" />
                    <span>Save</span>
                  </ActionButton>
                </>
              ) : (
                <ActionButton
                  type="button"
                  variant="primary"
                  size="sm"
                  onClick={() => setOption("add_members")}
                >
                  <i className="fa-solid fa-plus" aria-hidden="true" />
                  <span>Add Member</span>
                </ActionButton>
              )}
            </div>
          </div>

          {option === "add_members" ? (
            <DataTable
              columns={addMemberColumns}
              data={candidateStudents}
              rowKey={(s, idx) => s._rowKey ?? s.id ?? idx}
              loading={loadingUnenrolled}
              skeletonRows={4}
              error={unenrolledError}
              onRetry={loadUnenrolled}
              emptyMessage="No students available."
            />
          ) : option === "members" ? (
            <DataTable
              columns={memberColumns}
              data={group?.students ?? []}
              rowKey={(s, idx) => s.id ?? idx}
              getRowTone={(s) => {
                const balance = computeBalance(s);
                return balance > 0 ? "default" : balance === 0 ? "group" : "danger";
              }}
              emptyMessage="No members in this group."
            />
          ) : option === "sessions" ? (
            <GroupSessions group={group} />
          ) : option === "editing_sessions" ? (
            <ProgramEditing defaultGroup={group} />
          ) : null}
        </div>
      )}
    </SafeBoundary>
  );
}

