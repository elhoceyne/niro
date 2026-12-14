
import { SafeBoundary } from "@/Components/Resilience";
import { EmptyState } from "@/Components/UI/Primitives";
import { MyExams as TeacherExams } from "@/Management/Users/Teachers/MyExams";
import { MyExams as StudentExams } from "@/Management/Users/Students/MyExams";

export function MyExams() {
	const role = localStorage.getItem("role");

	return (
		<SafeBoundary title="Unable to load exams">
			{role === "student" ? (
				<StudentExams />
			) : role === "teacher" ? (
				<TeacherExams />
			) : (
				<EmptyState
					title="Exams unavailable"
					description="This view is only available for student and teacher accounts."
				/>
			)}
		</SafeBoundary>
	);
}
