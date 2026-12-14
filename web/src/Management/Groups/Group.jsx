import { ArrowLeft } from "lucide-react";
import { useNavigate, useParams } from "react-router-dom";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { SectionHeader } from "@/Components/UI/Primitives";
import { InfoGroup } from "./InfoGroup";

export function Group() {
  const { id } = useParams();
  const navigate = useNavigate();

  return (
    <SafeBoundary title="Unable to load group">
      <div className="flex w-full flex-col gap-5">
        <SectionHeader
          title="Group details"
          subtitle="Manage enrolled members, class sessions, and weekly schedule."
          action={
            <ActionButton
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => navigate("/groups")}
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
              <span>Return to groups</span>
            </ActionButton>
          }
        />
        <InfoGroup id={id} />
      </div>
    </SafeBoundary>
  );
}
