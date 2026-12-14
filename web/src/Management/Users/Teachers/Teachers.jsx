import { SafeBoundary } from "@/Components/Resilience";
import { CardTeachers } from "./CardTeachers";

export function Teachers() {
	return (
		<SafeBoundary title="Unable to load teachers">
			<CardTeachers />
		</SafeBoundary>
	);
}
