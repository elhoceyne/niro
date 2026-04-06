import { useActionState, useEffect, useOptimistic, useState, startTransition } from "react";
import { atom, useAtom } from "jotai";
import { toast } from "react-toastify";
import Swal from "sweetalert2";
import { fetchTeachers, fetchTeacherStudents } from "@/services/teachers.js";
import { createUser, updateUser, deleteUser } from "@/services/users.js";
import { fetchUserExams } from "@/services/students.js";
import { openExam, closeExam, deleteExam } from "@/services/exams.js";

export const teachersAtom = atom([]);
const teachersRefreshAtom = atom(0);

export function useTeachers({ page, sortBy, sortDirection, perPage, search, gender }) {
  const [, setTeachers] = useAtom(teachersAtom);
  const [refresh] = useAtom(teachersRefreshAtom);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    fetchTeachers({ page, sortBy, sortDirection, perPage, search, gender }).then((data) => {
      setTeachers(data?.data ?? []);
      setTotalPages(data?.last_page ?? 1);
    }).catch(() => {});
  }, [refresh, page, sortBy, sortDirection, perPage, search, gender]);

  return totalPages;
}

export function useTeacherMutation(action, teacherData, onSuccess) {
  const [, increment] = useAtom(teachersRefreshAtom);

  const [state, dispatch, isPending] = useActionState(async (prev, formData) => {
    try {
      if (action === "add") {
        await createUser({ ...formData, role: "teacher" });
      } else {
        await updateUser(teacherData.user.id, formData);
      }
      toast.success(`Teacher ${action}ed`, {
        position: "top-center", autoClose: 3000, hideProgressBar: true,
        closeOnClick: true, pauseOnHover: true, draggable: true, theme: "light",
      });
      increment((r) => r + 1);
      onSuccess?.();
      return { success: true };
    } catch {
      return { error: true };
    }
  }, null);

  return { state, dispatch, isPending };
}

export function useDeleteTeacher() {
  const [teachers] = useAtom(teachersAtom);
  const [, increment] = useAtom(teachersRefreshAtom);
  const [optimisticTeachers, removeOptimistic] = useOptimistic(teachers, (state, id) =>
    state.filter((t) => t.user.id !== id)
  );

  const deleteTeacher = async (id) => {
    const result = await Swal.fire({
      title: "Are you sure?",
      text: "You won't be able to revert this!",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
      confirmButtonText: "Yes, delete it!",
    });
    if (result.isConfirmed) {
      startTransition(() => removeOptimistic(id));
      await deleteUser(id);
      toast.success("Teacher deleted successful", {
        position: "top-center", autoClose: 3000, hideProgressBar: true,
        closeOnClick: true, pauseOnHover: true, draggable: true, theme: "light",
      });
      increment((r) => r + 1);
    }
  };

  return { optimisticTeachers, deleteTeacher };
}

export function useTeacherStudents() {
  const [students, setStudents] = useState([]);

  useEffect(() => {
    fetchTeacherStudents().then(setStudents).catch(() => {});
  }, []);

  return students;
}

export function useTeacherExams() {
  const [exams, setExams] = useState([]);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    fetchUserExams().then(setExams).catch(() => {});
  }, [refresh]);

  const reload = () => setRefresh((r) => r + 1);

  const handleOpenExam = async (id) => {
    await openExam(id);
    toast.success("Exam opened successfully", {
      position: "top-center", autoClose: 3000, hideProgressBar: true,
      closeOnClick: true, theme: "light",
    });
    reload();
  };

  const handleCloseExam = async (id) => {
    await closeExam(id);
    toast.success("Exam closed successfully", {
      position: "top-center", autoClose: 3000, hideProgressBar: true,
      closeOnClick: true, theme: "light",
    });
    reload();
  };

  const handleDeleteExam = async (id) => {
    await deleteExam(id);
    toast.success("Exam deleted successfully", {
      position: "top-center", autoClose: 3000, hideProgressBar: true,
      closeOnClick: true, theme: "light",
    });
    reload();
  };

  return { exams, openExam: handleOpenExam, closeExam: handleCloseExam, deleteExam: handleDeleteExam };
}
