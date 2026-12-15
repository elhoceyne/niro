import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { ActionButton, FieldError, FormErrorBanner } from "@/Components/Resilience";
import { useLevelMutation } from "@/hooks/useLevels.js";
import { translateApiMessage } from "@/utils/i18nDynamic.js";
import { requiredString, validateSchema } from "@/utils/validation.js";

function createLevelSchema(t) {
  return z.object({
    education: requiredString(t("levelEducation")),
    year: z.preprocess(
      (v) => (v === "" || v === null || v === undefined ? undefined : Number(v)),
      z
        .number({
          error: (issue) =>
            issue.input === undefined
              ? t("valFieldRequired", { field: t("levelYear") })
              : t("valFieldMustBeNumber", { field: t("levelYear") }),
        })
        .int(t("valFieldMustBeWholeNumber", { field: t("levelYear") }))
        .min(1, t("valFieldRequired", { field: t("levelYear") }))
        .max(5, t("levelYearRange")),
    ),
    specialty: z.string().optional().default(""),
  });
}

const LABEL_CLASS = "mb-1.5 block text-xs font-medium text-muted";
const SELECT_CLASS =
  "w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3.5 py-2.5 text-sm text-foreground transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";

export function LevelForm({ action, data, getLevels, hide }) {
  const { t } = useTranslation();
  const [education, setEducation] = useState("");
  const [year, setYear] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [clientErrors, setClientErrors] = useState({});
  const [formError, setFormError] = useState("");

  const levelSchema = useMemo(() => createLevelSchema(t), [t]);

  const {
    dispatch,
    isPending,
    error: serverError,
    fieldErrors: serverFieldErrors,
    reset,
  } = useLevelMutation(() => {
    getLevels?.();
    hide();
  });

  useEffect(() => {
    if (action === "edit" && data) {
      setEducation(data.education ?? "");
      setYear(data.year != null ? String(data.year) : "");
      setSpecialty(data.specialty ?? "");
    } else {
      setEducation("");
      setYear("");
      setSpecialty("");
    }
    setClientErrors({});
    setFormError("");
    reset();
  }, [action, data, reset]);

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

  const submit = async (event) => {
    event.preventDefault();
    const payload = {
      education,
      year,
      specialty: education === "high school" ? specialty : "",
    };
    const validation = validateSchema(levelSchema, payload);
    if (!validation.success) {
      setClientErrors(validation.fieldErrors);
      setFormError(validation.message);
      return;
    }

    setClientErrors({});
    setFormError("");
    await dispatch({
      id: action === "edit" ? data?.id : null,
      levelData: payload,
    });
  };

  return (
    <form onSubmit={submit} noValidate className="w-full space-y-4">
      <FormErrorBanner message={translateApiMessage(bannerError)} className="w-full" />

      <div className="space-y-4">
        <div>
          <label htmlFor="level-education" className={LABEL_CLASS}>
            {t("levelEducation")}
          </label>
          <select
            id="level-education"
            data-label="level-education-select"
            className={SELECT_CLASS}
            onChange={(e) => {
              const nextEdu = e.target.value;
              setEducation(nextEdu);
              if (nextEdu !== "high school") {
                setSpecialty("");
              }
              if (
                (nextEdu === "high school" && Number(year) > 3) ||
                (nextEdu === "middle school" && Number(year) > 4)
              ) {
                setYear("");
              }
              clearFieldError("education");
            }}
            value={education}
          >
            <option value="">{t("levelSelectEducation")}</option>
            <option value="preschool">{t("levelEduPreschool")}</option>
            <option value="primary school">{t("levelEduPrimary")}</option>
            <option value="middle school">{t("levelEduMiddle")}</option>
            <option value="high school">{t("levelEduHigh")}</option>
            <option value="higher education">{t("levelEduHigher")}</option>
          </select>
          <FieldError error={fieldErrors.education} />
        </div>

        <div>
          <label htmlFor="level-year" className={LABEL_CLASS}>
            {t("levelYear")}
          </label>
          <select
            id="level-year"
            data-label="level-year-select"
            className={SELECT_CLASS}
            onChange={(e) => {
              setYear(e.target.value);
              clearFieldError("year");
            }}
            value={year}
          >
            <option value="">{t("levelSelectYear")}</option>
            <option value="1">{t("levelYearNum", { number: 1 })}</option>
            <option value="2">{t("levelYearNum", { number: 2 })}</option>
            <option value="3">{t("levelYearNum", { number: 3 })}</option>
            {education !== "high school" && (
              <option value="4">{t("levelYearNum", { number: 4 })}</option>
            )}
            {education !== "middle school" && education !== "high school" && (
              <option value="5">{t("levelYearNum", { number: 5 })}</option>
            )}
          </select>
          <FieldError error={fieldErrors.year} />
        </div>

        {education === "high school" && (
          <div>
            <label htmlFor="level-specialty" className={LABEL_CLASS}>
              {t("levelSpecialty")}
            </label>
            <select
              id="level-specialty"
              data-label="level-specialty-select"
              className={SELECT_CLASS}
              value={specialty}
              onChange={(e) => {
                setSpecialty(e.target.value);
                clearFieldError("specialty");
              }}
            >
              <option value="">{t("levelSelectSpecialty")}</option>
              <option value="CCST">{t("levelSpecCcst")}</option>
              <option value="ES">{t("levelSpecEs")}</option>
              <option value="TS">{t("levelSpecTs")}</option>
              <option value="mathematics">{t("levelSpecMath")}</option>
              <option value="CCL">{t("levelSpecCcl")}</option>
              <option value="literature">{t("levelSpecLit")}</option>
              <option value="languages">{t("levelSpecLang")}</option>
              <option value="philosophy">{t("levelSpecPhil")}</option>
            </select>
            <FieldError error={fieldErrors.specialty} />
          </div>
        )}
      </div>

      <div className="flex w-full justify-end pt-2">
        <ActionButton
          type="submit"
          data-label="level-form-submit-btn"
          loading={isPending}
          loadingText={t("savingDots")}
          className="w-full"
        >
          {t("save")}
        </ActionButton>
      </div>
    </form>
  );
}
