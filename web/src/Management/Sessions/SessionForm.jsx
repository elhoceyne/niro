import { useEffect, useMemo, useState } from "react";
import { z } from "zod";
import moment from "moment/moment";
import { SelectOption } from "@/Components/Dropdowns/SelectOption";
import { ActionButton, FieldError, FormErrorBanner } from "@/Components/Resilience";
import { useCreateSession } from "@/hooks/useSessions.js";
import { useSchoolOptions } from "@/hooks/useSchoolOptions.js";
import { requiredString, validateSchema } from "@/utils/validation.js";

const sessionSchema = z.object({
  group_id: z.preprocess(
    (v) => (v == null ? "" : String(v)),
    requiredString("Group"),
  ),
  repeating: z.enum(["weekly", "monthly", "once", "daily"], {
    message: "Repeating type is required",
  }),
  classroom: requiredString("Classroom"),
  starts_at: requiredString("Start time"),
  ends_at: requiredString("End time"),
});

export function SessionForm({ selectedInfo, classroom, setForm, getSessions, defaultGroup }) {
  const [repeating, setRepeating] = useState("");
  const [group, setGroup] = useState(defaultGroup ?? {});
  const [clientErrors, setClientErrors] = useState({});
  const [formError, setFormError] = useState("");

  const { groups: rawGroups } = useSchoolOptions(["groups"], { enabled: !defaultGroup });
  const groups = useMemo(
    () =>
      rawGroups.map((item) => ({
        ...item,
        label: [
          item.teacher?.user?.firstname,
          item.module,
          item.type,
          item.level?.education,
          item.level?.year,
          item.level?.specialty,
        ]
          .filter(Boolean)
          .join(" "),
      })),
    [rawGroups],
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
        <span className="text-xs font-medium text-muted">Time slot</span>
        <span className="font-mono-num text-sm font-semibold text-foreground">
          {moment(selectedInfo?.startStr).format("dddd HH:mm")}
          {" - "}
          {moment(selectedInfo?.endStr).format("HH:mm")}
        </span>
      </div>

      <FormErrorBanner message={bannerError} className="w-full" />

      <div className="space-y-4">
        {!defaultGroup && (
          <div>
            <label className="mb-1.5 block text-xs font-medium text-foreground">
              Group
            </label>
            <SelectOption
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
            Repeating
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
            <option value="">Select session type</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
            <option value="once">One-time</option>
          </select>
          <FieldError error={fieldErrors.repeating} />
        </div>
      </div>

      <div className="flex w-full justify-end pt-2">
        <ActionButton
          type="submit"
          loading={isPending}
          loadingText="Adding session..."
          className="w-full"
        >
          Add session
        </ActionButton>
      </div>
    </form>
  );
}
