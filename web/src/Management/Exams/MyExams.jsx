
import TeacherExams from "@/Management/Users/Teachers/MyExams.jsx";
import StudentExams from "@/Management/Users/Students/MyExams.jsx";

// components

export default function MyExams() {
    const role = localStorage.getItem("role");
    return (
        <>
            {role === "student" ? (
                <StudentExams />
            ) : role === "teacher" ? (
                <TeacherExams />
            ) : ""}
        </>
    );
}
