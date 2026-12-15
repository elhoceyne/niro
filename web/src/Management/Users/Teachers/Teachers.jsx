import { useTranslation } from "react-i18next";
import { SafeBoundary } from "@/Components/Resilience";
import { CardTeachers } from "./CardTeachers";

export function Teachers() {
	const { t } = useTranslation();
	return (
		<SafeBoundary title={t("unableToLoadTeachers")}>
			<CardTeachers />
		</SafeBoundary>
	);
}
