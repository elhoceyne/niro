import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";
import {
  Copy,
  KeyRound,
  Lock,
  PenTool,
  Plus,
  Trash2,
  Unlock,
  Users,
} from "lucide-react";
import { activeSchoolIdAtom, schoolsAtom } from "@/config/tenantAtoms.js";
import { userAtom } from "@/Components/Atoms/AuthAtoms";
import { extractApiErrors } from "@/config/axios.js";
import {
  createWhiteboard,
  deleteWhiteboard,
  isELearnPlanBlockedError,
  joinWhiteboardByCode,
  listWhiteboards,
  updateWhiteboard,
} from "@/services/elearn.js";
import { fetchSchoolOptions } from "@/services/options.js";
import { fetchUsers } from "@/services/users.js";
import { confirmAction, notifyError, notifySuccess } from "@/utils/feedback.js";
import {
  ActionButton,
  CardGridSkeleton,
  SafeBoundary,
} from "@/Components/Resilience";
import { Dialog } from "@/Components/UI/Dialog";
import {
  EmptyState,
  SearchInput,
  SectionHeader,
  StatusBadge,
} from "@/Components/UI/Primitives";
import { ELearnPlanGateBanner } from "./ELearnPlanGateBanner";
import { SessionAccessFields } from "./components/SessionAccessFields";

