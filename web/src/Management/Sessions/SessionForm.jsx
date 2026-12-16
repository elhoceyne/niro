import { useEffect, useMemo, useState } from "react";
import { useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import moment from "moment/moment";
import { activeSchoolIdAtom } from "@/config/tenantAtoms.js";
import { SelectOption } from "@/Components/Dropdowns/SelectOption";
import { ActionButton, FieldError, FormErrorBanner } from "@/Components/Resilience";
import { useDepartments } from "@/hooks/useDepartments.js";
import { useCreateSession } from "@/hooks/useSessions.js";
import { useSchoolOptions } from "@/hooks/useSchoolOptions.js";
import { translateApiMessage } from "@/utils/i18nDynamic.js";
import { requiredString, validateSchema } from "@/utils/validation.js";

const CLASSROOM_OPTIONS = ["A1", "A2", "S1", "S2", "CC", "OPTIONAL"];

const EDUCATION_KEYS = {
  preschool: "levelEduPreschool",
  "primary school": "levelEduPrimary",
  "middle school": "levelEduMiddle",
  "high school": "levelEduHigh",
  "higher education": "levelEduHigher",
};

const SPECIALTY_KEYS = {
  ccst: "levelSpecCcst",
  es: "levelSpecEs",
  ts: "levelSpecTs",
  mathematics: "levelSpecMath",
  ccl: "levelSpecCcl",
  literature: "levelSpecLit",
  languages: "levelSpecLang",
  philosophy: "levelSpecPhil",
};

const GROUP_TYPE_KEYS = {
  normal: "groupTypeNormal",
  special: "groupTypeSpecial",
  individual: "groupTypeIndividual",
  revision: "groupTypeRevision",
};

function createSessionSchema(t) {
  return z.object({
    group_id: z.preprocess(
      (v) => (v == null ? "" : String(v)),
      requiredString(t("groupSingle")),
    ),
    repeating: z.enum(["weekly", "monthly", "once", "daily"], {
      message: t("sessionRepeatingRequired"),
    }),
    classroom: requiredString(t("classroomSingle")),
    starts_at: requiredString(t("sessionStartTime")),
    ends_at: requiredString(t("sessionEndTime")),
    session_category: z
      .enum(["paid", "recovery_teacher_absence", "free_extra", "early_reschedule"])
      .default("paid"),
    original_date: z.string().optional().default(""),
    notes: z.string().optional().default(""),
  });
}

function formatSlotWindow(startStr, endStr, language) {
  const locale = language?.startsWith("ar")
    ? "ar-DZ"
    : language?.startsWith("fr")
      ? "fr-FR"
      : "en-US";
  const start = moment(startStr);
  const end = moment(endStr);
  const startLabel = start.isValid()
    ? new Intl.DateTimeFormat(locale, {
        weekday: "long",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(start.toDate())
    : "—";
  const endLabel = end.isValid()
    ? new Intl.DateTimeFormat(locale, {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(end.toDate())
    : "—";
  return `${startLabel} - ${endLabel}`;
}

export function SessionForm({ selectedInfo, classroom, setForm, getSessions, defaultGroup }) {
  const { t, i18n } = useTranslation();
  const activeSchoolId = useAtomValue(activeSchoolIdAtom);
  const { departments } = useDepartments(activeSchoolId);
  const isManualSlot = !selectedInfo?.startStr || !selectedInfo?.endStr;

  const [repeating, setRepeating] = useState("");
  const [sessionCategory, setSessionCategory] = useState("paid");
  const [originalDate, setOriginalDate] = useState("");
  const [notes, setNotes] = useState("");
  const [roomDepartmentId, setRoomDepartmentId] = useState("");
  const [manualClassroom, setManualClassroom] = useState(classroom || "A1");
  const [manualDate, setManualDate] = useState(() => moment().format("YYYY-MM-DD"));
  const [manualStartTime, setManualStartTime] = useState("10:00");
  const [manualEndTime, setManualEndTime] = useState("11:30");
  const [group, setGroup] = useState(defaultGroup ?? {});
  const [clientErrors, setClientErrors] = useState({});
  const [formError, setFormError] = useState("");

  const sessionSchema = useMemo(() => createSessionSchema(t), [t]);

  const { groups: rawGroups } = useSchoolOptions(["groups"], { enabled: !defaultGroup });
  const groups = useMemo(
    () =>
      rawGroups.map((item) => {
        const typeKey = item.type
          ? GROUP_TYPE_KEYS[String(item.type).trim().toLowerCase()]
          : null;
        const eduKey = item.level?.education
          ? EDUCATION_KEYS[String(item.level.education).trim().toLowerCase()]
          : null;
        const specKey = item.level?.specialty
          ? SPECIALTY_KEYS[String(item.level.specialty).trim().toLowerCase()]
          : null;
        return {
          ...item,
          label: [
            item.name,
            item.teacher?.user?.firstname,
            item.module,
            typeKey ? t(typeKey) : item.type,
            eduKey ? t(eduKey) : item.level?.education,
            item.level?.year ? t("levelYearNum", { number: item.level.year }) : null,
            specKey ? t(specKey) : item.level?.specialty,
          ]
            .filter(Boolean)
            .join(" "),
        };
      }),
    [rawGroups, t],
  );

  const {
    dispatch,
    isPending,
    error: serverError,
    fieldErrors: serverFieldErrors,
    conflict,
    reset,
  } = useCreateSession(() => {
    setForm(false);
    getSessions?.();
  });

  useEffect(() => {
    if (defaultGroup) {
      setGroup(defaultGroup);
    } else {
      setGroup({});
    }
    setManualClassroom(classroom || "A1");
    setRoomDepartmentId("");
    setClientErrors({});
    setFormError("");
    reset();
  }, [defaultGroup, classroom, selectedInfo, reset]);

  const fieldErrors = Object.keys(clientErrors).length > 0 ? clientErrors : serverFieldErrors;
  const bannerError = formError || (!Object.keys(fieldErrors).length ? serverError : "");

  const clearFieldError = (field) => {
    setClientErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
    setFormError("");
  };

  const resolvedClassroom = isManualSlot ? manualClassroom : (classroom ?? "");
  const resolvedStartStr = isManualSlot
    ? (manualDate && manualStartTime ? `${manualDate}T${manualStartTime}:00` : "")
    : (selectedInfo?.startStr ?? "");
  const resolvedEndStr = isManualSlot
    ? (manualDate && manualEndTime ? `${manualDate}T${manualEndTime}:00` : "")
    : (selectedInfo?.endStr ?? "");

  const addEvent = async (event) => {
    event.preventDefault();
    if (isManualSlot && manualStartTime && manualEndTime && manualEndTime <= manualStartTime) {
      const msg = t("sessionEndAfterStart", { defaultValue: "End time must be after start time." });
      setClientErrors((prev) => ({ ...prev, ends_at: msg }));
      setFormError(msg);
      return;
    }

    const needsOriginalDate =
      sessionCategory === "recovery_teacher_absence" ||
      sessionCategory === "early_reschedule";
    const payload = {
      classroom: resolvedClassroom,
      starts_at: resolvedStartStr,
      ends_at: resolvedEndStr,
      repeating,
      group_id: group?.id ?? "",
      session_category: sessionCategory || "paid",
      original_date: needsOriginalDate ? (originalDate || undefined) : undefined,
      room_department_id: roomDepartmentId || undefined,
      notes: notes.trim() || undefined,
    };

    const validation = validateSchema(sessionSchema, payload);
    if (!validation.success) {
      setClientErrors(validation.fieldErrors);
      setFormError(validation.message);
      return;
    }

    setClientErrors({});
    setFormError("");
    await dispatch({
      groupId: group.id,
      sessionData: payload,
    });
  };

  return (
    <form onSubmit={addEvent} noValidate className="w-full space-y-4">
      <div className="flex items-center justify-between rounded-[20px] border border-md-outline-variant bg-md-surface-low px-4 py-3">
        <span className="text-xs font-medium text-muted">{t("sessionTimeSlot")}</span>
        <span className="font-mono-num text-sm font-semibold text-foreground">
          {formatSlotWindow(resolvedStartStr, resolvedEndStr, i18n.language)}
        </span>
      </div>

      {conflict ? (
        <div
          data-label="session-conflict-banner"
          role="alert"
          className="rounded-[20px] border border-danger/35 bg-danger/10 px-4 py-3 text-xs text-danger"
        >
          <div className="font-semibold">
            {t("sessionConflictTitle", { defaultValue: "Classroom Conflict Detected" })}
          </div>
          <div className="mt-1">
            {t("sessionConflictDetail", {
              classroom: conflict.classroom,
              group: conflict.group_name,
              department: conflict.department_name,
              defaultValue: `Room ${conflict.classroom} is already booked by ${conflict.group_name} (${conflict.department_name}).`,
            })}
          </div>
        </div>
      ) : (
        <FormErrorBanner message={translateApiMessage(bannerError)} className="w-full" />
      )}

      <div className="space-y-4">
        {isManualSlot && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="session-classroom"
                className="mb-1.5 block text-xs font-medium text-foreground"
              >
                {t("classroomSingle")}
              </label>
              <select
                id="session-classroom"
                data-label="session-classroom-select"
                value={manualClassroom}
                onChange={(e) => {
                  setManualClassroom(e.target.value);
                  clearFieldError("classroom");
                }}
                className="h-10 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3.5 text-sm text-foreground"
              >
                {CLASSROOM_OPTIONS.map((roomId) => (
                  <option key={roomId} value={roomId}>
                    {roomId === "OPTIONAL" ? t("classroomOptional") : roomId}
                  </option>
                ))}
              </select>
              <FieldError error={fieldErrors.classroom} />
            </div>
            <div>
              <label
                htmlFor="session-date"
                className="mb-1.5 block text-xs font-medium text-foreground"
              >
                {t("sessionDateLabel", { defaultValue: "Date" })}
              </label>
              <input
                id="session-date"
                data-label="session-date-input"
                type="date"
                value={manualDate}
                onChange={(e) => {
                  setManualDate(e.target.value);
                  clearFieldError("starts_at");
                }}
                className="h-10 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3.5 text-sm text-foreground"
              />
              <FieldError error={fieldErrors.starts_at} />
            </div>
            <div>
              <label
                htmlFor="session-start-time"
                className="mb-1.5 block text-xs font-medium text-foreground"
              >
                {t("sessionStartTime")}
              </label>
              <input
                id="session-start-time"
                data-label="session-start-time-input"
                type="time"
                value={manualStartTime}
                onChange={(e) => {
                  setManualStartTime(e.target.value);
                  clearFieldError("starts_at");
                }}
                className="h-10 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3.5 text-sm text-foreground"
              />
            </div>
            <div>
              <label
                htmlFor="session-end-time"
                className="mb-1.5 block text-xs font-medium text-foreground"
              >
                {t("sessionEndTime")}
              </label>
              <input
                id="session-end-time"
                data-label="session-end-time-input"
                type="time"
                value={manualEndTime}
                onChange={(e) => {
                  setManualEndTime(e.target.value);
                  clearFieldError("ends_at");
                }}
                className="h-10 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3.5 text-sm text-foreground"
              />
              <FieldError error={fieldErrors.ends_at} />
            </div>
          </div>
        )}

        {!defaultGroup && (
          <div>
            <label className="mb-1.5 block text-xs font-medium text-foreground">
              {t("groupSingle")}
            </label>
            <SelectOption
              dataLabel="session-group"
              placeholder={t("selectPlaceholder")}
              value={group}
              onChange={(option) => {
                setGroup(option);
                clearFieldError("group_id");
              }}
              data={groups}
            />
            <FieldError error={fieldErrors.group_id} />
          </div>
        )}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="session-repeating"
              className="mb-1.5 block text-xs font-medium text-foreground"
            >
              {t("sessionRepeating")}
            </label>
            <select
              id="session-repeating"
              data-label="session-repeating-select"
              className="h-10 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3.5 text-sm text-foreground transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              onChange={(e) => {
                setRepeating(e.target.value);
                clearFieldError("repeating");
              }}
              value={repeating}
            >
              <option value="">{t("sessionSelectType")}</option>
              <option value="weekly">{t("weekly")}</option>
              <option value="monthly">{t("monthly")}</option>
              <option value="once">{t("sessionOneTime")}</option>
            </select>
            <FieldError error={fieldErrors.repeating} />
          </div>
          <div>
            <label
              htmlFor="session-room-department"
              className="mb-1.5 block text-xs font-medium text-foreground"
            >
              {t("sessionRoomDepartmentLabel", { defaultValue: "Room Department (Optional)" })}
            </label>
            <select
              id="session-room-department"
              data-label="session-room-department-select"
              value={roomDepartmentId}
              onChange={(e) => setRoomDepartmentId(e.target.value)}
              className="h-10 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3.5 text-sm text-foreground transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              <option value="">
                {t("sessionRoomOwnDepartment", { defaultValue: "Group's Department" })}
              </option>
              {(Array.isArray(departments) ? departments : []).map((dept) => (
                <option key={dept.id} value={dept.id}>
                  {dept.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="session-category"
              className="mb-1.5 block text-xs font-medium text-foreground"
            >
              {t("sessionCategoryLabel", { defaultValue: "Session Category" })}
            </label>
            <select
              id="session-category"
              data-label="session-category-select"
              value={sessionCategory}
              onChange={(e) => {
                const nextCategory = e.target.value;
                setSessionCategory(nextCategory);
                if (nextCategory === "paid" || nextCategory === "free_extra") {
                  setOriginalDate("");
                }
              }}
              className="h-10 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3.5 text-sm text-foreground transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              <option value="paid">{t("sessionCatPaid", { defaultValue: "Paid Session (Regular)" })}</option>
              <option value="recovery_teacher_absence">{t("sessionCatRecovery", { defaultValue: "Recovery (Teacher Absence)" })}</option>
              <option value="free_extra">{t("sessionCatFreeExtra", { defaultValue: "Free Extra Session" })}</option>
              <option value="early_reschedule">{t("sessionCatEarly", { defaultValue: "Early Rescheduled Session" })}</option>
            </select>
          </div>
          {(sessionCategory === "recovery_teacher_absence" || sessionCategory === "early_reschedule") && (
            <div>
              <label
                htmlFor="session-original-date"
                className="mb-1.5 block text-xs font-medium text-foreground"
              >
                {t("sessionOriginalDate", { defaultValue: "Original Session Date" })}
              </label>
              <input
                id="session-original-date"
                data-label="session-original-date"
                type="date"
                value={originalDate}
                onChange={(e) => setOriginalDate(e.target.value)}
                className="h-10 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3.5 text-sm text-foreground"
              />
            </div>
          )}
        </div>

        <div>
          <label
            htmlFor="session-notes"
            className="mb-1.5 block text-xs font-medium text-foreground"
          >
            {t("notes", { defaultValue: "Notes" })}
          </label>
          <input
            id="session-notes"
            data-label="session-notes-input"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className="h-10 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3.5 text-sm text-foreground"
          />
        </div>
      </div>

      <div className="flex w-full justify-end pt-2">
        <ActionButton
          type="submit"
          data-label="session-submit-btn"
          loading={isPending}
          loadingText={t("sessionAdding")}
          className="w-full"
        >
          {t("sessionAddButton")}
        </ActionButton>
      </div>
    </form>
  );
}
