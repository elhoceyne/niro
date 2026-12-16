import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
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
import {
  formatCurrency,
  translateApiMessage,
  translateStatus,
} from "@/utils/i18nDynamic.js";
import { useGroupDetail } from "@/hooks/useGroups.js";
import {
  addGroupStudents,
  fetchUnenrolledStudents,
  removeGroupStudent,
} from "@/services/groups.js";

export function InfoGroup({ id }) {
  const { t } = useTranslation();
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

  const groupTabs = useMemo(
    () => [
      { id: "members", label: t("groupTabMembers") },
      { id: "sessions", label: t("groupTabSessions") },
      { id: "editing_sessions", label: t("groupTabEditSessions") },
    ],
    [t],
  );

  const { group, isLoading, error, reload } = useGroupDetail(id, {
    include: "workspace",
    enabled: Boolean(id),
  });

  useEffect(() => {
    const memberMap = {};
    group?.students
      ?.filter((s) => s.pivot?.status !== "stopped")
      .forEach((s) => {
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
        title: t("groupMaxMembersTitle"),
        text: t("groupMaxMembersText"),
        confirmText: t("confirm"),
        cancelText: t("cancel"),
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
      title: t("groupRemoveMemberTitle"),
      text: t("groupRemoveMemberText"),
      confirmText: t("groupRemoveMemberConfirm"),
      cancelText: t("cancel"),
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
      header: t("colName"),
      skeletonWidth: "w-40",
      render: (s) => (
        <label className="inline-flex cursor-pointer items-center gap-3 font-semibold text-foreground">
          <input
            checked={Boolean(members[s.id])}
            data-label={`group-member-checkbox-${s.id}`}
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
          {s.pivot?.status === "stopped" ? (
            <StatusBadge tone="neutral">{translateStatus("stopped")}</StatusBadge>
          ) : null}
        </label>
      ),
    },
    {
      key: "email",
      header: t("colEmail"),
      skeletonWidth: "w-48",
      render: (s) => s.user?.email || "—",
    },
    {
      key: "phone",
      header: t("colPhone"),
      mono: true,
      skeletonWidth: "w-32",
      render: (s) => formatPhones(s.user?.phone_numbers) || "—",
    },
  ];

  const memberColumns = [
    {
      key: "name",
      header: t("colName"),
      cellClassName: "font-semibold",
      render: (s) => s.user?.firstname || "—",
    },
    {
      key: "email",
      header: t("colEmail"),
      render: (s) => s.user?.email || "—",
    },
    {
      key: "phone",
      header: t("colPhone"),
      mono: true,
      render: (s) => formatPhones(s.user?.phone_numbers) || "—",
    },
    {
      key: "balance",
      header: t("groupBalance"),
      mono: true,
      render: (s) => formatCurrency(computeBalance(s), "DZD"),
    },
    {
      key: "status",
      header: t("groupStatus"),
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
            {translateStatus(s.pivot.status)}
          </StatusBadge>
        ) : (
          "—"
        ),
    },
    {
      key: "actions",
      header: t("commonActions"),
      type: "actions",
      align: "end",
      skeletonActions: 2,
      render: (s) => {
        const isRemoving = removingId === s.id;
        const hasDebt = (s.pivot?.debt ?? 0) > 0;
        const isActive = s.pivot?.status !== "stopped";
        if (!hasDebt && !isActive) return null;
        return (
          <>
            {hasDebt && (
              <IconButton
                tone="success"
                size="sm"
                dataLabel={`group-pay-debt-${s.id}`}
                disabled={removingId !== null}
                onClick={() => {
                  setStudent(s);
                  setStep("groups");
                }}
                aria-label={t("groupPayDebt")}
              >
                <i className="fa-solid fa-check" aria-hidden="true" />
              </IconButton>
            )}
            {isActive && (
              <IconButton
                tone="danger"
                size="sm"
                dataLabel={`group-remove-member-${s.id}`}
                loading={isRemoving}
                disabled={removingId !== null}
                onClick={() => removeMember(s.id)}
                aria-label={t("groupRemoveMemberLabel")}
              >
                <i className="fa-solid fa-trash" aria-hidden="true" />
              </IconButton>
            )}
          </>
        );
      },
    },
  ];

  return (
    <SafeBoundary title={t("groupDetailsLoadError")} onReset={reload}>
      <Dialog
        open={step !== ""}
        onClose={hideInfo}
        title={t("studentInfoTitle")}
        closeLabel={t("close")}
        size="xl"
        fixedHeight
      >
        <InfoStudent student={student} hide={hideInfo} step={step} setStep={setStep} />
      </Dialog>

      {isLoading ? (
        <DetailSkeleton variant="modal" />
      ) : error && !group ? (
        <div className="flex flex-col gap-3">
          <FormErrorBanner message={translateApiMessage(error)} />
          <div>
            <ActionButton variant="secondary" size="sm" onClick={reload}>
              {t("commonRetry")}
            </ActionButton>
          </div>
        </div>
      ) : (
        <div className="flex w-full flex-col gap-4">
          {group?.id ? (
            <div
              data-label="group-summary-header"
              className="flex flex-wrap items-center justify-between gap-3 rounded-[24px] border border-md-outline-variant bg-md-surface-low px-5 py-4"
            >
              <div className="min-w-0">
                <h3 className="font-display truncate text-base font-semibold text-foreground">
                  {[group.module, group.name].filter(Boolean).join(" ") || t("groupSingle")}
                </h3>
                {group.teacher?.user ? (
                  <p className="mt-0.5 text-xs text-muted">
                    {[group.teacher.user.firstname, group.teacher.user.lastname].filter(Boolean).join(" ")}
                  </p>
                ) : null}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge tone="neutral" className="font-mono-num">
                  {formatCurrency(group.price_per_month ?? 0, "DZD")}
                </StatusBadge>
                <StatusBadge tone="info" className="font-mono-num">
                  {`${group.students?.length ?? 0} / ${group.capacity ?? 0}`}
                </StatusBadge>
                <StatusBadge
                  tone={group.teacher_cut_type === "fixed" ? "primary" : "neutral"}
                  className="font-mono-num"
                >
                  {group.teacher_cut_type === "fixed"
                    ? t("groupCutBadgeFixed", {
                        defaultValue: "Fixed {{amount}} ({{scope}})",
                        amount: formatCurrency(group.teacher_fixed_cut ?? 0, "DZD"),
                        scope:
                          group.teacher_fixed_scope === "per_session"
                            ? t("groupFixedScopePerSession", { defaultValue: "Per Session" })
                            : t("groupFixedScopePerMonth", { defaultValue: "Per Month" }),
                      })
                    : t("groupCutBadgePercentage", {
                        defaultValue: "{{percentage}}% teacher cut",
                        percentage: group.percentage ?? 0,
                      })}
                </StatusBadge>
              </div>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <SegmentedTabs
              items={groupTabs}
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
                    data-label="group-cancel-members-btn"
                    disabled={savingMembers}
                    onClick={() => setOption("members")}
                  >
                    <i className="fa-solid fa-xmark" aria-hidden="true" />
                    <span>{t("cancel")}</span>
                  </ActionButton>
                  <ActionButton
                    type="button"
                    variant="primary"
                    size="sm"
                    data-label="group-save-members-btn"
                    loading={savingMembers}
                    loadingText={t("savingDots")}
                    onClick={handleAddMember}
                  >
                    <i className="fa-solid fa-check" aria-hidden="true" />
                    <span>{t("save")}</span>
                  </ActionButton>
                </>
              ) : (
                <ActionButton
                  type="button"
                  variant="primary"
                  size="sm"
                  data-label="group-add-member-btn"
                  onClick={() => setOption("add_members")}
                >
                  <i className="fa-solid fa-plus" aria-hidden="true" />
                  <span>{t("groupAddMember")}</span>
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
              error={translateApiMessage(unenrolledError)}
              onRetry={loadUnenrolled}
              retryLabel={t("commonRetry")}
              emptyMessage={t("noStudentsAvailable")}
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
              emptyMessage={t("groupNoMembers")}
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

