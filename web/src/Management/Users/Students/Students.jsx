import { MyStudents as ParentStudents } from "@/Management/Users/Parents/MyStudents";
import { MyStudents as TeacherStudents } from "@/Management/Users/Teachers/MyStudents";
import { CardStudents } from "./CardStudents";

// components

export function Students() {
	const role = localStorage.getItem("role");
	return <>{role === "supervisor" ? <ParentStudents /> : role === "teacher" ? <TeacherStudents /> : <CardStudents data-title="All Students" />}</>;
}
