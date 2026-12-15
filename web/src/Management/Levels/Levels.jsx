import { useTranslation } from "react-i18next";
import { SafeBoundary } from "@/Components/Resilience";
import { CardLevels } from "./CardLevels";

export function Levels() {
  const { t } = useTranslation();

  return (
    <SafeBoundary title={t("levelsLoadError")}>
      <CardLevels data-title={t("allLevels")} />
    </SafeBoundary>
  );
}
