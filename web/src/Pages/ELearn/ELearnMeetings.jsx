import React, { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";
import {
  Copy,
  KeyRound,
  PenTool,
  Plus,
  Trash2,
  Users,
  Video,
} from "lucide-react";
import { activeSchoolIdAtom, schoolsAtom } from "@/config/tenantAtoms.js";
import { userAtom } from "@/Components/Atoms/AuthAtoms";
import { extractApiErrors } from "@/config/axios.js";
import {
  createMeeting,
  deleteMeeting,
  isELearnPlanBlockedError,
  joinMeetingByCode,
  listMeetings,
  updateMeeting,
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

export function ELearnMeetings() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const user = useAtomValue(userAtom);
  const activeSchoolId = useAtomValue(activeSchoolIdAtom);
  const schools = useAtomValue(schoolsAtom);
  const activeSchool = schools?.find((s) => String(s.id) === String(activeSchoolId)) || schools?.[0] || null;
  const role = user?.role || window.localStorage.getItem("role") || "";
  const canCreate = ["admin", "owner", "employee", "teacher"].includes(role);

  const [meetings, setMeetings] = useState([]);
  const [groups, setGroups] = useState([]);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [planBlocked, setPlanBlocked] = useState(false);
  const [search, setSearch] = useState("");
  const [accessFilter, setAccessFilter] = useState("");
  const [joinCode, setJoinCode] = useState("");
  const [joining, setJoining] = useState(false);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingMeeting, setEditingMeeting] = useState(null);
  const [saving, setSaving] = useState(false);
  const [userSearch, setUserSearch] = useState("");
  const [form, setForm] = useState({
    title: "",
    description: "",
    access_mode: "independent_open",
    delivery_mode: "online",
    room_mode: "interactive",
    max_participants: "25",
    auto_create_whiteboard: true,
    group_ids: [],
    invited_user_ids: [],
    invited_emails_text: "",
  });

  const loadMeetings = useCallback(async () => {
    setLoading(true);
    setPlanBlocked(false);
    try {
      const res = await listMeetings({
        search: search || undefined,
        access_mode: accessFilter || undefined,
      });
      setMeetings(res?.data || []);
    } catch (err) {
      if (isELearnPlanBlockedError(err)) {
        setPlanBlocked(true);
      } else {
        notifyError(extractApiErrors(err).message);
      }
    } finally {
      setLoading(false);
    }
  }, [search, accessFilter]);

  useEffect(() => {
    loadMeetings();
  }, [loadMeetings, activeSchoolId]);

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
    setEditingMeeting(null);
    setUserSearch("");
    setForm({
      title: "",
      description: "",
      access_mode: "independent_open",
      delivery_mode: "online",
      room_mode: "interactive",
      max_participants: "25",
      auto_create_whiteboard: true,
      group_ids: [],
      invited_user_ids: [],
      invited_emails_text: "",
    });
    setDialogOpen(true);
  };

  const openEdit = (mt) => {
    setEditingMeeting(mt);
    setUserSearch("");
    setForm({
      title: mt.title || "",
      description: mt.description || "",
      access_mode: mt.access_mode || "independent_open",
      delivery_mode: mt.delivery_mode || "online",
      room_mode: mt.room_mode || "interactive",
      max_participants: String(mt.max_participants ?? 25),
      auto_create_whiteboard: Boolean(mt.whiteboard_id),
      group_ids: (mt.session_groups || []).map((g) => g.group_id).filter(Boolean),
      invited_user_ids: (mt.invites || []).map((i) => i.user_id).filter(Boolean),
      invited_emails_text: (mt.invites || [])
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
        room_mode: form.room_mode,
        max_participants: Math.max(2, Number(form.max_participants) || 25),
        group_ids: form.group_ids,
        invited_user_ids: form.invited_user_ids,
        invited_emails: invitedEmails,
        ...(editingMeeting ? {} : { auto_create_whiteboard: Boolean(form.auto_create_whiteboard) }),
      };

      if (editingMeeting) {
        await updateMeeting(editingMeeting.id, payload);
        notifySuccess(t("elearnMeetingUpdated", { defaultValue: "Meeting updated." }));
      } else {
        const res = await createMeeting(payload);
        notifySuccess(t("elearnMeetingCreated", { defaultValue: "Meeting room ready." }));
        setDialogOpen(false);
        if (res?.meeting?.id) {
          navigate(`/elearn/meetings/${res.meeting.id}`);
          return;
        }
      }
      setDialogOpen(false);
      await loadMeetings();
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
      const res = await joinMeetingByCode(joinCode);
      if (res?.meeting?.id) {
        navigate(`/elearn/meetings/${res.meeting.id}`);
      }
    } catch (err) {
      notifyError(extractApiErrors(err).message);
    } finally {
      setJoining(false);
    }
  };

  const handleDelete = async (mt) => {
    const ok = await confirmAction({
      title: t("deleteConfirmTitle", { defaultValue: "Delete meeting?" }),
      text: mt.title,
      confirmText: t("delete", { defaultValue: "Delete" }),
      confirmTone: "danger",
    });
    if (!ok) return;
    try {
      await deleteMeeting(mt.id);
      notifySuccess(t("deleted", { defaultValue: "Deleted successfully." }));
      loadMeetings();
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

  return (
    <SafeBoundary variant="section" title={t("elearnMeetings", { defaultValue: "WebRTC Video Meetings" })}>
      <div data-label="elearn-meetings-page" className="space-y-6">
        <Dialog
          open={dialogOpen}
          onClose={() => setDialogOpen(false)}
          size="lg"
          dataLabel="elearn-mt-dialog"
          title={
            editingMeeting
              ? t("elearnEditMeeting", { defaultValue: "Edit Video Conference" })
              : t("elearnNewMeeting", { defaultValue: "New WebRTC Video Meeting" })
          }
          subtitle={t("elearnMeetingDialogSub", {
            defaultValue: "Google Meet-style WebRTC video/audio/screen-share room with optional linked whiteboard.",
          })}
        >
          <form onSubmit={handleSave} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-foreground">
                  {t("title", { defaultValue: "Title" })} <span className="text-danger">*</span>
                </label>
                <input
                  type="text"
                  value={form.title}
                  onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                  placeholder={t("elearnMeetingTitlePlaceholder", { defaultValue: "e.g. Live Physics Q&A" })}
                  data-label="elearn-mt-title-input"
                  className="mt-1.5 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3.5 py-2 text-sm text-foreground focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-foreground">
                  {t("elearnRoomMode", { defaultValue: "Room Mode" })}
                </label>
                <select
                  value={form.room_mode}
                  onChange={(e) => setForm((p) => ({ ...p, room_mode: e.target.value }))}
                  data-label="elearn-mt-room-mode-select"
                  className="mt-1.5 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3.5 py-2 text-sm text-foreground focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none"
                >
                  <option value="interactive">{t("elearnModeInteractive", { defaultValue: "Interactive Class (All Cams/Mics)" })}</option>
                  <option value="broadcast">{t("elearnModeBroadcast", { defaultValue: "Lecture Broadcast (Low Bandwidth)" })}</option>
                </select>
              </div>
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

            {!editingMeeting && (
              <label className="flex cursor-pointer items-center gap-2.5 rounded-2xl border border-md-outline-variant bg-md-surface-low px-3.5 py-2.5 text-xs">
                <input
                  type="checkbox"
                  checked={form.auto_create_whiteboard}
                  onChange={(e) => setForm((p) => ({ ...p, auto_create_whiteboard: e.target.checked }))}
                  data-label="elearn-mt-auto-wb-checkbox"
                  className="accent-primary"
                />
                <span className="font-medium text-foreground">
                  {t("elearnAttachWhiteboard", {
                    defaultValue: "Attach a live collaborative whiteboard inside this conference room",
                  })}
                </span>
              </label>
            )}

            <div className="flex justify-end gap-2 border-t border-md-outline-variant pt-4">
              <ActionButton variant="secondary" type="button" onClick={() => setDialogOpen(false)}>
                {t("cancel", { defaultValue: "Cancel" })}
              </ActionButton>
              <ActionButton type="submit" loading={saving} data-label="elearn-mt-submit-btn">
                {editingMeeting ? t("saveChanges", { defaultValue: "Save Changes" }) : t("elearnStartMeeting", { defaultValue: "Create & Join Room" })}
              </ActionButton>
            </div>
          </form>
        </Dialog>

        <SectionHeader
          title={t("elearnMeetings", { defaultValue: "WebRTC Video Meetings" })}
          subtitle={t("elearnMeetingsSub", {
            defaultValue: "Peer-to-peer WebRTC classrooms with screen sharing, chat, host moderation, and shared whiteboard.",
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
                      placeholder={t("elearnJoinMeetingCode", { defaultValue: "MT Code..." })}
                      data-label="elearn-mt-join-code-input"
                      className="h-9 w-36 rounded-full border border-md-outline-variant bg-md-surface-lowest ps-8 pe-3 font-mono text-xs uppercase text-foreground focus:border-primary focus:outline-none"
                    />
                  </div>
                  <ActionButton variant="secondary" size="sm" type="submit" loading={joining} data-label="elearn-mt-join-submit">
                    {t("join", { defaultValue: "Join" })}
                  </ActionButton>
                </form>
              )}
              {canCreate && !planBlocked && (
                <ActionButton onClick={openCreate} data-label="elearn-create-mt-btn">
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t("elearnNewMeeting", { defaultValue: "New Meeting" })}</span>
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
                placeholder={t("elearnSearchMeetings", { defaultValue: "Search meetings or room code..." })}
                className="flex-1 bg-md-surface-lowest"
              />
              <select
                value={accessFilter}
                onChange={(e) => setAccessFilter(e.target.value)}
                data-label="elearn-mt-access-filter"
                className="h-9 rounded-full border border-md-outline-variant bg-md-surface-lowest px-3 text-xs text-foreground focus:border-primary focus:outline-none"
              >
                <option value="">{t("allAccessModes", { defaultValue: "All Access Modes" })}</option>
                <option value="independent_open">{t("elearnModeIndependentOpen", { defaultValue: "Open School" })}</option>
                <option value="private_invited">{t("elearnModePrivateInvited", { defaultValue: "Private Invited" })}</option>
                <option value="group">{t("elearnModeSingleGroup", { defaultValue: "Single Group" })}</option>
                <option value="multi_group">{t("elearnModeMultiGroup", { defaultValue: "Multi-Group" })}</option>
              </select>
            </div>

            {loading ? (
              <CardGridSkeleton count={6} columns={3} />
            ) : meetings.length === 0 ? (
              <EmptyState
                title={t("elearnNoMeetings", { defaultValue: "No meetings found" })}
                description={t("elearnNoMeetingsDesc", { defaultValue: "Create an instant WebRTC classroom or schedule one for your groups." })}
                actionLabel={canCreate ? t("elearnNewMeeting", { defaultValue: "New Meeting" }) : undefined}
                onAction={canCreate ? openCreate : undefined}
              />
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {meetings.map((mt) => {
                  const isOwnerOrStaff =
                    mt.host_user_id === user?.id || ["admin", "owner", "employee"].includes(role);
                  return (
                    <article
                      key={mt.id}
                      data-label={`meeting-card-${mt.id}`}
                      className="flex flex-col justify-between rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5"
                    >
                      <div className="space-y-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
                              <Video className="h-4 w-4" aria-hidden="true" />
                            </span>
                            <div>
                              <h3 className="font-display text-base font-bold text-foreground line-clamp-1">
                                {mt.title}
                              </h3>
                              <button
                                type="button"
                                onClick={() => copyCode(mt.join_code)}
                                className="inline-flex items-center gap-1 font-mono text-xs text-primary hover:underline"
                              >
                                <span>{mt.join_code}</span>
                                <Copy className="h-3 w-3" aria-hidden="true" />
                              </button>
                            </div>
                          </div>
                          <StatusBadge tone={mt.status === "live" ? "success" : mt.status === "ended" ? "neutral" : "info"}>
                            {mt.status}
                          </StatusBadge>
                        </div>

                        {mt.description && (
                          <p className="line-clamp-2 text-xs text-muted">{mt.description}</p>
                        )}

                        <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                          <span className="font-mono-num inline-flex items-center gap-1">
                            <Users className="h-3.5 w-3.5" aria-hidden="true" />
                            {mt.active_participants_count ?? 0}/{mt.max_participants}
                          </span>
                          {mt.whiteboard_id && (
                            <span className="inline-flex items-center gap-1 text-primary">
                              <PenTool className="h-3 w-3" aria-hidden="true" />
                              {t("whiteboard", { defaultValue: "Whiteboard" })}
                            </span>
                          )}
                          <span>· {mt.room_mode === "broadcast" ? "Broadcast" : "Interactive"}</span>
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-md-outline-variant/60 pt-3">
                        <ActionButton
                          size="sm"
                          disabled={mt.status === "ended"}
                          onClick={() => navigate(`/elearn/meetings/${mt.id}`)}
                          data-label={`join-meeting-${mt.id}`}
                        >
                          <span>{t("elearnJoinRoom", { defaultValue: "Join Meeting" })}</span>
                        </ActionButton>
                        {isOwnerOrStaff && (
                          <div className="flex items-center gap-1.5">
                            <ActionButton variant="secondary" size="xs" onClick={() => openEdit(mt)} data-label={`edit-meeting-${mt.id}`}>
                              {t("edit", { defaultValue: "Edit" })}
                            </ActionButton>
                            <ActionButton
                              variant="danger-subtle"
                              size="icon-sm"
                              onClick={() => handleDelete(mt)}
                              aria-label={t("delete", { defaultValue: "Delete" })}
                              tooltip={t("delete", { defaultValue: "Delete" })}
                              data-label={`delete-meeting-${mt.id}`}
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

export default ELearnMeetings;
