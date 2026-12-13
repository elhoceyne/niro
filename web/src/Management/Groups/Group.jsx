import { useNavigate, useParams } from "react-router-dom";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { InfoGroup } from "./InfoGroup";

export function Group() {
  const { id } = useParams();
  const navigate = useNavigate();

  return (
    <SafeBoundary title="Unable to load group">
      <div className="flex flex-col gap-4">
        <div className="flex flex-row items-center justify-between">
          <ActionButton variant="primary" onClick={() => navigate("/groups")}>
            <i className="fa-solid fa-arrow-left" /> Return to Groups
          </ActionButton>
          <h4 className="font-bold">Group Details</h4>
        </div>
        <InfoGroup id={id} />
      </div>
    </SafeBoundary>
  );
}
