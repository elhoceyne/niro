import { SafeBoundary } from "@/Components/Resilience";
import { CardLevels } from "./CardLevels";

export function Levels() {
  return (
    <SafeBoundary title="Unable to load levels">
      <CardLevels data-title="All levels" />
    </SafeBoundary>
  );
}
