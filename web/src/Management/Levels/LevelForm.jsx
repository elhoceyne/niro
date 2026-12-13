import { useEffect, useState } from "react";
import { z } from "zod";
import { ActionButton, FieldError, FormErrorBanner } from "@/Components/Resilience";
import { useLevelMutation } from "@/hooks/useLevels.js";
import { requiredString, validateSchema } from "@/utils/validation.js";

const levelSchema = z.object({
  education: requiredString("Education"),
  year: z.preprocess(
    (v) => (v === "" || v === null || v === undefined ? undefined : Number(v)),
    z
      .number({
        error: (issue) =>
          issue.input === undefined ? "Year is required" : "Year must be a number",
      })
      .int("Year must be a whole number")
      .min(1, "Year is required")
      .max(5, "Year must be between 1 and 5"),
  ),
  specialty: z.string().optional().default(""),
});

export function LevelForm({ action, data, getLevels, hide }) {
  const [education, setEducation] = useState("");
  const [year, setYear] = useState("");
  const [specialty, setSpecialty] = useState("");
  const [clientErrors, setClientErrors] = useState({});
  const [formError, setFormError] = useState("");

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
    <form onSubmit={submit} noValidate className="w-full p-4 sm:min-w-96">
      <div className="flex flex-wrap gap-2">
        <FormErrorBanner message={bannerError} className="w-full" />
        <div className="w-full">
          <div className="w-full my-2">
            <label htmlFor="level-education" className="block uppercase text-foreground font-bold">Education</label>
            <select
              id="level-education"
              className="my-2 p-2 text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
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
              <option value="">Select Education</option>
              <option value="preschool">Preschool</option>
              <option value="primary school">Primary School</option>
              <option value="middle school">Middle School</option>
              <option value="high school">High School</option>
              <option value="higher education">Higher Education</option>
            </select>
            <FieldError error={fieldErrors.education} />
          </div>

          <div className="w-full my-2">
            <label htmlFor="level-year" className="block uppercase text-foreground font-bold">Year</label>
            <select
              id="level-year"
              className="my-2 p-2 text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
              onChange={(e) => {
                setYear(e.target.value);
                clearFieldError("year");
              }}
              value={year}
            >
              <option value="">Select Year</option>
              <option value="1">Year 1</option>
              <option value="2">Year 2</option>
              <option value="3">Year 3</option>
              {education !== "high school" && <option value="4">Year 4</option>}
              {education !== "middle school" && education !== "high school" && (
                <option value="5">Year 5</option>
              )}
            </select>
            <FieldError error={fieldErrors.year} />
          </div>

          {education === "high school" && (
            <div className="w-full my-2">
              <label htmlFor="level-specialty" className="block uppercase text-foreground font-bold">Specialty</label>
              <select
                id="level-specialty"
                className="my-2 p-2 text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
                value={specialty}
                onChange={(e) => {
                  setSpecialty(e.target.value);
                  clearFieldError("specialty");
                }}
              >
                <option value="">Select Specialty</option>
                <option value="CCST">Common Core Science and Technology</option>
                <option value="ES">Experimental Sciences</option>
                <option value="TS">Technical Science</option>
                <option value="mathematics">Mathematics</option>
                <option value="CCL">Common Core Literature</option>
                <option value="literature">Literature</option>
                <option value="languages">Foreign Languages</option>
                <option value="philosophy">Philosophy</option>
              </select>
              <FieldError error={fieldErrors.specialty} />
            </div>
          )}
        </div>
      </div>

      <div className="flex justify-center w-full my-4">
        <ActionButton
          type="submit"
          loading={isPending}
          loadingText="Saving..."
          className="w-full font-bold uppercase"
        >
          Save
        </ActionButton>
      </div>
    </form>
  );
}
