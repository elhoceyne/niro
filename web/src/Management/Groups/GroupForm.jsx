import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { ProgramEditing } from "@/Management/Sessions/ProgramEditing";
import { SelectOption } from "@/Components/Dropdowns/SelectOption";
import { ActionButton, FieldError, FormErrorBanner } from "@/Components/Resilience";
import { useGroupMutation } from "@/hooks/useGroups.js";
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

function createGroupSchema(t) {
  const requiredInt = (label, min, max) =>
    z.preprocess(
      (v) => (v === "" || v === null || v === undefined ? undefined : Number(v)),
      z
        .number({
          error: (issue) =>
            issue.input === undefined
              ? t("valFieldRequired", { field: label })
              : t("valFieldMustBeNumber", { field: label }),
        })
        .refine((n) => Number.isFinite(n), t("valFieldMustBeNumber", { field: label }))
        .refine((n) => Number.isInteger(n), t("valFieldMustBeWholeNumber", { field: label }))
        .refine((n) => n >= min, t("valFieldMin", { field: label, min }))
        .refine(
          (n) => max === undefined || n <= max,
          t("valFieldMax", { field: label, max }),
        ),
    );

  return z.object({
    name: requiredString(t("colName")),
    annex: z.string().optional().default(""),
    teacher_id: z.preprocess(
      (v) => (v == null ? "" : String(v)),
      requiredString(t("roleTeacher")),
    ),
    module: requiredString(t("groupModule")),
    level_id: z.preprocess(
      (v) => (v == null ? "" : String(v)),
      requiredString(t("level")),
    ),
    type: requiredString(t("groupType")),
    percentage: requiredInt(t("groupPercentage"), 0, 100),
    nb_session: requiredInt(t("groupNbSessions"), 1),
    capacity: requiredInt(t("groupCapacity"), 0),
    price_per_month: requiredInt(t("groupPricePerMonth"), 0),
  });
}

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
  const { t } = useTranslation();
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [steps, setSteps] = useState("1");
  const [group, setGroup] = useState({});
  const [clientErrors, setClientErrors] = useState({});
  const [formError, setFormError] = useState("");

  const groupSchema = useMemo(() => createGroupSchema(t), [t]);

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
    return (source ?? []).map((item) => {
      const eduKey = item.education
        ? EDUCATION_KEYS[String(item.education).trim().toLowerCase()]
        : null;
      const specKey = item.specialty
        ? SPECIALTY_KEYS[String(item.specialty).trim().toLowerCase()]
        : null;
      const edu = eduKey ? t(eduKey) : item.education;
      const year = item.year ? t("levelYearNum", { number: item.year }) : null;
      const spec = specKey ? t(specKey) : item.specialty;
      return {
        ...item,
        label: item.label || [edu, year, spec].filter(Boolean).join(" "),
      };
    });
  }, [needsLevels, fetchedLevels, levelsProp, t]);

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
      (teacher) => String(teacher.id) === String(data.teacher_id),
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
          <FormErrorBanner message={translateApiMessage(bannerError)} />
          <div className="flex w-full flex-col gap-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label htmlFor="group-name" className={LABEL_CLASS}>
                  {t("colName")}
                </label>
                <input
                  id="group-name"
                  type="text"
                  className={INPUT_CLASS}
                  onChange={(e) => handleInputChange("name", e.target.value)}
                  value={formData.name}
                  placeholder={t("groupNamePlaceholder")}
                />
                <FieldError error={fieldErrors.name} />
              </div>
              <div>
                <label htmlFor="group-annex" className={LABEL_CLASS}>
                  {t("groupAnnex")}
                </label>
                <input
                  id="group-annex"
                  list="annexOptions"
                  className={INPUT_CLASS}
                  onChange={(e) => handleInputChange("annex", e.target.value)}
                  value={formData.annex}
                  placeholder={t("groupAnnexPlaceholder")}
                />
                <datalist id="annexOptions">
                  <option value="city center">{t("groupAnnexCityCenter")}</option>
                  <option value="street 500">{t("groupAnnexStreet500")}</option>
                </datalist>
                <FieldError error={fieldErrors.annex} />
              </div>
              <div>
                <label className={LABEL_CLASS}>{t("roleTeacher")}</label>
                <SelectOption
                  dataLabel="group-teacher"
                  placeholder={t("selectPlaceholder")}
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
                <label className={LABEL_CLASS}>{t("groupModule")}</label>
                <SelectOption
                  dataLabel="group-module"
                  placeholder={t("selectPlaceholder")}
                  value={formData.module}
                  onChange={(option) => handleInputChange("module", option.id ?? "")}
                  data={formData.modules}
                />
                <FieldError error={fieldErrors.module} />
              </div>
              <div>
                <label className={LABEL_CLASS}>{t("level")}</label>
                <SelectOption
                  dataLabel="group-level"
                  placeholder={t("selectPlaceholder")}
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
                <label htmlFor="group-type" className={LABEL_CLASS}>
                  {t("groupType")}
                </label>
                <select
                  id="group-type"
                  className={INPUT_CLASS}
                  onChange={(e) => handleInputChange("type", e.target.value)}
                  value={formData.type}
                >
                  <option value="" disabled>
                    {t("groupSelectType")}
                  </option>
                  <option value="normal">{t("groupTypeNormal")}</option>
                  <option value="special">{t("groupTypeSpecial")}</option>
                  <option value="individual">{t("groupTypeIndividual")}</option>
                  <option value="revision">{t("groupTypeRevision")}</option>
                </select>
                <FieldError error={fieldErrors.type} />
              </div>
              <div>
                <label htmlFor="group-percentage" className={LABEL_CLASS}>
                  {t("groupPercentage")}
                </label>
                <input
                  id="group-percentage"
                  type="number"
                  onWheel={(e) => e.target.blur()}
                  className={INPUT_CLASS}
                  onChange={(e) => handleInputChange("percentage", e.target.value)}
                  value={formData.percentage}
                  placeholder={t("groupPercentage")}
                />
                <FieldError error={fieldErrors.percentage} />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label htmlFor="group-nb-session" className={LABEL_CLASS}>
                  {t("groupNbSessions")}
                </label>
                <input
                  id="group-nb-session"
                  type="number"
                  onWheel={(e) => e.target.blur()}
                  className={INPUT_CLASS}
                  onChange={(e) => handleInputChange("nb_session", e.target.value)}
                  value={formData.nb_session}
                  placeholder={t("groupSessionsPlaceholder")}
                />
                <FieldError error={fieldErrors.nb_session} />
              </div>
              <div>
                <label htmlFor="group-capacity" className={LABEL_CLASS}>
                  {t("groupCapacity")}
                </label>
                <input
                  id="group-capacity"
                  type="number"
                  onWheel={(e) => e.target.blur()}
                  className={INPUT_CLASS}
                  onChange={(e) => handleInputChange("capacity", e.target.value)}
                  value={formData.capacity}
                  placeholder={t("groupCapacity")}
                />
                <FieldError error={fieldErrors.capacity} />
              </div>
              <div>
                <label htmlFor="group-price" className={LABEL_CLASS}>
                  {t("groupPricePerMonth")}
                </label>
                <input
                  id="group-price"
                  type="number"
                  onWheel={(e) => e.target.blur()}
                  className={INPUT_CLASS}
                  onChange={(e) => handleInputChange("price_per_month", e.target.value)}
                  value={formData.price_per_month}
                  placeholder={t("groupPrice")}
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
              loadingText={t("savingDots")}
              className="w-full"
            >
              {t("next")}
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
              {t("save")}
            </ActionButton>
          </div>
          <ProgramEditing defaultGroup={group} />
        </div>
      )}
    </>
  );
}
