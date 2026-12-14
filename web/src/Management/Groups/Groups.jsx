import { SafeBoundary } from "@/Components/Resilience";
import { MyGroups as StudentGroups } from "@/Management/Users/Students/MyGroups";
import { MyGroups as TeacherGroups } from "@/Management/Users/Teachers/MyGroups";
import { CardGroups } from "./CardGroups";

export function Groups() {
	const role = localStorage.getItem("role");

	return (
		<SafeBoundary title="Unable to load groups">
			{role === "student" ? (
				<StudentGroups />
			) : role === "teacher" ? (
				<TeacherGroups />
			) : (
				<CardGroups data-title="All groups" />
			)}
		</SafeBoundary>
	);
}
