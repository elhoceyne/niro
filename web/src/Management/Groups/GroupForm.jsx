import { useEffect, useState } from "react";
import { ProgramEditing } from "@/Management/Sessions/ProgramEditing";
import { SelectOption } from "@/Components/Dropdowns/SelectOption";
import { Loading } from "@/Components/Loaders/Loading";
import { useGroupMutation, useLevelOptions, useTeacherOptions } from "@/hooks/useGroups.js";

export function GroupForm({ action, data, getGroups, hide }) {
  const [formData, setFormData] = useState({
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
  });
  const [steps, setSteps] = useState("1");
  const [group, setGroup] = useState({});
  const [levelPage, setLevelPage] = useState(1);
  const [teacherPage, setTeacherPage] = useState(1);
  const [levelSearch, setLevelSearch] = useState("");
  const [teacherSearch, setTeacherSearch] = useState("");

  const { levels, lastPage: lastLevelPage } = useLevelOptions({ page: levelPage, search: levelSearch });
  const { teachers, lastPage: lastTeacherPage } = useTeacherOptions({
    page: teacherPage,
    search: teacherSearch,
    level: formData.level,
  });

  const { dispatch, isPending } = useGroupMutation((saved) => {
    setGroup(saved);
    setSteps("2");
  });

  const handleInputChange = (field, value) =>
    setFormData((prev) => ({ ...prev, [field]: value }));

  useEffect(() => {
    if (action === "edit" && data) {
      setFormData((prev) => ({
        ...prev,
        annex: data.annex ?? "",
        level: data.level ?? {},
        teacher_id: data.teacher_id ?? "",
        module: data.module ?? "",
        type: data.type ?? "",
        nb_session: data.nb_session ?? "",
        capacity: data.capacity ?? "",
        price_per_month: data.price_per_month ?? "",
        name: data.name ?? "",
        percentage: data.percentage ?? 0,
      }));
      setGroup(data);
    }
  }, []);

  const submit = (event) => {
    event.preventDefault();
    dispatch({
      id: action === "edit" ? group.id : null,
      groupData: {
        capacity: formData.capacity,
        module: formData.module,
        teacher_id: formData.teacher_id,
        level_id: formData.level?.id,
        price_per_month: formData.price_per_month,
        nb_session: formData.nb_session,
        type: formData.type,
        annex: formData.annex,
        name: formData.name,
        percentage: formData.percentage,
      },
    });
  };

  return (
    <>
      {steps === "1" ? (
        <form className="px-4 w-full">
          <div className="flex w-full flex-wrap gap-4">
            <div className="flex gap-4 w-full">
              <div className="w-full md:w-1/3">
                <label className="block uppercase text-foreground font-bold mb-2">Name</label>
                <input
                  type="text"
                  className="w-full p-2 text-foreground placeholder-placeholder bg-canvas rounded-lg shadow focus:outline-none focus:ring"
                  onChange={(e) => handleInputChange("name", e.target.value)}
                  value={formData.name}
                  placeholder="Group name"
                />
              </div>
              <div className="w-full md:w-1/3">
                <label className="block uppercase text-foreground font-bold mb-2">Annex</label>
                <input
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
              </div>
              <div className="w-full md:w-1/3">
                <label className="block uppercase text-foreground font-bold mb-2">Teachers</label>
                <SelectOption
                  onChange={(option) => {
                    handleInputChange("teacher_id", option.id);
                    handleInputChange("percentage", option.percentage);
                    setLevelSearch(option.levels);
                    handleInputChange(
                      "modules",
                      option.modules?.split("|").map((m) => ({ id: m, label: m })),
                    );
                  }}
                  data={teachers}
                  page={teacherPage}
                  setPage={setTeacherPage}
                  withPagination={true}
                  setSearch={setTeacherSearch}
                  lastPage={lastTeacherPage}
                />
              </div>
            </div>

            <div className="flex gap-4 w-full">
              <div className="w-full md:w-1/2">
                <label className="block uppercase text-foreground font-bold mb-2">Module</label>
                <SelectOption
                  onChange={(option) => handleInputChange("module", option.id)}
                  data={formData.modules}
                />
              </div>
              <div className="w-full md:w-1/2">
                <label className="block uppercase text-foreground font-bold mb-2">Level</label>
                <SelectOption
                  setSearch={setLevelSearch}
                  lastPage={lastLevelPage}
                  onChange={(option) => handleInputChange("level", option)}
                  data={levels}
                  page={levelPage}
                  setPage={setLevelPage}
                  withPagination={true}
                />
              </div>
            </div>

            <div className="flex gap-4 w-full">
              <div className="w-full md:w-1/2">
                <label className="block uppercase text-foreground font-bold mb-2">Type</label>
                <select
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
              </div>
              <div className="w-full md:w-1/2">
                <label className="block uppercase text-foreground font-bold mb-2">Percentage</label>
                <input
                  type="number"
                  onWheel={(e) => e.target.blur()}
                  className="w-full p-2 text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring"
                  onChange={(e) => handleInputChange("percentage", e.target.value)}
                  value={formData.percentage}
                  placeholder="Percentage"
                />
              </div>
            </div>

            <div className="flex gap-4 w-full">
              <div className="w-full md:w-1/3">
                <label className="block uppercase text-foreground font-bold mb-2">Number of Sessions</label>
                <input
                  type="number"
                  onWheel={(e) => e.target.blur()}
                  className="w-full p-2 text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring"
                  onChange={(e) => handleInputChange("nb_session", e.target.value)}
                  value={formData.nb_session}
                  placeholder="Sessions"
                />
              </div>
              <div className="w-full md:w-1/3">
                <label className="block uppercase text-foreground font-bold mb-2">Capacity</label>
                <input
                  type="number"
                  onWheel={(e) => e.target.blur()}
                  className="w-full p-2 text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring"
                  onChange={(e) => handleInputChange("capacity", e.target.value)}
                  value={formData.capacity}
                  placeholder="Capacity"
                />
              </div>
              <div className="w-full md:w-1/3">
                <label className="block uppercase text-foreground font-bold mb-2">Price Per Month</label>
                <input
                  type="number"
                  onWheel={(e) => e.target.blur()}
                  className="w-full p-2 text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring"
                  onChange={(e) => handleInputChange("price_per_month", e.target.value)}
                  value={formData.price_per_month}
                  placeholder="Price"
                />
              </div>
            </div>
          </div>

          <div className="w-full flex justify-center mt-4">
            <button
              className="w-full bg-primary hover:bg-primary-hover text-foreground font-bold uppercase py-2 px-6 rounded-lg shadow focus:outline-none active:bg-secondary-hover transition duration-150"
              type="button"
              onClick={submit}
              disabled={isPending}
            >
              {isPending ? <Loading width="20px" height="20px" color="white" weight="2px" /> : "Next"}
            </button>
          </div>
        </form>
      ) : (
        <div className="w-full p-4">
          <div className="flex justify-center w-full my-2">
            <button
              className="w-full px-4 py-2 text-foreground bg-primary bg-primary font-bold uppercase rounded-lg shadow hover:shadow-md outline-none focus:outline-none ease-linear transition-all duration-150"
              type="button"
              onClick={() => { getGroups(); hide(); }}
            >
              Save
            </button>
          </div>
          <ProgramEditing defaultGroup={group} />
        </div>
      )}
    </>
  );
}
