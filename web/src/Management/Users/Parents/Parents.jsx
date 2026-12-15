import { useTranslation } from "react-i18next";
import { SafeBoundary } from "@/Components/Resilience";
import { CardParents } from "./CardParents";

export function Parents() {
	const { t } = useTranslation();
	return (
		<SafeBoundary title={t("unableToLoadParents")}>
			<CardParents />
		</SafeBoundary>
	);
}
