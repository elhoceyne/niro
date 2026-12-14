import { SafeBoundary } from "@/Components/Resilience";
import { CardParents } from "./CardParents";

export function Parents() {
	return (
		<SafeBoundary title="Unable to load parents">
			<CardParents />
		</SafeBoundary>
	);
}
