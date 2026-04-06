import { useActionState, useEffect, useState } from "react";
import { toast } from "react-toastify";
import Swal from "sweetalert2";
import {
  fetchUnenrolledGroups,
  fetchStudentGroups,
  registerInGroups,
  fetchUserGroups,
  fetchUserExams,
} from "@/services/students.js";
import { createUser, updateUser, fetchStudentCheckouts } from "@/services/users.js";

export function useStudentMutation(action, studentData, onSuccess) {
  const [state, dispatch, isPending] = useActionState(async (prev, formData) => {
    try {
      if (action === "add") {
        const result = await createUser({ ...formData, role: "student" });
        onSuccess?.(result?.user_id);
      } else {
        await updateUser(studentData.user.id, formData);
        onSuccess?.();
      }
      return { success: true };
    } catch {
      return { error: true };
    }
  }, null);

  return { state, dispatch, isPending };
}

export function useUnenrolledGroups(studentId) {
  const [groups, setGroups] = useState([]);

  useEffect(() => {
    if (!studentId) return;
    fetchUnenrolledGroups(studentId).then(setGroups).catch(() => {});
  }, [studentId]);

  return groups;
}

export function useStudentGroups(studentId) {
  const [groups, setGroups] = useState([]);

  const reload = () => {
    if (!studentId) return;
    fetchStudentGroups(studentId).then(setGroups).catch(() => {});
  };

  useEffect(() => {
    reload();
  }, [studentId]);

  return { groups, reload };
}

export function useRegisterInGroups(studentId, onSuccess) {
  const [isPending, setIsPending] = useState(false);

  const register = async (groups) => {
    let okay = true;
    for (const key of Object.keys(groups)) {
      const group = groups[key];
      if (group.students.length >= group.capacity) {
        const result = await Swal.fire({
          title: "Max class members",
          text: `This group: ${group.teacher.user.firstname} ${group.module}: ${group.level.year} ${group.level.education} ${group.level.specialty} reached max class members`,
          icon: "warning",
          showCancelButton: true,
          confirmButtonColor: "#3085d6",
          cancelButtonColor: "#00f23d",
          confirmButtonText: "Confirm",
          cancelButtonText: "Cancel",
        });
        if (!result.isConfirmed) {
          okay = false;
          break;
        }
      }
    }
    if (!okay) return;

    setIsPending(true);
    try {
      await registerInGroups(studentId, Object.values(groups));
      toast.success("Group added successfully", {
        position: "top-center", autoClose: 3000, hideProgressBar: true,
        closeOnClick: true, pauseOnHover: true, draggable: true, theme: "light",
      });
      onSuccess?.();
    } catch {
      toast.error("Failed to add group", {
        position: "top-center", autoClose: 3000, hideProgressBar: true,
        closeOnClick: true, pauseOnHover: true, draggable: true, theme: "dark",
      });
    } finally {
      setIsPending(false);
    }
  };

  return { register, isPending };
}

export function useCheckoutsForStudent(studentId, step) {
  const [checkouts, setCheckouts] = useState([]);

  useEffect(() => {
    if (!studentId) return;
    fetchStudentCheckouts(studentId).then((data) => setCheckouts(data ?? [])).catch(() => {});
  }, [studentId, step]);

  return checkouts;
}

export function useUserGroups() {
  const [groups, setGroups] = useState([]);

  useEffect(() => {
    fetchUserGroups().then(setGroups).catch(() => {});
  }, []);

  return groups;
}

export function useUserExams() {
  const [exams, setExams] = useState([]);

  useEffect(() => {
    fetchUserExams().then(setExams).catch(() => {});
  }, []);

  return exams;
}
