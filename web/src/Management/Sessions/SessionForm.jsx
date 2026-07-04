import { useEffect, useState } from "react";
import { SelectOption } from "@/Components/Dropdowns/SelectOption";
import { Loading } from "@/Components/Loaders/Loading";
import moment from "moment/moment";
import { useCreateSession, useGroupOptions } from "@/hooks/useSessions.js";

export function SessionForm({ selectedInfo, classroom, setForm, getSessions, defaultGroup }) {
  const [repeating, setRepeating] = useState("");
  const [group, setGroup] = useState(defaultGroup ?? {});
  const [groupPage, setGroupPage] = useState(1);
  const [groupSearch, setGroupSearch] = useState("");

  const { groups, lastPage: lastGroupPage } = useGroupOptions({ page: groupPage, search: groupSearch });
  const { dispatch, isPending } = useCreateSession(() => {
    setForm(false);
    getSessions?.();
  });

  useEffect(() => {
    if (defaultGroup) setGroup(defaultGroup);
  }, [defaultGroup]);

  const addEvent = () => {
    dispatch({
      groupId: group.id,
      sessionData: {
        classroom,
        starts_at: selectedInfo.startStr,
        ends_at: selectedInfo.endStr,
        repeating,
        group_id: group.id,
      },
    });
  };

  return (
    <div className="flex-auto p-4 min-w-96">
      <form>
        <div className="flex flex-wrap">
          <h6 className="text-foreground uppercase font-semibold">
            {moment(selectedInfo.startStr).format("dddd HH:mm")}
            {" - "}
            {moment(selectedInfo.endStr).format("HH:mm")}
          </h6>
          <div className="w-full my-2">
            {!defaultGroup && (
              <div className="w-full">
                <label className="block uppercase text-foreground font-bold">Group</label>
                <SelectOption
                  onChange={(option) => setGroup(option)}
                  data={groups}
                  page={groupPage}
                  setPage={setGroupPage}
                  withPagination={true}
                  lastPage={lastGroupPage}
                  setSearch={setGroupSearch}
                />
              </div>
            )}
            <div className="w-full my-2">
              <label className="block uppercase text-foreground font-bold">repeating</label>
              <select
                className="p-2 my-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
                onChange={(e) => setRepeating(e.target.value)}
                value={repeating}
              >
                <option value="">Select Session Type</option>
                <option value="weekly">Weekly</option>
                <option value="monthly">Monthly</option>
                <option value="once">One-time</option>
              </select>
            </div>
          </div>
        </div>
        <div className="flex justify-center w-full my-4">
          <button
            className="w-full px-4 py-2 text-foreground bg-primary bg-primary font-bold uppercase rounded-lg shadow hover:shadow-md outline-none focus:outline-none ease-linear transition-all duration-150"
            type="button"
            onClick={addEvent}
            disabled={isPending}
          >
            {isPending && <Loading width="20px" height="20px" color="white" weight="2px" />}
            add session
          </button>
        </div>
      </form>
    </div>
  );
}
