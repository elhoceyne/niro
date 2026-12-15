import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import api, { extractApiErrors } from "@/config/axios.js";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { formatCurrency, translateApiMessage } from "@/utils/i18nDynamic.js";
import { CardLevels } from "./CardLevels";

const EDUCATION_KEYS = {
  preschool: "levelEduPreschool",
  "primary school": "levelEduPrimary",
  "middle school": "levelEduMiddle",
  "high school": "levelEduHigh",
  "higher education": "levelEduHigher",
};

const SPECIALTY_KEYS = {
  ccst: "levelSpecCcst",
  es: "levelSpecEs",
  ts: "levelSpecTs",
  mathematics: "levelSpecMath",
  ccl: "levelSpecCcl",
  literature: "levelSpecLit",
  languages: "levelSpecLang",
  philosophy: "levelSpecPhil",
};

const GROUP_TYPE_KEYS = {
  normal: "groupTypeNormal",
  special: "groupTypeSpecial",
  individual: "groupTypeIndividual",
  revision: "groupTypeRevision",
};

export function Level() {
  const { t } = useTranslation();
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
        header: t("groupSingle"),
        accessor: "name",
        cellClassName: "font-semibold",
        render: (grp) => grp.name || "—",
        skeletonWidth: "w-28",
      },
      {
        key: "module",
        header: t("groupModule"),
        accessor: "module",
        render: (grp) => grp.module || "—",
        skeletonWidth: "w-32",
      },
      {
        key: "type",
        header: t("groupType"),
        accessor: "type",
        cellClassName: "capitalize",
        render: (grp) => {
          const typeKey = grp.type
            ? GROUP_TYPE_KEYS[String(grp.type).trim().toLowerCase()]
            : null;
          return typeKey ? t(typeKey) : grp.type || "—";
        },
        skeletonWidth: "w-20",
      },
      {
        key: "capacity",
        header: t("groupCapacity"),
        accessor: "capacity",
        mono: true,
        render: (grp) => grp.capacity ?? "—",
        skeletonWidth: "w-16",
      },
      {
        key: "price_per_month",
        header: t("groupPrice"),
        accessor: "price_per_month",
        mono: true,
        render: (grp) =>
          grp.price_per_month != null
            ? formatCurrency(grp.price_per_month, "DZD")
            : "—",
        skeletonWidth: "w-20",
      },
    ],
    [t],
  );

  if (!id) {
    return <CardLevels data-title={t("allLevels")} />;
  }

  const eduKey = level?.education
    ? EDUCATION_KEYS[String(level.education).trim().toLowerCase()]
    : null;
  const specKey = level?.specialty
    ? SPECIALTY_KEYS[String(level.specialty).trim().toLowerCase()]
    : null;
  const eduDisplay = eduKey ? t(eduKey) : level?.education || "—";
  const specDisplay = specKey ? t(specKey) : level?.specialty || "—";

  const levelTitle = level
    ? [
        eduKey ? t(eduKey) : level.education,
        level.year ? t("levelYearNum", { number: level.year }) : "",
        specKey ? t(specKey) : level.specialty,
      ]
        .filter(Boolean)
        .join(" - ")
    : t("levelDetailsTitle");

  return (
    <SafeBoundary title={t("levelDetailsLoadError")} onReset={loadLevel}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-md-outline-variant pb-4">
          <ActionButton variant="primary" size="sm" onClick={() => navigate("/levels")}>
            <i
              className="fa-solid fa-arrow-left inline-flex items-center justify-center leading-none rtl:rotate-180"
              aria-hidden="true"
            />
            <span>{t("returnToLevels")}</span>
          </ActionButton>
          <h4 className="font-display text-lg font-semibold capitalize text-foreground">
            {levelTitle}
          </h4>
        </div>

        {level ? (
          <dl className="grid grid-cols-1 divide-y divide-md-outline-variant rounded-[24px] border border-md-outline-variant bg-md-surface-low sm:grid-cols-3 sm:divide-x sm:divide-y-0 rtl:sm:divide-x-reverse">
            <div className="p-4 text-start">
              <dt className="text-xs font-medium text-muted">{t("levelEducation")}</dt>
              <dd className="mt-1 text-base font-semibold capitalize text-foreground">
                {eduDisplay}
              </dd>
            </div>
            <div className="p-4 text-start">
              <dt className="text-xs font-medium text-muted">{t("levelYear")}</dt>
              <dd className="font-mono-num mt-1 text-base font-semibold text-foreground">
                {level.year ?? "—"}
              </dd>
            </div>
            <div className="p-4 text-start">
              <dt className="text-xs font-medium text-muted">{t("levelSpecialty")}</dt>
              <dd className="mt-1 text-base font-semibold text-foreground">
                {specDisplay}
              </dd>
            </div>
          </dl>
        ) : null}

        <DataTable
          title={t("groupsTitle")}
          subtitle={
            level
              ? t("levelAssignedCount", { count: (level.groups ?? []).length })
              : undefined
          }
          search={search}
          onSearchChange={setSearch}
          searchPlaceholder={t("searchGroupsPlaceholder")}
          searchId="level-groups-search"
          error={translateApiMessage(error)}
          onRetry={loadLevel}
          retryLabel={t("commonRetry")}
          loading={isLoading}
          skeletonRows={5}
          columns={columns}
          data={filteredGroups}
          rowKey={(grp, idx) => grp?.id ?? idx}
          onRowClick={(grp) => grp?.id && navigate(`/groups/${grp.id}`)}
          emptyMessage={
            search.trim()
              ? t("levelNoMatchingGroups")
              : t("levelNoAssignedGroups")
          }
        />
      </div>
    </SafeBoundary>
  );
}
