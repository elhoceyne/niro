import { useActionState, useEffect, useState } from "react";
import { atom, useAtom, useSetAtom } from "jotai";
import { toast } from "react-toastify";
import Swal from "sweetalert2";
import * as examsService from "@/services/exams.js";

export const examsAtom = atom([]);
const examsRefreshAtom = atom(0);

// ---------------------------------------------------------------------------
// List
// ---------------------------------------------------------------------------

export function useExams() {
  const setExams = useSetAtom(examsAtom);
  const [refreshKey] = useAtom(examsRefreshAtom);

  useEffect(() => {
    examsService.fetchExams().then(setExams);
  }, [refreshKey]);
}

// ---------------------------------------------------------------------------
// Single exam (with audio blob URL decoding)
// ---------------------------------------------------------------------------

export function useExam(id) {
  const [exam, setExam] = useState({});

  useEffect(() => {
    if (!id) return;
    examsService.fetchExam(id).then((data) => {
      if (data.questions) {
        data.questions = data.questions.map((q) => {
          if (q.audio) {
            const binary = atob(q.audio.content);
            const bytes = new Uint8Array(binary.length);
            for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
            const blob = new Blob([bytes], { type: `audio/${q.audio.extension}` });
            q.audio_url = URL.createObjectURL(blob);
          }
          return q;
        });
      }
      setExam(data);
    });
  }, [id]);

  return exam;
}

// ---------------------------------------------------------------------------
// Single exam without audio processing (for TakeExam)
// ---------------------------------------------------------------------------

export function useExamRaw(id) {
  const [exam, setExam] = useState({});

  useEffect(() => {
    if (!id) return;
    examsService.fetchExam(id).then(setExam);
  }, [id]);

  return exam;
}

// ---------------------------------------------------------------------------
// Open / Close / Delete actions
// ---------------------------------------------------------------------------

export function useExamActions() {
  const setRefreshKey = useSetAtom(examsRefreshAtom);
  const refresh = () => setRefreshKey((k) => k + 1);

  const openExam = async (id) => {
    await examsService.openExam(id);
    toast.success("Exam opened successfully", {
      position: "top-center", autoClose: 3000, hideProgressBar: true,
      closeOnClick: true, theme: "light",
    });
    refresh();
  };

  const closeExam = async (id) => {
    await examsService.closeExam(id);
    toast.success("Exam closed successfully", {
      position: "top-center", autoClose: 3000, hideProgressBar: true,
      closeOnClick: true, theme: "light",
    });
    refresh();
  };

  const deleteExam = (id) => {
    Swal.fire({
      title: "Are you sure?",
      text: "Do you really want to delete this exam? This action cannot be undone!",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
      confirmButtonText: "Yes, delete it!",
      cancelButtonText: "Cancel",
    }).then(async (result) => {
      if (!result.isConfirmed) return;
      await examsService.deleteExam(id);
      toast.success("Exam deleted successfully", {
        position: "top-center", autoClose: 3000, hideProgressBar: true,
        closeOnClick: true, theme: "light",
      });
      refresh();
    });
  };

  return { openExam, closeExam, deleteExam };
}

// ---------------------------------------------------------------------------
// Create exam
// ---------------------------------------------------------------------------

export function useCreateExam(onSuccess) {
  const [state, dispatch, isPending] = useActionState(
    async (_, examData) => {
      try {
        await examsService.createExam(examData);
        toast.success("Exam created successfully", {
          position: "top-center", autoClose: 3000, hideProgressBar: true,
          closeOnClick: true, theme: "light",
        });
        onSuccess?.();
        return { error: null };
      } catch (err) {
        return { error: err?.response?.data?.message ?? "Failed to create exam" };
      }
    },
    { error: null },
  );

  return { state, dispatch, isPending };
}

// ---------------------------------------------------------------------------
// Submit exam answers
// ---------------------------------------------------------------------------

export function useSubmitExam(examId, onSuccess) {
  const [state, dispatch, isPending] = useActionState(
    async (_, { answers }) => {
      try {
        await examsService.submitAnswers(examId, { answers });
        toast.success("Exam Finished", {
          position: "top-center", autoClose: 3000, hideProgressBar: true,
          closeOnClick: true, theme: "light",
        });
        onSuccess?.();
        return { error: null };
      } catch (err) {
        return { error: err?.response?.data?.message ?? "Failed to submit exam" };
      }
    },
    { error: null },
  );

  return { state, dispatch, isPending };
}

// ---------------------------------------------------------------------------
// Student exams
// ---------------------------------------------------------------------------

export function useStudentExams(studentId) {
  const [student, setStudent] = useState({});

  useEffect(() => {
    if (!studentId) return;
    examsService.fetchStudentExams(studentId).then(setStudent);
  }, [studentId]);

  return student;
}
