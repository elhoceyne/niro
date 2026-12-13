import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api, { extractApiErrors } from "@/config/axios.js";
import {
  ActionButton,
  DetailSkeleton,
  FormErrorBanner,
  SafeBoundary,
} from "@/Components/Resilience";
import { CardLevels } from "./CardLevels";

export function Level() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [level, setLevel] = useState(null);
  const [isLoading, setIsLoading] = useState(Boolean(id));
  const [error, setError] = useState("");
  const requestIdRef = useRef(0);

  const loadLevel = useCallback(async () => {
    if (!id) return;
    const reqId = ++requestIdRef.current;
    setIsLoading(true);
    setError("");
    try {
      const { data } = await api.get(`/levels/${id}`);
      if (reqId !== requestIdRef.current) return;
      setLevel(data ?? null);
    } catch (err) {
      if (reqId !== requestIdRef.current) return;
      const { message } = extractApiErrors(err);
      setError(message);
    } finally {
      if (reqId === requestIdRef.current) {
        setIsLoading(false);
      }
    }
  }, [id]);

  useEffect(() => {
    if (!id) {
      setIsLoading(false);
      return;
    }
    loadLevel();
    return () => {
      requestIdRef.current += 1;
    };
  }, [id, loadLevel]);

  if (!id) {
    return <CardLevels data-title="All levels" />;
  }

  return (
    <SafeBoundary title="Unable to load level details" onReset={loadLevel}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-row items-center justify-between">
          <ActionButton variant="primary" onClick={() => navigate("/levels")}>
            <i className="fa-solid fa-arrow-left" /> Return to Levels
          </ActionButton>
          <h4 className="font-bold capitalize">
            {level
              ? [level.education, level.year ? `Year ${level.year}` : "", level.specialty]
                  .filter(Boolean)
                  .join(" - ")
              : "Level Details"}
          </h4>
        </div>

        {error && (
          <div className="flex flex-col gap-2">
            <FormErrorBanner message={error} />
            <div>
              <ActionButton variant="secondary" onClick={loadLevel}>
                Retry
              </ActionButton>
            </div>
          </div>
        )}

        {isLoading ? (
          <DetailSkeleton />
        ) : level ? (
          <div className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5 shadow-sm">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-lg bg-canvas p-4">
                <span className="text-xs font-semibold uppercase text-muted">Education</span>
                <p className="mt-1 font-bold capitalize text-foreground">{level.education}</p>
              </div>
              <div className="rounded-lg bg-canvas p-4">
                <span className="text-xs font-semibold uppercase text-muted">Year</span>
                <p className="mt-1 font-bold text-foreground">{level.year}</p>
              </div>
              <div className="rounded-lg bg-canvas p-4">
                <span className="text-xs font-semibold uppercase text-muted">Specialty</span>
                <p className="mt-1 font-bold text-foreground">{level.specialty || "—"}</p>
              </div>
            </div>

            <div className="overflow-auto rounded-lg border border-border bg-canvas">
              <table className="w-full border-collapse">
                <thead className="bg-surface">
                  <tr>
                    <th className="p-3 text-left text-xs font-semibold uppercase text-foreground">Group</th>
                    <th className="p-3 text-left text-xs font-semibold uppercase text-foreground">Module</th>
                    <th className="p-3 text-left text-xs font-semibold uppercase text-foreground">Type</th>
                    <th className="p-3 text-left text-xs font-semibold uppercase text-foreground">Capacity</th>
                    <th className="p-3 text-left text-xs font-semibold uppercase text-foreground">Price</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {(level.groups ?? []).length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-4 text-center text-sm text-muted">
                        No groups assigned to this level.
                      </td>
                    </tr>
                  ) : (
                    level.groups.map((grp) => (
                      <tr
                        key={grp.id}
                        onClick={() => navigate(`/groups/${grp.id}`)}
                        className="cursor-pointer hover:bg-accent"
                      >
                        <td className="p-3 font-semibold text-foreground">{grp.name}</td>
                        <td className="p-3 text-foreground">{grp.module}</td>
                        <td className="p-3 capitalize text-foreground">{grp.type}</td>
                        <td className="p-3 text-foreground">{grp.capacity}</td>
                        <td className="p-3 text-foreground">{grp.price_per_month}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}
      </div>
    </SafeBoundary>
  );
}
