import ParentStudents from "@/Management/Users/Parents/MyStudents.jsx";
import TeacherStudents from "@/Management/Users/Teachers/MyStudents.jsx";
import CardStudents from "./CardStudents.jsx";

// components

export default function Students() {
	const role = localStorage.getItem("role");
	return <>{role === "supervisor" ? <ParentStudents /> : role === "teacher" ? <TeacherStudents /> : <CardStudents data-title="All Students" />}</>;
}
