import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { ProgramEditing } from "@/Management/Sessions/ProgramEditing";
import { SelectOption } from "@/Components/Dropdowns/SelectOption";
import { SegmentedTabs } from "@/Components/UI/Primitives";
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

  return z
    .object({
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
      teacher_cut_type: z.enum(["percentage", "fixed"]).default("percentage"),
      percentage: z.preprocess(
        (v) => (v === "" || v === null || v === undefined ? null : Number(v)),
        z.number().nullable().optional(),
      ),
      teacher_fixed_cut: z.preprocess(
        (v) => (v === "" || v === null || v === undefined ? null : Number(v)),
        z.number().nullable().optional(),
      ),
      teacher_fixed_scope: z.enum(["per_month", "per_session"]).default("per_month"),
      nb_session: requiredInt(t("groupNbSessions"), 1),
      capacity: requiredInt(t("groupCapacity"), 0),
      price_per_month: requiredInt(t("groupPricePerMonth"), 0),
      billing_interval: z
        .enum(["monthly", "weekly", "custom_weeks", "custom_months", "yearly"])
        .default("monthly"),
      billing_interval_count: requiredInt(
        t("groupBillingIntervalCount", { defaultValue: "Interval Count" }),
        1,
        52
      ),
    })
    .superRefine((val, ctx) => {
      if (val.teacher_cut_type === "fixed") {
        if (val.teacher_fixed_cut === null || val.teacher_fixed_cut === undefined) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["teacher_fixed_cut"],
            message: t("valFieldRequired", {
              field: t("groupFixedCutAmount", { defaultValue: "Fixed Amount (DZD)" }),
            }),
          });
        } else if (!Number.isFinite(val.teacher_fixed_cut)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["teacher_fixed_cut"],
            message: t("valFieldMustBeNumber", {
              field: t("groupFixedCutAmount", { defaultValue: "Fixed Amount (DZD)" }),
            }),
          });
        } else if (val.teacher_fixed_cut < 0) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ["teacher_fixed_cut"],
            message: t("valFieldMin", {
              field: t("groupFixedCutAmount", { defaultValue: "Fixed Amount (DZD)" }),
              min: 0,
            }),
          });
        }
        return;
      }

      if (val.percentage === null || val.percentage === undefined) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["percentage"],
          message: t("valFieldRequired", { field: t("groupPercentage") }),
        });
      } else if (!Number.isFinite(val.percentage)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["percentage"],
          message: t("valFieldMustBeNumber", { field: t("groupPercentage") }),
        });
      } else if (!Number.isInteger(val.percentage)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["percentage"],
          message: t("valFieldMustBeWholeNumber", { field: t("groupPercentage") }),
        });
      } else if (val.percentage < 0) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["percentage"],
          message: t("valFieldMin", { field: t("groupPercentage"), min: 0 }),
        });
      } else if (val.percentage > 100) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ["percentage"],
          message: t("valFieldMax", { field: t("groupPercentage"), max: 100 }),
        });
      }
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
  teacher_cut_type: "percentage",
  teacher_fixed_cut: "",
  teacher_fixed_scope: "per_month",
  billing_interval: "monthly",
  billing_interval_count: 1,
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
        teacher_cut_type: data.teacher_cut_type || "percentage",
        teacher_fixed_cut: data.teacher_fixed_cut ?? "",
        teacher_fixed_scope: data.teacher_fixed_scope || "per_month",
        billing_interval: data.billing_interval || "monthly",
        billing_interval_count: data.billing_interval_count ?? 1,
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
    const isFixed = formData.teacher_cut_type === "fixed";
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
      teacher_cut_type: formData.teacher_cut_type || "percentage",
      percentage: isFixed ? 0 : formData.percentage,
      teacher_fixed_cut: isFixed ? formData.teacher_fixed_cut : null,
      teacher_fixed_scope: formData.teacher_fixed_scope || "per_month",
      billing_interval: formData.billing_interval || "monthly",
      billing_interval_count: formData.billing_interval_count || 1,
    };

    const validation = validateSchema(groupSchema, payload);
    if (!validation.success) {
      setClientErrors(validation.fieldErrors);
      setFormError(validation.message);
      return;
    }

    const submitData = {
      ...validation.data,
      percentage: isFixed ? 0 : validation.data.percentage ?? 0,
      teacher_fixed_cut: isFixed ? validation.data.teacher_fixed_cut : null,
    };

    setClientErrors({});
    setFormError("");
    await dispatch({
      id: action === "edit" ? group.id : null,
      groupData: submitData,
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
                  data-label="group-name-input"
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
                  data-label="group-annex-input"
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
                  data-label="group-type-select"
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
                <label className={LABEL_CLASS}>
                  {t("groupTeacherCutType", { defaultValue: "Teacher Cut Type" })}
                </label>
                <SegmentedTabs
                  activeId={formData.teacher_cut_type || "percentage"}
                  onChange={(nextType) => {
                    handleInputChange("teacher_cut_type", nextType);
                    clearFieldError("percentage");
                    clearFieldError("teacher_fixed_cut");
                  }}
                  items={[
                    {
                      id: "percentage",
                      dataLabel: "group-cut-type-percentage",
                      label: t("groupCutTypePercentage", { defaultValue: "Percentage (%)" }),
                    },
                    {
                      id: "fixed",
                      dataLabel: "group-cut-type-fixed",
                      label: t("groupCutTypeFixed", { defaultValue: "Fixed Amount" }),
                    },
                  ]}
                  className="w-full justify-between"
                />
              </div>
            </div>

            {formData.teacher_cut_type === "fixed" ? (
              <div className="grid grid-cols-1 gap-4 rounded-[20px] border border-md-outline-variant bg-md-surface-low p-4 md:grid-cols-2">
                <div>
                  <label htmlFor="group-fixed-cut" className={LABEL_CLASS}>
                    {t("groupFixedCutAmount", { defaultValue: "Fixed Amount (DZD)" })}
                  </label>
                  <input
                    id="group-fixed-cut"
                    data-label="group-fixed-cut"
                    type="number"
                    min="0"
                    step="any"
                    onWheel={(e) => e.target.blur()}
                    className={INPUT_CLASS}
                    onChange={(e) => handleInputChange("teacher_fixed_cut", e.target.value)}
                    value={formData.teacher_fixed_cut}
                    placeholder={t("groupFixedCutAmount", { defaultValue: "Fixed Amount (DZD)" })}
                  />
                  <FieldError error={fieldErrors.teacher_fixed_cut} />
                </div>
                <div>
                  <label htmlFor="group-fixed-scope" className={LABEL_CLASS}>
                    {t("groupFixedCutScope", { defaultValue: "Payout Scope" })}
                  </label>
                  <select
                    id="group-fixed-scope"
                    data-label="group-fixed-scope"
                    className={INPUT_CLASS}
                    onChange={(e) => handleInputChange("teacher_fixed_scope", e.target.value)}
                    value={formData.teacher_fixed_scope || "per_month"}
                  >
                    <option value="per_month">
                      {t("groupFixedScopePerMonth", { defaultValue: "Per Month" })}
                    </option>
                    <option value="per_session">
                      {t("groupFixedScopePerSession", { defaultValue: "Per Session" })}
                    </option>
                  </select>
                  <FieldError error={fieldErrors.teacher_fixed_scope} />
                </div>
              </div>
            ) : (
              <div>
                <label htmlFor="group-percentage" className={LABEL_CLASS}>
                  {t("groupPercentage")}
                </label>
                <input
                  id="group-percentage"
                  data-label="group-percentage"
                  type="number"
                  min="0"
                  max="100"
                  onWheel={(e) => e.target.blur()}
                  className={INPUT_CLASS}
                  onChange={(e) => handleInputChange("percentage", e.target.value)}
                  value={formData.percentage}
                  placeholder={t("groupPercentage")}
                />
                <FieldError error={fieldErrors.percentage} />
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label htmlFor="group-nb-session" className={LABEL_CLASS}>
                  {t("groupNbSessions")}
                </label>
                <input
                  id="group-nb-session"
                  data-label="group-nb-session-input"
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
                  data-label="group-capacity-input"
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
                  data-label="group-price-input"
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

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label htmlFor="group-billing-interval" className={LABEL_CLASS}>
                  {t("groupBillingInterval", { defaultValue: "Billing Interval" })}
                </label>
                <select
                  id="group-billing-interval"
                  data-label="group-billing-interval"
                  className={INPUT_CLASS}
                  value={formData.billing_interval || "monthly"}
                  onChange={(e) => handleInputChange("billing_interval", e.target.value)}
                >
                  <option value="monthly">{t("intervalMonthly", { defaultValue: "Monthly" })}</option>
                  <option value="weekly">{t("intervalWeekly", { defaultValue: "Weekly" })}</option>
                  <option value="custom_weeks">{t("intervalCustomWeeks", { defaultValue: "Custom Weeks" })}</option>
                  <option value="custom_months">{t("intervalCustomMonths", { defaultValue: "Custom Months" })}</option>
                  <option value="yearly">{t("intervalYearly", { defaultValue: "Yearly" })}</option>
                </select>
                <FieldError error={fieldErrors.billing_interval} />
              </div>
              <div>
                <label htmlFor="group-billing-interval-count" className={LABEL_CLASS}>
                  {t("groupBillingIntervalCount", { defaultValue: "Interval Count (1–52)" })}
                </label>
                <input
                  id="group-billing-interval-count"
                  data-label="group-billing-interval-count"
                  type="number"
                  min={1}
                  max={52}
                  onWheel={(e) => e.target.blur()}
                  className={INPUT_CLASS}
                  value={formData.billing_interval_count ?? 1}
                  onChange={(e) => handleInputChange("billing_interval_count", e.target.value)}
                />
                <FieldError error={fieldErrors.billing_interval_count} />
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
