import { SafeBoundary } from "@/Components/Resilience";
import { CardUsers } from "./CardUsers";

export function Users() {
	return (
		<SafeBoundary title="Unable to load users">
			<CardUsers />
		</SafeBoundary>
	);
}
