
import { MyExams as TeacherExams } from "@/Management/Users/Teachers/MyExams";
import { MyExams as StudentExams } from "@/Management/Users/Students/MyExams";

// components

export function MyExams() {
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
