import CardGroups from "./CardGroups.jsx";
import StudentGroups from "@/Management/Users/Students/MyGroups.jsx";
import TeacherGroups from "@/Management/Users/Teachers/MyGroups.jsx";
// components

export default function Groups() {
	const role = localStorage.getItem("role");
	return <>{role === "student" ? <StudentGroups /> : role === "teahcer" ? <TeacherGroups /> : <CardGroups data-title="All groups" />}</>;
}
