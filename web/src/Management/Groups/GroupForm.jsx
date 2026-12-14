import { useEffect, useMemo, useState } from "react";
import { z } from "zod";
import { ProgramEditing } from "@/Management/Sessions/ProgramEditing";
import { SelectOption } from "@/Components/Dropdowns/SelectOption";
import { ActionButton, FieldError, FormErrorBanner } from "@/Components/Resilience";
import { useGroupMutation } from "@/hooks/useGroups.js";
import { useSchoolOptions } from "@/hooks/useSchoolOptions.js";
import { requiredString, validateSchema } from "@/utils/validation.js";

const requiredInt = (label, min, max) =>
  z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? undefined : Number(v)),
    z
      .number({
        error: (issue) =>
          issue.input === undefined ? `${label} is required` : `${label} must be a number`,
      })
      .refine((n) => Number.isFinite(n), `${label} must be a number`)
      .refine((n) => Number.isInteger(n), `${label} must be a whole number`)
      .refine((n) => n >= min, `${label} must be at least ${min}`)
      .refine((n) => max === undefined || n <= max, `${label} must be at most ${max}`),
  );

const groupSchema = z.object({
  name: requiredString("Name"),
  annex: z.string().optional().default(""),
  teacher_id: z.preprocess(
    (v) => (v == null ? "" : String(v)),
    requiredString("Teacher"),
  ),
  module: requiredString("Module"),
  level_id: z.preprocess(
    (v) => (v == null ? "" : String(v)),
    requiredString("Level"),
  ),
  type: requiredString("Type"),
  percentage: requiredInt("Percentage", 0, 100),
  nb_session: requiredInt("Number of sessions", 1),
  capacity: requiredInt("Capacity", 0),
  price_per_month: requiredInt("Price per month", 0),
});

const INITIAL_FORM = {
  annex: "",
  name: "",
  module: "",
  modules: [],
  type: "",
  capacity: "",
  nb_session: "",
  teacher_id: "",
  level: {},
  price_per_month: "",
  percentage: 0,
};

const LABEL_CLASS = "mb-1.5 block text-xs font-medium text-muted";
const INPUT_CLASS =
  "w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3.5 py-2.5 text-sm text-foreground placeholder:text-placeholder transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";

