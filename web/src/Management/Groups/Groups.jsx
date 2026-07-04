import {CardGroups} from "./CardGroups";
import { MyGroups as StudentGroups } from "@/Management/Users/Students/MyGroups";
import { MyGroups as TeacherGroups } from "@/Management/Users/Teachers/MyGroups";
// components

export function Groups() {
	const role = localStorage.getItem("role");
	return <>{role === "student" ? <StudentGroups /> : role === "teahcer" ? <TeacherGroups /> : <CardGroups data-title="All groups" />}</>;
}
