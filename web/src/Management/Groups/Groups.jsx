import { useTranslation } from "react-i18next";
import { SafeBoundary } from "@/Components/Resilience";
import { MyGroups as StudentGroups } from "@/Management/Users/Students/MyGroups";
import { MyGroups as TeacherGroups } from "@/Management/Users/Teachers/MyGroups";
import { CardGroups } from "./CardGroups";

export function Groups() {
	const { t } = useTranslation();
	const role = localStorage.getItem("role");

	return (
		<SafeBoundary title={t("groupsLoadError")}>
			{role === "student" ? (
				<StudentGroups />
			) : role === "teacher" ? (
				<TeacherGroups />
			) : (
				<CardGroups data-title={t("allGroups")} />
			)}
		</SafeBoundary>
	);
}
