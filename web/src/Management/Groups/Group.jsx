import { ArrowLeft } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { SectionHeader } from "@/Components/UI/Primitives";
import { InfoGroup } from "./InfoGroup";

export function Group() {
  const { t } = useTranslation();
  const { id } = useParams();
  const navigate = useNavigate();

  return (
    <SafeBoundary title={t("groupLoadError")}>
      <div className="flex w-full flex-col gap-5">
        <SectionHeader
          title={t("groupDetailsTitle")}
          subtitle={t("groupDetailsSub")}
          action={
            <ActionButton
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => navigate("/groups")}
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
              <span>{t("returnToGroups")}</span>
            </ActionButton>
          }
        />
        <InfoGroup id={id} />
      </div>
    </SafeBoundary>
  );
}
