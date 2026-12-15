import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import moment from "moment/moment";
import { SelectOption } from "@/Components/Dropdowns/SelectOption";
import { ActionButton, FieldError, FormErrorBanner } from "@/Components/Resilience";
import { useCreateSession } from "@/hooks/useSessions.js";
import { useSchoolOptions } from "@/hooks/useSchoolOptions.js";
import { translateApiMessage } from "@/utils/i18nDynamic.js";
import { requiredString, validateSchema } from "@/utils/validation.js";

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
  const [repeating, setRepeating] = useState("");
  const [sessionCategory, setSessionCategory] = useState("paid");
  const [originalDate, setOriginalDate] = useState("");
  const [notes, setNotes] = useState("");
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
    setClientErrors({});
    setFormError("");
    reset();
  }, [defaultGroup, reset]);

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

  const addEvent = async (event) => {
    event.preventDefault();
    const payload = {
      classroom: classroom ?? "",
      starts_at: selectedInfo?.startStr ?? "",
      ends_at: selectedInfo?.endStr ?? "",
      repeating,
      group_id: group?.id ?? "",
      session_category: sessionCategory || "paid",
      original_date: originalDate || undefined,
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
          {formatSlotWindow(selectedInfo?.startStr, selectedInfo?.endStr, i18n.language)}
        </span>
      </div>

      <FormErrorBanner message={translateApiMessage(bannerError)} className="w-full" />

      <div className="space-y-4">
        {!defaultGroup && (
          <div>
            <label className="mb-1.5 block text-xs font-medium text-foreground">
              {t("groupSingle")}
            </label>
            <SelectOption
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
        <div>
          <label
            htmlFor="session-repeating"
            className="mb-1.5 block text-xs font-medium text-foreground"
          >
            {t("sessionRepeating")}
          </label>
          <select
            id="session-repeating"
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
              onChange={(e) => setSessionCategory(e.target.value)}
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
