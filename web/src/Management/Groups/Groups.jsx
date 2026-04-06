import CardGroups from "./CardGroups.jsx";
import { MyGroups as StudentGroups } from "@/Management/Users/Students/MyGroups.jsx";
import { MyGroups as TeacherGroups } from "@/Management/Users/Teachers/MyGroups.jsx";
// components

export default function Groups() {
	const role = localStorage.getItem("role");
	return <>{role === "student" ? <StudentGroups /> : role === "teahcer" ? <TeacherGroups /> : <CardGroups data-title="All groups" />}</>;
}
