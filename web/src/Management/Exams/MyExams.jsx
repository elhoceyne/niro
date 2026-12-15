
import { useTranslation } from "react-i18next";
import { SafeBoundary } from "@/Components/Resilience";
import { EmptyState } from "@/Components/UI/Primitives";
import { MyExams as TeacherExams } from "@/Management/Users/Teachers/MyExams";
import { MyExams as StudentExams } from "@/Management/Users/Students/MyExams";

export function MyExams() {
	const { t } = useTranslation();
	const role = localStorage.getItem("role");

	return (
		<SafeBoundary title={t("examsLoadError")}>
			{role === "student" ? (
				<StudentExams />
			) : role === "teacher" ? (
				<TeacherExams />
			) : (
				<EmptyState
					title={t("myExamsUnavailableTitle")}
					description={t("myExamsUnavailableDesc")}
				/>
			)}
		</SafeBoundary>
	);
}