export function ELearnWhiteboards() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const user = useAtomValue(userAtom);
  const activeSchoolId = useAtomValue(activeSchoolIdAtom);
  const schools = useAtomValue(schoolsAtom);
  const activeSchool = schools?.find((s) => String(s.id) === String(activeSchoolId)) || schools?.[0] || null;
  const role = user?.role || window.localStorage.getItem("role") || "";
  const canCreate = ["admin", "owner", "employee", "teacher"].includes(role);

  const [boards, setBoards] = useState([]);
  const [groups, setGroups] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [planBlocked, setPlanBlocked] = useState(false);
  const [search, setSearch] = useState("");
  const [accessFilter, setAccessFilter] = useState("");
  const [deliveryFilter, setDeliveryFilter] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [joining, setJoining] = useState(false);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingBoard, setEditingBoard] = useState(null);
  const [saving, setSaving] = useState(false);
  const [userSearch, setUserSearch] = useState("");
  const [form, setForm] = useState({
    title: "",
    description: "",
    access_mode: "independent_open",
    delivery_mode: "online",
    max_participants: "30",
    is_locked: false,
    group_ids: [],
    invited_user_ids: [],
    invited_emails_text: "",
  });

  const loadBoards = useCallback(async () => {
    setLoading(true);
    setPlanBlocked(false);
    try {
      const res = await listWhiteboards({
        search: search || undefined,
        access_mode: accessFilter || undefined,
        delivery_mode: deliveryFilter || undefined,
      });
      setBoards(res?.data || []);
    } catch (err) {
      if (isELearnPlanBlockedError(err)) {
        setPlanBlocked(true);
      } else {
        notifyError(extractApiErrors(err).message);
      }
    } finally {
      setLoading(false);
    }
  }, [search, accessFilter, deliveryFilter]);

  useEffect(() => {
    loadBoards();
  }, [loadBoards, activeSchoolId]);

  useEffect(() => {
    if (!canCreate) return;
    fetchSchoolOptions(["groups"])
      .then((res) => setGroups(res?.groups || []))
      .catch(() => setGroups([]));
    fetchUsers({ perPage: 80 })
      .then((res) => {
        const list = Array.isArray(res?.data) ? res.data : Array.isArray(res) ? res : [];
        setMembers(list);
      })
      .catch(() => setMembers([]));
  }, [canCreate, activeSchoolId]);

  const openCreate = () => {
    setEditingBoard(null);
    setUserSearch("");
    setForm({
      title: "",
      description: "",
      access_mode: "independent_open",
      delivery_mode: "online",
      max_participants: "30",
      is_locked: false,
      group_ids: [],
      invited_user_ids: [],
      invited_emails_text: "",
    });
    setDialogOpen(true);
  };

  const openEdit = (wb) => {
    setEditingBoard(wb);
    setUserSearch("");
    setForm({
      title: wb.title || "",
      description: wb.description || "",
      access_mode: wb.access_mode || "independent_open",
      delivery_mode: wb.delivery_mode || "online",
      max_participants: String(wb.max_participants ?? 30),
      is_locked: Boolean(wb.is_locked),
      group_ids: (wb.session_groups || []).map((g) => g.group_id).filter(Boolean),
      invited_user_ids: (wb.invites || []).map((i) => i.user_id).filter(Boolean),
      invited_emails_text: (wb.invites || [])
        .filter((i) => !i.user_id && i.email)
        .map((i) => i.email)
        .join(", "),
    });
    setDialogOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      notifyError(t("titleRequired", { defaultValue: "Title is required." }));
      return;
    }
    setSaving(true);
    try {
      const invitedEmails = form.invited_emails_text
        .split(",")
        .map((x) => x.trim())
        .filter(Boolean);
      const payload = {
        title: form.title.trim(),
        description: form.description.trim() || null,
        access_mode: form.access_mode,
        delivery_mode: form.delivery_mode,
        max_participants: Math.max(2, Number(form.max_participants) || 30),
        is_locked: Boolean(form.is_locked),
        group_ids: form.group_ids,
        invited_user_ids: form.invited_user_ids,
        invited_emails: invitedEmails,
      };
      if (editingBoard) {
        await updateWhiteboard(editingBoard.id, payload);
        notifySuccess(t("elearnWhiteboardUpdated", { defaultValue: "Whiteboard updated." }));
      } else {
        const res = await createWhiteboard(payload);
        notifySuccess(t("elearnWhiteboardCreated", { defaultValue: "Whiteboard created." }));
        setDialogOpen(false);
        if (res?.whiteboard?.id) {
          navigate(`/elearn/whiteboards/${res.whiteboard.id}`);
          return;
        }
      }
      setDialogOpen(false);
      await loadBoards();
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    } finally {
      setSaving(false);
    }
  };

  const handleJoinCode = async (e) => {
    e.preventDefault();
    if (!joinCode.trim()) return;
    setJoining(true);
    try {
      const res = await joinWhiteboardByCode(joinCode);
      if (res?.whiteboard_id) {
        navigate(`/elearn/whiteboards/${res.whiteboard_id}`);
      }
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    } finally {
      setJoining(false);
    }
  };

  const handleDelete = async (wb) => {
    const ok = await confirmAction({
      title: t("deleteConfirmTitle", { defaultValue: "Delete whiteboard?" }),
      text: wb.title,
      confirmText: t("delete", { defaultValue: "Delete" }),
      confirmTone: "danger",
    });
    if (!ok) return;
    try {
      await deleteWhiteboard(wb.id);
      notifySuccess(t("deleted", { defaultValue: "Deleted successfully." }));
      loadBoards();
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    }
  };

  const copyCode = async (code) => {
    try {
      await navigator.clipboard?.writeText(code);
    } catch {
      // Clipboard write permission may be denied in sandboxed contexts
    }
    notifySuccess(t("copied", { defaultValue: "Code copied." }));
  };

  const modeLabel = (m) => {
    switch (m) {
      case "private_invited":
        return t("elearnModePrivateInvited", { defaultValue: "Private Invited" });
      case "group":
        return t("elearnModeSingleGroup", { defaultValue: "Single Group" });
      case "multi_group":
        return t("elearnModeMultiGroup", { defaultValue: "Multi-Group" });
      default:
        return t("elearnModeIndependentOpen", { defaultValue: "Open School" });
    }
  };

  return (
    <SafeBoundary variant="section" title={t("elearnWhiteboards", { defaultValue: "Interactive Whiteboards" })}>
      <div data-label="elearn-whiteboards-page" className="space-y-6">
        <Dialog
          open={dialogOpen}
          onClose={() => setDialogOpen(false)}
          size="lg"
          dataLabel="elearn-wb-dialog"
          title={
            editingBoard
              ? t("elearnEditWhiteboard", { defaultValue: "Edit Whiteboard Session" })
              : t("elearnNewWhiteboard", { defaultValue: "New Collaborative Whiteboard" })
          }
          subtitle={t("elearnWhiteboardDialogSub", {
            defaultValue: "Real-time Miro-style canvas with live cursor tracking for participants.",
          })}
        >
          <form onSubmit={handleSave} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-foreground">
                {t("title", { defaultValue: "Title" })} <span className="text-danger">*</span>
              </label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                placeholder={t("elearnWhiteboardTitlePlaceholder", { defaultValue: "e.g. Algebra Visual Proof Board" })}
                data-label="elearn-wb-title-input"
                className="mt-1.5 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3.5 py-2 text-sm text-foreground focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-foreground">
                {t("description", { defaultValue: "Description" })}
              </label>
              <textarea
                rows={2}
                value={form.description}
                onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                className="mt-1.5 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3.5 py-2 text-sm text-foreground focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
              />
            </div>

            <SessionAccessFields
              accessMode={form.access_mode}
              onAccessModeChange={(v) => setForm((p) => ({ ...p, access_mode: v }))}
              deliveryMode={form.delivery_mode}
              onDeliveryModeChange={(v) => setForm((p) => ({ ...p, delivery_mode: v }))}
              maxParticipants={form.max_participants}
              onMaxParticipantsChange={(v) => setForm((p) => ({ ...p, max_participants: v }))}
              groupIds={form.group_ids}
              onGroupIdsChange={(v) => setForm((p) => ({ ...p, group_ids: v }))}
              invitedUserIds={form.invited_user_ids}
              onInvitedUserIdsChange={(v) => setForm((p) => ({ ...p, invited_user_ids: v }))}
              invitedEmailsText={form.invited_emails_text}
              onInvitedEmailsTextChange={(v) => setForm((p) => ({ ...p, invited_emails_text: v }))}
              groups={groups}
              members={members}
              userSearch={userSearch}
              onUserSearchChange={setUserSearch}
            />

            <label className="flex cursor-pointer items-center gap-2.5 rounded-2xl border border-md-outline-variant bg-md-surface-low px-3.5 py-2.5 text-xs">
              <input
                type="checkbox"
                checked={form.is_locked}
                onChange={(e) => setForm((p) => ({ ...p, is_locked: e.target.checked }))}
                className="accent-primary"
              />
              <span className="font-medium text-foreground">
                {t("elearnLockBoardForStudents", {
                  defaultValue: "Lock drawing for students (presentation/read-only mode)",
                })}
              </span>
            </label>

            <div className="flex justify-end gap-2 border-t border-md-outline-variant pt-4">
              <ActionButton variant="secondary" type="button" onClick={() => setDialogOpen(false)}>
                {t("cancel", { defaultValue: "Cancel" })}
              </ActionButton>
              <ActionButton type="submit" loading={saving} data-label="elearn-wb-submit-btn">
                {editingBoard ? t("saveChanges", { defaultValue: "Save Changes" }) : t("elearnLaunchBoard", { defaultValue: "Create & Open" })}
              </ActionButton>
            </div>
          </form>
        </Dialog>

        <SectionHeader
          title={t("elearnWhiteboards", { defaultValue: "Interactive Whiteboards" })}
          subtitle={t("elearnWhiteboardsSub", {
            defaultValue: "Live infinite canvas with multi-user cursor tracking, sticky notes, diagrams & group scopes.",
          })}
          action={
            <div className="flex flex-wrap items-center gap-2">
              {!planBlocked && (
                <form onSubmit={handleJoinCode} className="flex items-center gap-1.5">
                  <div className="relative">
                    <KeyRound className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
                    <input
                      type="text"
                      value={joinCode}
                      onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                      placeholder={t("elearnJoinCodePlaceholder", { defaultValue: "WB Code..." })}
                      data-label="elearn-wb-join-code-input"
                      className="h-9 w-36 rounded-full border border-md-outline-variant bg-md-surface-lowest ps-8 pe-3 font-mono text-xs uppercase text-foreground focus:border-primary focus:outline-none"
                    />
                  </div>
                  <ActionButton variant="secondary" size="sm" type="submit" loading={joining} data-label="elearn-wb-join-submit">
                    {t("join", { defaultValue: "Join" })}
                  </ActionButton>
                </form>
              )}
              {canCreate && !planBlocked && (
                <ActionButton onClick={openCreate} data-label="elearn-create-wb-btn">
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t("elearnNewWhiteboard", { defaultValue: "New Whiteboard" })}</span>
                </ActionButton>
              )}
            </div>
          }
        />

        {planBlocked ? (
          <ELearnPlanGateBanner school={activeSchool} />
        ) : (
          <>
            <div className="flex flex-col gap-3 rounded-[24px] border border-md-outline-variant bg-md-surface-low p-4 sm:flex-row sm:items-center">
              <SearchInput
                value={search}
                onChange={setSearch}
                placeholder={t("elearnSearchBoards", { defaultValue: "Search whiteboards or join code..." })}
                className="flex-1 bg-md-surface-lowest"
              />
              <select
                value={accessFilter}
                onChange={(e) => setAccessFilter(e.target.value)}
                data-label="elearn-wb-access-filter"
                className="h-9 rounded-full border border-md-outline-variant bg-md-surface-lowest px-3 text-xs text-foreground focus:border-primary focus:outline-none"
              >
                <option value="">{t("allAccessModes", { defaultValue: "All Access Modes" })}</option>
                <option value="independent_open">{t("elearnModeIndependentOpen", { defaultValue: "Open School" })}</option>
                <option value="private_invited">{t("elearnModePrivateInvited", { defaultValue: "Private Invited" })}</option>
                <option value="group">{t("elearnModeSingleGroup", { defaultValue: "Single Group" })}</option>
                <option value="multi_group">{t("elearnModeMultiGroup", { defaultValue: "Multi-Group" })}</option>
              </select>
              <select
                value={deliveryFilter}
                onChange={(e) => setDeliveryFilter(e.target.value)}
                data-label="elearn-wb-delivery-filter"
                className="h-9 rounded-full border border-md-outline-variant bg-md-surface-lowest px-3 text-xs text-foreground focus:border-primary focus:outline-none"
              >
                <option value="">{t("allDeliveryModes", { defaultValue: "All Modes" })}</option>
                <option value="online">{t("elearnOnline", { defaultValue: "Online" })}</option>
                <option value="in_class">{t("elearnInClass", { defaultValue: "In-Class" })}</option>
              </select>
            </div>

            {loading ? (
              <CardGridSkeleton count={6} columns={3} />
            ) : boards.length === 0 ? (
              <EmptyState
                title={t("elearnNoWhiteboards", { defaultValue: "No whiteboards found" })}
                description={t("elearnNoWhiteboardsDesc", { defaultValue: "Create a whiteboard to start sketching and collaborating live." })}
                actionLabel={canCreate ? t("elearnNewWhiteboard", { defaultValue: "New Whiteboard" }) : undefined}
                onAction={canCreate ? openCreate : undefined}
              />
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {boards.map((wb) => {
                  const isOwnerOrStaff =
                    wb.host_user_id === user?.id || ["admin", "owner", "employee"].includes(role);
                  return (
                    <article
                      key={wb.id}
                      data-label={`whiteboard-card-${wb.id}`}
                      className="flex flex-col justify-between rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-md-primary-container text-md-on-primary-container">
                              <PenTool className="h-4 w-4" aria-hidden="true" />
                            </span>
                            <div>
                              <h3 className="font-display text-base font-bold text-foreground line-clamp-1">
                                {wb.title}
                              </h3>
                              <button
                                type="button"
                                onClick={() => copyCode(wb.join_code)}
                                className="inline-flex items-center gap-1 font-mono text-xs text-primary hover:underline"
                              >
                                <span>{wb.join_code}</span>
                                <Copy className="h-3 w-3" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                          <div className="flex flex-col items-end gap-1">
                            <StatusBadge tone={wb.delivery_mode === "in_class" ? "warning" : "info"}>
                              {wb.delivery_mode === "in_class"
                                ? t("elearnInClass", { defaultValue: "In-Class" })
                                : t("elearnOnline", { defaultValue: "Online" })}
                            </StatusBadge>
                            {wb.is_locked ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-amber-600">
                                <Lock className="h-3 w-3" /> {t("locked", { defaultValue: "Locked" })}
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600">
                                <Unlock className="h-3 w-3" /> {t("collaborative", { defaultValue: "Live Edit" })}
                              </span>
                            )}
                          </div>
                        </div>

                        {wb.description && (
                          <p className="line-clamp-2 text-xs text-muted">{wb.description}</p>
                        )}

                        <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                          <StatusBadge tone="neutral">{modeLabel(wb.access_mode)}</StatusBadge>
                          <span className="font-mono-num inline-flex items-center gap-1">
                            <Users className="h-3.5 w-3.5" aria-hidden="true" />
                            {wb.active_cursors ?? 0}/{wb.max_participants ?? 30}
                          </span>
                          <span>· {wb.elements_count ?? 0} {t("elearnObjects", { defaultValue: "items" })}</span>
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-md-outline-variant/60 pt-3">
                        <ActionButton
                          size="sm"
                          onClick={() => navigate(`/elearn/whiteboards/${wb.id}`)}
                          data-label={`open-whiteboard-${wb.id}`}
                        >
                          <span>{t("elearnOpenStudio", { defaultValue: "Open Board" })}</span>
                        </ActionButton>
                        {isOwnerOrStaff && (
                          <div className="flex items-center gap-1.5">
                            <ActionButton variant="secondary" size="xs" onClick={() => openEdit(wb)} data-label={`edit-whiteboard-${wb.id}`}>
                              {t("edit", { defaultValue: "Edit" })}
                            </ActionButton>
                            <ActionButton
                              variant="danger-subtle"
                              size="icon-sm"
                              onClick={() => handleDelete(wb)}
                              aria-label={t("delete", { defaultValue: "Delete" })}
                              tooltip={t("delete", { defaultValue: "Delete" })}
                              data-label={`delete-whiteboard-${wb.id}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            </ActionButton>
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </>
        )}
      </div>
    </SafeBoundary>
  );
}

export default ELearnWhiteboards;
