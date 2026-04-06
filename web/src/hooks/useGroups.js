import { useActionState, useEffect, useOptimistic, useState } from "react";
import { atom, useAtom, useSetAtom } from "jotai";
import { toast } from "react-toastify";
import Swal from "sweetalert2";
import * as groupsService from "@/services/groups.js";
import { fetchLevels } from "@/services/levels.js";

export const groupsAtom = atom([]);
export const groupsTotalPagesAtom = atom(1);

// ---------------------------------------------------------------------------
// List
// ---------------------------------------------------------------------------

export function useGroups(params) {
  const setGroups = useSetAtom(groupsAtom);
  const setTotalPages = useSetAtom(groupsTotalPagesAtom);

  useEffect(() => {
    groupsService.fetchGroups(params).then((data) => {
      setGroups(data?.data ?? []);
      setTotalPages(data?.last_page ?? 1);
    });
  }, [
    params.page,
    params.sortBy,
    params.sortDirection,
    params.perPage,
    params.search,
    params.level_id,
    params.teacher_id,
  ]);
}

// ---------------------------------------------------------------------------
// Single group fetch (for edit pre-fill)
// ---------------------------------------------------------------------------

export function useFetchGroup() {
  const [group, setGroup] = useState(null);

  const load = async (id) => {
    const data = await groupsService.fetchGroup(id);
    setGroup(data);
    return data;
  };

  return { group, load };
}

// ---------------------------------------------------------------------------
// Create / Update
// ---------------------------------------------------------------------------

export function useGroupMutation(onSuccess) {
  const [state, dispatch, isPending] = useActionState(
    async (_, { id, groupData }) => {
      try {
        const data = id
          ? await groupsService.updateGroup(id, groupData)
          : await groupsService.createGroup(groupData);
        toast.success(`Group ${id ? "updated" : "created"}`, {
          position: "top-center", autoClose: 3000, hideProgressBar: true,
          closeOnClick: true, theme: "light",
        });
        onSuccess?.(data);
        return { error: null, data };
      } catch (err) {
        return { error: err?.response?.data?.message ?? "Failed to save group" };
      }
    },
    { error: null, data: null },
  );

  return { state, dispatch, isPending };
}

// ---------------------------------------------------------------------------
// Delete
// ---------------------------------------------------------------------------

export function useDeleteGroup() {
  const [groups, setGroups] = useAtom(groupsAtom);
  const [optimisticGroups, removeOptimistically] = useOptimistic(
    groups,
    (current, deletedId) =>
      current.map((teacher) => ({
        ...teacher,
        groups: teacher.groups.filter((g) => g.id !== deletedId),
      })),
  );

  const deleteGroup = (id) => {
    Swal.fire({
      title: "Are you sure?",
      text: "You won't be able to revert this!",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
      confirmButtonText: "Yes, delete it!",
    }).then(async (result) => {
      if (!result.isConfirmed) return;
      removeOptimistically(id);
      await groupsService.deleteGroup(id);
      setGroups((prev) =>
        prev.map((teacher) => ({
          ...teacher,
          groups: teacher.groups.filter((g) => g.id !== id),
        })),
      );
      toast.success("Group deleted successfully", {
        position: "top-center", autoClose: 3000, hideProgressBar: true,
        closeOnClick: true, theme: "light",
      });
      Swal.fire("Deleted!", "The group has been deleted.", "success");
    });
  };

  return { optimisticGroups, deleteGroup };
}

// ---------------------------------------------------------------------------
// Group details + member management (InfoGroup)
// ---------------------------------------------------------------------------

export function useGroupDetails(id) {
  const [group, setGroup] = useState({});
  const [unenrolledStudents, setUnenrolledStudents] = useState([]);
  const [members, setMembers] = useState({});
  const [loading, setLoading] = useState(false);

  const reload = async () => {
    const data = await groupsService.fetchGroup(id);
    setGroup(data);
    const memberMap = {};
    data?.students?.forEach((s) => { memberMap[s.id] = s; });
    setMembers(memberMap);

    const unenrolled = await groupsService.fetchUnenrolledStudents(id);
    setUnenrolledStudents(unenrolled);
  };

  useEffect(() => { reload(); }, [id]);

  const addMembers = async () => {
    setLoading(true);
    try {
      await groupsService.addGroupStudents(group.id, Object.keys(members));
      toast.success("Group members updated", {
        position: "top-center", autoClose: 3000, hideProgressBar: true,
        closeOnClick: true, theme: "light",
      });
      await reload();
    } finally {
      setLoading(false);
    }
  };

  const removeMember = async (studentId) => {
    await groupsService.removeGroupStudent(group.id, studentId);
    toast.success("Group member removed", {
      position: "top-center", autoClose: 3000, hideProgressBar: true,
      closeOnClick: true, theme: "light",
    });
    await reload();
  };

  return { group, unenrolledStudents, members, setMembers, loading, addMembers, removeMember, reload };
}

// ---------------------------------------------------------------------------
// Group sessions (GroupSessions calendar)
// ---------------------------------------------------------------------------

export function useGroupSessions(groupId) {
  const [sessions, setSessions] = useState([]);

  useEffect(() => {
    if (!groupId) return;
    groupsService.fetchGroupSessions(groupId).then(setSessions);
  }, [groupId]);

  return sessions;
}

// ---------------------------------------------------------------------------
// Shared dropdown options
// ---------------------------------------------------------------------------

export function useLevelOptions({ page = 1, search = "" } = {}) {
  const [levels, setLevels] = useState([]);
  const [lastPage, setLastPage] = useState(1);

  useEffect(() => {
    fetchLevels({ page, search }).then((data) => {
      const mapped = (data?.data ?? []).map((item) => ({
        ...item,
        label: `${item.education ?? ""} ${item.year ?? ""} ${item.specialty ?? ""}`.trim(),
      }));
      setLevels(mapped);
      setLastPage(data?.last_page ?? 1);
    });
  }, [page, search]);

  return { levels, lastPage };
}

export function useTeacherOptions({ page = 1, search = "", level = "" } = {}) {
  const [teachers, setTeachers] = useState([]);
  const [lastPage, setLastPage] = useState(1);

  useEffect(() => {
    groupsService.fetchTeacherOptions({ page, search, level }).then((data) => {
      const mapped = (data?.data ?? []).map((item) => ({
        ...item,
        label: item.user.firstname,
      }));
      setTeachers(mapped);
      setLastPage(data?.last_page ?? 1);
    });
  }, [page, search, level]);

  return { teachers, lastPage };
}
