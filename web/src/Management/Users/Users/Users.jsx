import { useTranslation } from "react-i18next";
import { SafeBoundary } from "@/Components/Resilience";
import { CardUsers } from "./CardUsers";

export function Users() {
	const { t } = useTranslation();
	return (
		<SafeBoundary title={t("unableToLoadUsers")}>
			<CardUsers />
		</SafeBoundary>
	);
}
