import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api, { extractApiErrors } from "@/config/axios.js";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { CardLevels } from "./CardLevels";

export function Level() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [level, setLevel] = useState(null);
  const [isLoading, setIsLoading] = useState(Boolean(id));
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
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

  const filteredGroups = useMemo(() => {
    const list = Array.isArray(level?.groups) ? level.groups : [];
    const q = search.trim().toLowerCase();
    if (!q) return list;
    return list.filter((grp) =>
      [grp.name, grp.module, grp.type]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(q)),
    );
  }, [level?.groups, search]);

  const columns = useMemo(
    () => [
      {
        key: "name",
        header: "Group",
        accessor: "name",
        cellClassName: "font-semibold",
        render: (grp) => grp.name || "—",
        skeletonWidth: "w-28",
      },
      {
        key: "module",
        header: "Module",
        accessor: "module",
        render: (grp) => grp.module || "—",
        skeletonWidth: "w-32",
      },
      {
        key: "type",
        header: "Type",
        accessor: "type",
        cellClassName: "capitalize",
        render: (grp) => grp.type || "—",
        skeletonWidth: "w-20",
      },
      {
        key: "capacity",
        header: "Capacity",
        accessor: "capacity",
        mono: true,
        render: (grp) => grp.capacity ?? "—",
        skeletonWidth: "w-16",
      },
      {
        key: "price_per_month",
        header: "Price",
        accessor: "price_per_month",
        mono: true,
        render: (grp) => grp.price_per_month ?? "—",
        skeletonWidth: "w-20",
      },
    ],
    [],
  );

  if (!id) {
    return <CardLevels data-title="All levels" />;
  }

  const levelTitle = level
    ? [level.education, level.year ? `Year ${level.year}` : "", level.specialty]
        .filter(Boolean)
        .join(" - ")
    : "Level Details";

  return (
    <SafeBoundary title="Unable to load level details" onReset={loadLevel}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
          <ActionButton variant="primary" size="sm" onClick={() => navigate("/levels")}>
            <i
              className="fa-solid fa-arrow-left inline-flex items-center justify-center leading-none rtl:rotate-180"
              aria-hidden="true"
            />
            <span>Return to Levels</span>
          </ActionButton>
          <h4 className="font-display text-lg font-semibold capitalize text-foreground">
            {levelTitle}
          </h4>
        </div>

        {level ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-border bg-surface p-4 text-start shadow-2xs">
              <span className="text-xs font-medium text-muted">Education</span>
              <p className="mt-1.5 text-base font-semibold capitalize text-foreground">
                {level.education || "—"}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-surface p-4 text-start shadow-2xs">
              <span className="text-xs font-medium text-muted">Year</span>
              <p className="font-mono-num mt-1.5 text-base font-semibold text-foreground">
                {level.year ?? "—"}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-surface p-4 text-start shadow-2xs">
              <span className="text-xs font-medium text-muted">Specialty</span>
              <p className="mt-1.5 text-base font-semibold text-foreground">
                {level.specialty || "—"}
              </p>
            </div>
          </div>
        ) : null}

        <DataTable
          title="Groups"
          subtitle={
            level
              ? `${(level.groups ?? []).length} assigned`
              : undefined
          }
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search groups..."
          searchId="level-groups-search"
          error={error}
          onRetry={loadLevel}
          loading={isLoading}
          skeletonRows={5}
          columns={columns}
          data={filteredGroups}
          rowKey={(grp, idx) => grp?.id ?? idx}
          onRowClick={(grp) => grp?.id && navigate(`/groups/${grp.id}`)}
          emptyMessage={
            search.trim()
              ? "No matching groups found."
              : "No groups assigned to this level."
          }
        />
      </div>
    </SafeBoundary>
  );
}
