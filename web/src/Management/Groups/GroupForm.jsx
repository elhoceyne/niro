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
        <form onSubmit={submit} noValidate className="px-4 w-full">
          <FormErrorBanner message={bannerError} className="mb-4" />
          <div className="flex w-full flex-wrap gap-4">
            <div className="flex flex-col md:flex-row gap-4 w-full">
              <div className="w-full md:w-1/3">
                <label htmlFor="group-name" className="block uppercase text-foreground font-bold mb-2">Name</label>
                <input
                  id="group-name"
                  type="text"
                  className="w-full p-2 text-foreground placeholder-placeholder bg-canvas rounded-lg shadow focus:outline-none focus:ring"
                  onChange={(e) => handleInputChange("name", e.target.value)}
                  value={formData.name}
                  placeholder="Group name"
                />
                <FieldError error={fieldErrors.name} />
              </div>
              <div className="w-full md:w-1/3">
                <label htmlFor="group-annex" className="block uppercase text-foreground font-bold mb-2">Annex</label>
                <input
                  id="group-annex"
                  list="annexOptions"
                  className="w-full p-2 text-foreground placeholder-placeholder bg-canvas rounded-lg shadow focus:outline-none focus:ring"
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
              <div className="w-full md:w-1/3">
                <label className="block uppercase text-foreground font-bold mb-2">Teachers</label>
                <SelectOption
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

            <div className="flex flex-col md:flex-row gap-4 w-full">
              <div className="w-full md:w-1/2">
                <label className="block uppercase text-foreground font-bold mb-2">Module</label>
                <SelectOption
                  value={formData.module}
                  onChange={(option) => handleInputChange("module", option.id ?? "")}
                  data={formData.modules}
                />
                <FieldError error={fieldErrors.module} />
              </div>
              <div className="w-full md:w-1/2">
                <label className="block uppercase text-foreground font-bold mb-2">Level</label>
                <SelectOption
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

            <div className="flex flex-col md:flex-row gap-4 w-full">
              <div className="w-full md:w-1/2">
                <label htmlFor="group-type" className="block uppercase text-foreground font-bold mb-2">Type</label>
                <select
                  id="group-type"
                  className="w-full p-2 text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring"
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
              <div className="w-full md:w-1/2">
                <label htmlFor="group-percentage" className="block uppercase text-foreground font-bold mb-2">Percentage</label>
                <input
                  id="group-percentage"
                  type="number"
                  onWheel={(e) => e.target.blur()}
                  className="w-full p-2 text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring"
                  onChange={(e) => handleInputChange("percentage", e.target.value)}
                  value={formData.percentage}
                  placeholder="Percentage"
                />
                <FieldError error={fieldErrors.percentage} />
              </div>
            </div>

            <div className="flex flex-col md:flex-row gap-4 w-full">
              <div className="w-full md:w-1/3">
                <label htmlFor="group-nb-session" className="block uppercase text-foreground font-bold mb-2">Number of Sessions</label>
                <input
                  id="group-nb-session"
                  type="number"
                  onWheel={(e) => e.target.blur()}
                  className="w-full p-2 text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring"
                  onChange={(e) => handleInputChange("nb_session", e.target.value)}
                  value={formData.nb_session}
                  placeholder="Sessions"
                />
                <FieldError error={fieldErrors.nb_session} />
              </div>
              <div className="w-full md:w-1/3">
                <label htmlFor="group-capacity" className="block uppercase text-foreground font-bold mb-2">Capacity</label>
                <input
                  id="group-capacity"
                  type="number"
                  onWheel={(e) => e.target.blur()}
                  className="w-full p-2 text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring"
                  onChange={(e) => handleInputChange("capacity", e.target.value)}
                  value={formData.capacity}
                  placeholder="Capacity"
                />
                <FieldError error={fieldErrors.capacity} />
              </div>
              <div className="w-full md:w-1/3">
                <label htmlFor="group-price" className="block uppercase text-foreground font-bold mb-2">Price Per Month</label>
                <input
                  id="group-price"
                  type="number"
                  onWheel={(e) => e.target.blur()}
                  className="w-full p-2 text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring"
                  onChange={(e) => handleInputChange("price_per_month", e.target.value)}
                  value={formData.price_per_month}
                  placeholder="Price"
                />
                <FieldError error={fieldErrors.price_per_month} />
              </div>
            </div>
          </div>

          <div className="w-full flex justify-center mt-4">
            <ActionButton
              type="submit"
              loading={isPending}
              loadingText="Saving..."
              className="w-full font-bold uppercase"
            >
              Next
            </ActionButton>
          </div>
        </form>
      ) : (
        <div className="w-full p-4">
          <div className="flex justify-center w-full my-2">
            <ActionButton
              type="button"
              onClick={() => {
                getGroups?.();
                hide();
              }}
              className="w-full font-bold uppercase"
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