export function GroupForm({
  action,
  data,
  getGroups,
  hide,
  levels: levelsProp,
  teachers: teachersProp,
}) {
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [steps, setSteps] = useState("1");
  const [group, setGroup] = useState({});
  const [clientErrors, setClientErrors] = useState({});
  const [formError, setFormError] = useState("");

  const needsLevels = !Array.isArray(levelsProp);
  const needsTeachers = !Array.isArray(teachersProp);
  const neededOnly = useMemo(
    () => [
      ...(needsLevels ? ["levels"] : []),
      ...(needsTeachers ? ["teachers"] : []),
    ],
    [needsLevels, needsTeachers],
  );

  const { levels: fetchedLevels, teachers: fetchedTeachers } = useSchoolOptions(
    neededOnly,
    { enabled: neededOnly.length > 0 },
  );

  const levels = useMemo(() => {
    const source = needsLevels ? fetchedLevels : levelsProp;
    return (source ?? []).map((item) => ({
      ...item,
      label:
        item.label ||
        [item.education, item.year, item.specialty].filter(Boolean).join(" "),
    }));
  }, [needsLevels, fetchedLevels, levelsProp]);

  const teachers = useMemo(() => {
    const source = needsTeachers ? fetchedTeachers : teachersProp;
    return (source ?? []).map((item) => ({
      ...item,
      label:
        item.label ||
        [item.user?.firstname, item.user?.lastname].filter(Boolean).join(" ") ||
        item.user?.firstname ||
        "",
    }));
  }, [needsTeachers, fetchedTeachers, teachersProp]);

  const {
    dispatch,
    isPending,
    error: serverError,
    fieldErrors: serverFieldErrors,
    reset,
  } = useGroupMutation((saved) => {
    setGroup(saved);
    setSteps("2");
    getGroups?.();
  });

  const fieldErrors =
    Object.keys(clientErrors).length > 0 ? clientErrors : serverFieldErrors;
  const bannerError =
    formError || (!Object.keys(fieldErrors).length ? serverError : "");

  const clearFieldError = (field) => {
    setClientErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
    setFormError("");
  };

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    clearFieldError(field);
  };

  useEffect(() => {
    if (action === "edit" && data) {
      const rawModules = data.teacher?.modules ?? "";
      const parsedModules = rawModules
        ? rawModules
            .split("|")
            .filter(Boolean)
            .map((m) => ({ id: m, label: m }))
        : data.module
          ? [{ id: data.module, label: data.module }]
          : [];

      setFormData({
        annex: data.annex ?? "",
        level: data.level ?? {},
        teacher_id: data.teacher_id ?? "",
        module: data.module ?? "",
        modules: parsedModules,
        type: data.type ?? "",
        nb_session: data.nb_session ?? "",
        capacity: data.capacity ?? "",
        price_per_month: data.price_per_month ?? "",
        name: data.name ?? "",
        percentage: data.percentage ?? 0,
      });
      setGroup(data);
    } else {
      setFormData(INITIAL_FORM);
      setGroup({});
    }
    setSteps("1");
    setClientErrors({});
    setFormError("");
    reset();
  }, [action, data, reset]);

  useEffect(() => {
    if (action !== "edit" || !data?.teacher_id || teachers.length === 0) return;
    const matchedTeacher = teachers.find(
      (t) => String(t.id) === String(data.teacher_id),
    );
    if (!matchedTeacher?.modules) return;
    const parsedModules = matchedTeacher.modules
      .split("|")
      .filter(Boolean)
      .map((m) => ({ id: m, label: m }));
    if (parsedModules.length > 0) {
      setFormData((prev) =>
        prev.modules.length <= 1 ? { ...prev, modules: parsedModules } : prev,
      );
    }
  }, [action, data?.teacher_id, teachers]);

  const submit = async (event) => {
    event.preventDefault();
    const payload = {
      capacity: formData.capacity,
      module: formData.module,
      teacher_id: formData.teacher_id,
      level_id: formData.level?.id ?? "",
      price_per_month: formData.price_per_month,
      nb_session: formData.nb_session,
      type: formData.type,
      annex: formData.annex,
      name: formData.name,
      percentage: formData.percentage,
    };

    const validation = validateSchema(groupSchema, payload);
    if (!validation.success) {
      setClientErrors(validation.fieldErrors);
      setFormError(validation.message);
      return;
    }

    setClientErrors({});
    setFormError("");
    await dispatch({
      id: action === "edit" ? group.id : null,
      groupData: validation.data,
    });
  };

  return (
    <>
      {steps === "1" ? (
        <form onSubmit={submit} noValidate className="w-full space-y-4">
          <FormErrorBanner message={bannerError} />
          <div className="flex w-full flex-col gap-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label htmlFor="group-name" className={LABEL_CLASS}>Name</label>
                <input
                  id="group-name"
                  type="text"
                  className={INPUT_CLASS}
                  onChange={(e) => handleInputChange("name", e.target.value)}
                  value={formData.name}
                  placeholder="Group name"
                />
                <FieldError error={fieldErrors.name} />
              </div>
              <div>
                <label htmlFor="group-annex" className={LABEL_CLASS}>Annex</label>
                <input
                  id="group-annex"
                  list="annexOptions"
                  className={INPUT_CLASS}
                  onChange={(e) => handleInputChange("annex", e.target.value)}
                  value={formData.annex}
                  placeholder="Select or type an annex"
                />
                <datalist id="annexOptions">
                  <option value="city center">Annex City Center</option>
                  <option value="street 500">Annex Street 500</option>
                </datalist>
                <FieldError error={fieldErrors.annex} />
              </div>
              <div>
                <label className={LABEL_CLASS}>Teacher</label>
                <SelectOption
                  dataLabel="group-teacher"
                  value={formData.teacher_id}
                  onChange={(option) => {
                    handleInputChange("teacher_id", option.id ?? "");
                    if (option.percentage !== undefined) {
                      handleInputChange("percentage", option.percentage);
                    }
                    const nextModules = option.modules
                      ? option.modules
                          .split("|")
                          .filter(Boolean)
                          .map((m) => ({ id: m, label: m }))
                      : [];
                    handleInputChange("modules", nextModules);
                    if (!nextModules.some((m) => m.id === formData.module)) {
                      handleInputChange("module", "");
                    }
                  }}
                  data={teachers}
                />
                <FieldError error={fieldErrors.teacher_id} />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className={LABEL_CLASS}>Module</label>
                <SelectOption
                  dataLabel="group-module"
                  value={formData.module}
                  onChange={(option) => handleInputChange("module", option.id ?? "")}
                  data={formData.modules}
                />
                <FieldError error={fieldErrors.module} />
              </div>
              <div>
                <label className={LABEL_CLASS}>Level</label>
                <SelectOption
                  dataLabel="group-level"
                  value={formData.level}
                  onChange={(option) => {
                    handleInputChange("level", option);
                    clearFieldError("level_id");
                  }}
                  data={levels}
                />
                <FieldError error={fieldErrors.level_id} />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label htmlFor="group-type" className={LABEL_CLASS}>Type</label>
                <select
                  id="group-type"
                  className={INPUT_CLASS}
                  onChange={(e) => handleInputChange("type", e.target.value)}
                  value={formData.type}
                >
                  <option value="" disabled>Select a type</option>
                  <option value="normal">Normal</option>
                  <option value="special">Special</option>
                  <option value="individual">Individual</option>
                  <option value="revision">Revision</option>
                </select>
                <FieldError error={fieldErrors.type} />
              </div>
              <div>
                <label htmlFor="group-percentage" className={LABEL_CLASS}>Percentage</label>
                <input
                  id="group-percentage"
                  type="number"
                  onWheel={(e) => e.target.blur()}
                  className={INPUT_CLASS}
                  onChange={(e) => handleInputChange("percentage", e.target.value)}
                  value={formData.percentage}
                  placeholder="Percentage"
                />
                <FieldError error={fieldErrors.percentage} />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label htmlFor="group-nb-session" className={LABEL_CLASS}>Number of sessions</label>
                <input
                  id="group-nb-session"
                  type="number"
                  onWheel={(e) => e.target.blur()}
                  className={INPUT_CLASS}
                  onChange={(e) => handleInputChange("nb_session", e.target.value)}
                  value={formData.nb_session}
                  placeholder="Sessions"
                />
                <FieldError error={fieldErrors.nb_session} />
              </div>
              <div>
                <label htmlFor="group-capacity" className={LABEL_CLASS}>Capacity</label>
                <input
                  id="group-capacity"
                  type="number"
                  onWheel={(e) => e.target.blur()}
                  className={INPUT_CLASS}
                  onChange={(e) => handleInputChange("capacity", e.target.value)}
                  value={formData.capacity}
                  placeholder="Capacity"
                />
                <FieldError error={fieldErrors.capacity} />
              </div>
              <div>
                <label htmlFor="group-price" className={LABEL_CLASS}>Price per month</label>
                <input
                  id="group-price"
                  type="number"
                  onWheel={(e) => e.target.blur()}
                  className={INPUT_CLASS}
                  onChange={(e) => handleInputChange("price_per_month", e.target.value)}
                  value={formData.price_per_month}
                  placeholder="Price"
                />
                <FieldError error={fieldErrors.price_per_month} />
              </div>
            </div>
          </div>

          <div className="flex w-full justify-end pt-2">
            <ActionButton
              type="submit"
              dataLabel="group-next"
              loading={isPending}
              loadingText="Saving..."
              className="w-full"
            >
              Next
            </ActionButton>
          </div>
        </form>
      ) : (
        <div className="w-full space-y-4">
          <div className="flex w-full justify-end">
            <ActionButton
              type="button"
              dataLabel="group-save"
              onClick={() => {
                getGroups?.();
                hide();
              }}
              className="w-full"
            >
              Save
            </ActionButton>
          </div>
          <ProgramEditing defaultGroup={group} />
        </div>
      )}
    </>
  );
}
