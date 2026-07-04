import { useEffect, useState } from "react";
import { Loading } from "@/Components/Loaders/Loading";
import { useLevelMutation } from "@/hooks/useLevels.js";

export function LevelForm({ action, data, getLevels, hide }) {
  const [education, setEducation] = useState("");
  const [year, setYear] = useState("");
  const [specialty, setSpecialty] = useState("");

  const { dispatch, isPending } = useLevelMutation(() => {
    getLevels?.();
    hide();
  });

  useEffect(() => {
    if (action === "edit" && data) {
      setEducation(data.education ?? "");
      setYear(data.year ?? "");
      setSpecialty(data.specialty ?? "");
    }
  }, []);

  const submit = () => {
    dispatch({
      id: action === "edit" ? data.id : null,
      levelData: { education, year, specialty },
    });
  };

  return (
    <div className="p-4 min-w-96">
      <div className="flex flex-wrap">
        <div className="w-full">
          <div className="w-full my-2">
            <label className="block uppercase text-foreground font-bold">Education</label>
            <select
              className="my-2 p-2 text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
              onChange={(e) => setEducation(e.target.value)}
              value={education}
            >
              <option value="">Select Education</option>
              <option value="preschool">Preschool</option>
              <option value="primary school">Primary School</option>
              <option value="middle school">Middle School</option>
              <option value="high school">High School</option>
              <option value="higher education">Higher Education</option>
            </select>
          </div>

          <div className="w-full my-2">
            <label className="block uppercase text-foreground font-bold">Year</label>
            <select
              className="my-2 p-2 text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
              onChange={(e) => setYear(e.target.value)}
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
          </div>

          {education === "high school" && (
            <div className="w-full my-2">
              <label className="block uppercase text-foreground font-bold">Specialty</label>
              <select
                className="my-2 p-2 text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
                value={specialty}
                onChange={(e) => setSpecialty(e.target.value)}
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
            </div>
          )}
        </div>
      </div>

      <div className="flex justify-center w-full my-4">
        <button
          className="px-4 py-2 w-full text-foreground bg-primary bg-primary font-bold uppercase rounded-lg shadow hover:shadow-md outline-none focus:outline-none ease-linear transition-all duration-150"
          type="button"
          onClick={submit}
          disabled={isPending}
        >
          {isPending && <Loading width="20px" height="20px" color="white" weight="2px" />}
          Save
        </button>
      </div>
    </div>
  );
}
