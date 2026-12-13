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
    <div className="flex-auto p-4 min-w-96">
      <form onSubmit={addEvent} noValidate>
        <div className="flex flex-wrap gap-3">
          <h6 className="text-foreground uppercase font-semibold">
            {moment(selectedInfo?.startStr).format("dddd HH:mm")}
            {" - "}
            {moment(selectedInfo?.endStr).format("HH:mm")}
          </h6>
          <FormErrorBanner message={bannerError} className="w-full" />
          <div className="w-full my-2">
            {!defaultGroup && (
              <div className="w-full mb-3">
                <label className="block uppercase text-foreground font-bold mb-1">Group</label>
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
            <div className="w-full my-2">
              <label className="block uppercase text-foreground font-bold">repeating</label>
              <select
                className="p-2 my-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
                onChange={(e) => {
                  setRepeating(e.target.value);
                  clearFieldError("repeating");
                }}
                value={repeating}
              >
                <option value="">Select Session Type</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="once">One-time</option>
              </select>
              <FieldError error={fieldErrors.repeating} />
            </div>
          </div>
        </div>
        <div className="flex justify-center w-full my-4">
          <ActionButton
            type="submit"
            loading={isPending}
            loadingText="Adding session..."
            className="w-full uppercase font-bold"
          >
            Add Session
          </ActionButton>
        </div>
      </form>
    </div>
  );
}
