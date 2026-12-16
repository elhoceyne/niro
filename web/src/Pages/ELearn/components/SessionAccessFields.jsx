import React from "react";
import { useTranslation } from "react-i18next";

export function SessionAccessFields({
  accessMode,
  onAccessModeChange,
  deliveryMode,
  onDeliveryModeChange,
  maxParticipants,
  onMaxParticipantsChange,
  groupIds,
  onGroupIdsChange,
  invitedUserIds,
  onInvitedUserIdsChange,
  invitedEmailsText,
  onInvitedEmailsTextChange,
  groups = [],
  members = [],
  userSearch = "",
  onUserSearchChange,
}) {
  const { t } = useTranslation();

  const toggleGroup = (gid) => {
    if (accessMode === "group") {
      onGroupIdsChange([gid]);
      return;
    }
    const exists = groupIds.includes(gid);
    onGroupIdsChange(exists ? groupIds.filter((id) => id !== gid) : [...groupIds, gid]);
  };

  const toggleUser = (uid) => {
    const exists = invitedUserIds.includes(uid);
    onInvitedUserIdsChange(exists ? invitedUserIds.filter((id) => id !== uid) : [...invitedUserIds, uid]);
  };

  const filteredMembers = members.filter((m) => {
    const q = userSearch.trim().toLowerCase();
    if (!q) return true;
    const label = `${m.firstname || ""} ${m.lastname || ""} ${m.email || ""}`.toLowerCase();
    return label.includes(q);
  });

  const inputClass =
    "mt-1.5 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3.5 py-2 text-sm text-foreground focus:border-primary focus:ring-2 focus:ring-primary/20 focus:outline-none";

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label className="block text-xs font-medium text-foreground">
            {t("elearnAccessMode", { defaultValue: "Access Mode" })}
          </label>
          <select
            value={accessMode}
            onChange={(e) => {
              const mode = e.target.value;
              onAccessModeChange(mode);
              if (mode === "group" && groupIds.length > 1) {
                onGroupIdsChange([groupIds[0]]);
              }
            }}
            data-label="elearn-access-mode-select"
            className={inputClass}
          >
            <option value="independent_open">
              {t("elearnModeIndependentOpen", { defaultValue: "Open School Session (Limit)" })}
            </option>
            <option value="private_invited">
              {t("elearnModePrivateInvited", { defaultValue: "Private (Invited Only)" })}
            </option>
            <option value="group">
              {t("elearnModeSingleGroup", { defaultValue: "Single Group" })}
            </option>
            <option value="multi_group">
              {t("elearnModeMultiGroup", { defaultValue: "Multiple Groups" })}
            </option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-foreground">
            {t("elearnDeliveryMode", { defaultValue: "Delivery Mode" })}
          </label>
          <select
            value={deliveryMode}
            onChange={(e) => onDeliveryModeChange(e.target.value)}
            data-label="elearn-delivery-mode-select"
            className={inputClass}
          >
            <option value="online">{t("elearnOnline", { defaultValue: "Online" })}</option>
            <option value="in_class">{t("elearnInClass", { defaultValue: "In-Class Smart Board" })}</option>
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-foreground">
            {t("elearnMaxParticipants", { defaultValue: "Max Participants" })}
          </label>
          <input
            type="number"
            min={2}
            max={300}
            value={maxParticipants}
            onChange={(e) => onMaxParticipantsChange(e.target.value)}
            data-label="elearn-max-participants-input"
            className={inputClass}
          />
        </div>
      </div>

      {(accessMode === "group" || accessMode === "multi_group") && (
        <div className="space-y-2 rounded-2xl border border-md-outline-variant bg-md-surface-low p-3.5">
          <div className="text-xs font-semibold text-foreground">
            {accessMode === "group"
              ? t("elearnSelectGroup", { defaultValue: "Select Target Group" })
              : t("elearnSelectGroups", { defaultValue: "Select Target Groups" })}
          </div>
          {groups.length === 0 ? (
            <div className="text-xs text-muted">
              {t("noGroupsFound", { defaultValue: "No groups found for this school." })}
            </div>
          ) : (
            <div className="grid max-h-40 grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2">
              {groups.map((grp) => {
                const checked = groupIds.includes(grp.id);
                return (
                  <label
                    key={grp.id}
                    className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-2 text-xs transition-colors ${
                      checked
                        ? "border-primary bg-md-primary-container/40 font-semibold text-foreground"
                        : "border-md-outline-variant bg-md-surface-lowest text-muted hover:text-foreground"
                    }`}
                  >
                    <input
                      type={accessMode === "group" ? "radio" : "checkbox"}
                      name="elearn_group_select"
                      checked={checked}
                      onChange={() => toggleGroup(grp.id)}
                      data-label={`elearn-group-option-${grp.id}`}
                      className="accent-primary"
                    />
                    <span className="truncate">{grp.name}</span>
                  </label>
                );
              })}
            </div>
          )}
        </div>
      )}

      {accessMode === "private_invited" && (
        <div className="space-y-3 rounded-2xl border border-md-outline-variant bg-md-surface-low p-3.5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <span className="text-xs font-semibold text-foreground">
              {t("elearnInviteParticipants", { defaultValue: "Invite School Participants" })}
            </span>
            <input
              type="text"
              value={userSearch}
              onChange={(e) => onUserSearchChange?.(e.target.value)}
              placeholder={t("search", { defaultValue: "Search..." })}
              data-label="elearn-invite-user-search"
              className="h-8 rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 text-xs text-foreground focus:border-primary focus:outline-none"
            />
          </div>
          <div className="grid max-h-36 grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2">
            {filteredMembers.slice(0, 40).map((m) => {
              const uid = m.id;
              const checked = invitedUserIds.includes(uid);
              const name = [m.firstname, m.lastname].filter(Boolean).join(" ").trim() || m.email;
              return (
                <label
                  key={uid}
                  className={`flex cursor-pointer items-center gap-2 rounded-xl border px-3 py-1.5 text-xs ${
                    checked
                      ? "border-primary bg-md-primary-container/40 font-semibold text-foreground"
                      : "border-md-outline-variant bg-md-surface-lowest text-muted hover:text-foreground"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleUser(uid)}
                    data-label={`elearn-invite-user-${uid}`}
                    className="accent-primary"
                  />
                  <span className="truncate">{name}</span>
                  <span className="ms-auto shrink-0 text-[10px] uppercase text-muted">{m.role}</span>
                </label>
              );
            })}
          </div>
          <div>
            <label className="block text-[11px] font-medium text-muted">
              {t("elearnInviteEmailsHint", {
                defaultValue: "Additional Emails (comma-separated)",
              })}
            </label>
            <input
              type="text"
              value={invitedEmailsText}
              onChange={(e) => onInvitedEmailsTextChange(e.target.value)}
              placeholder="student1@example.com, guest@example.com"
              data-label="elearn-invite-emails-input"
              className={inputClass}
            />
          </div>
        </div>
      )}
    </div>
  );
}

export default SessionAccessFields;
