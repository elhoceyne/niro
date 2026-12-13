import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import moment from "moment";
import { ArrowRight, Building2, Clock, Search, Ticket } from "lucide-react";
import api, { extractApiErrors } from "@/config/axios.js";
import { getFileUrl } from "@/services/files.js";
import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import { Footer } from "@/Components/Footers/Footer";
import { ActionButton, CardGridSkeleton, SafeBoundary } from "@/Components/Resilience";
import { SafeImage } from "@/Components/UI/Primitives";
import { amphiWorkshop } from "@/assets/images";

function formatLevel(level) {
  if (!level) return "All levels";
  return [level.education, level.year, level.specialty].filter(Boolean).join(" ") || "All levels";
}

function getTeacherName(teacher) {
  const user = teacher?.user;
  return [user?.firstname, user?.lastname].filter(Boolean).join(" ").trim() || "Niro Guest Lecturer";
}

export function Dawarat() {
  const { t } = useTranslation();
  const [dawarats, setDawarats] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [selectedLevel, setSelectedLevel] = useState("all");

  const loadDawarats = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const { data } = await api.get("/dawarat/all-details", {
        params: { perPage: 30 },
        silentAuth: true,
        silent: true,
      });
      const list = Array.isArray(data) ? data : (data?.data ?? []);
      setDawarats(list);
    } catch (err) {
      const { message } = extractApiErrors(err);
      setError(message || "Unable to load Dawarat workshops right now.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDawarats();
  }, [loadDawarats]);

  const levels = useMemo(() => {
    const map = new Map();
    for (const item of dawarats) {
      if (item?.level?.id) {
        map.set(String(item.level.id), formatLevel(item.level));
      }
    }
    return Array.from(map.entries()).map(([id, label]) => ({ id, label }));
  }, [dawarats]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    return dawarats.filter((item) => {
      if (selectedLevel !== "all" && String(item?.level?.id) !== selectedLevel) {
        return false;
      }
      if (!query) return true;
      const haystack = [
        item.name,
        item.module,
        getTeacherName(item.teacher),
        item.amphi?.name,
        formatLevel(item.level),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [dawarats, search, selectedLevel]);

  return (
    <div className="flex min-h-screen w-full flex-col bg-surface text-foreground">
      <IndexNavbar />

      <section className="border-b border-border bg-surface py-12 sm:py-14">
        <div className="mx-auto grid max-w-6xl items-stretch gap-10 px-4 sm:px-6 lg:grid-cols-12">
          <div className="flex flex-col justify-center space-y-5 lg:col-span-6">
            <div className="text-xs font-medium text-muted">
              {t("dawarat")} · {t("dawaratSubLabel")}
            </div>
            <h1 className="font-display text-3xl font-bold leading-[1.12] tracking-tight text-foreground sm:text-5xl">
              {t("dawaratHeadline")}
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-muted">
              {t("dawaratHeroDesc")}
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <a
                href="#dawarat-catalog"
                className="inline-flex items-center gap-1.5 rounded-md bg-primary px-5 py-2.5 text-sm font-medium text-on-primary transition-colors hover:bg-primary-hover"
              >
                <span>{t("browseWorkshops")}</span>
                <ArrowRight className="h-4 w-4 rtl:rotate-180" />
              </a>
              <Link
                to="/program"
                className="inline-flex items-center justify-center rounded-md border border-border bg-surface px-4 py-2.5 text-sm font-medium text-foreground transition-colors hover:bg-surface-elevated"
              >
                {t("weeklyProgram")}
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-lg border border-border bg-canvas">
              <SafeImage
                src={amphiWorkshop}
                alt="Niro Dawarat Amphitheater Workshop"
                className="h-full max-h-[340px] w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      <main id="dawarat-catalog" className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
        <div className="mb-8 grid grid-cols-1 gap-3 rounded-lg border border-border bg-canvas/60 p-4 md:grid-cols-12">
          <div className="relative md:col-span-8">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
            <input
              type="text"
              placeholder={t("dawaratSearchPlaceholder")}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-md border border-border bg-surface py-2 pe-3 ps-9 text-xs text-foreground placeholder:text-placeholder focus:border-primary focus:outline-none"
            />
          </div>
          <div className="md:col-span-4">
            <select
              aria-label="Filter workshops by level"
              value={selectedLevel}
              onChange={(e) => setSelectedLevel(e.target.value)}
              className="w-full rounded-md border border-border bg-surface px-3 py-2 text-xs text-foreground focus:border-primary focus:outline-none"
            >
              <option value="all">{t("commonAllLevels")}</option>
              {levels.map((lvl) => (
                <option key={lvl.id} value={lvl.id}>
                  {lvl.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <SafeBoundary title="Unable to display Dawarat catalog" onReset={loadDawarats}>
          {isLoading ? (
            <CardGridSkeleton count={6} />
          ) : error ? (
            <div className="flex flex-col items-center justify-center gap-4 rounded-lg border border-danger/30 bg-danger/5 p-10 text-center">
              <div className="space-y-1">
                <h2 className="font-display text-base font-semibold text-foreground">
                  {t("dawaratLoadError")}
                </h2>
                <p className="text-xs text-muted">{error}</p>
              </div>
              <ActionButton onClick={loadDawarats} variant="secondary">
                {t("commonRetry")}
              </ActionButton>
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border bg-canvas/40 p-12 text-center">
              <Ticket className="h-7 w-7 text-muted" />
              <div className="space-y-1">
                <h2 className="font-display text-sm font-semibold text-foreground">
                  {t("dawaratEmptyTitle")}
                </h2>
                <p className="text-xs text-muted">
                  {search || selectedLevel !== "all"
                    ? t("dawaratEmptyFilteredSub")
                    : t("dawaratEmptySub")}
                </p>
              </div>
              {search || selectedLevel !== "all" ? (
                <ActionButton
                  variant="secondary"
                  onClick={() => {
                    setSearch("");
                    setSelectedLevel("all");
                  }}
                >
                  {t("commonResetFilters")}
                </ActionButton>
              ) : null}
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {filtered.map((item) => {
                const coverPath = item.photos?.[0]?.url;
                const coverUrl = coverPath ? getFileUrl(coverPath) : amphiWorkshop;
                const teacherName = getTeacherName(item.teacher);
                const firstSession = item.sessions?.[0];
                const sessionDate = firstSession?.starts_at
                  ? moment(firstSession.starts_at).format("MMM D, YYYY · HH:mm")
                  : t("commonDateSoon");
                const ticketsCount = Array.isArray(item.tickets) ? item.tickets.length : 0;
                const remaining =
                  typeof item.capacity === "number"
                    ? Math.max(0, item.capacity - ticketsCount)
                    : null;

                return (
                  <article
                    key={item.id}
                    className="flex flex-col justify-between overflow-hidden rounded-lg border border-border bg-surface"
                  >
                    <div>
                      <div className="relative overflow-hidden border-b border-border bg-canvas">
                        <SafeImage
                          src={coverUrl}
                          alt={item.module || item.name || "Dawarat workshop"}
                          className="aspect-16/10 w-full object-cover"
                        />
                        <span className="absolute start-3 top-3 rounded-sm bg-slate-950/80 px-2.5 py-0.5 text-[11px] font-medium text-white">
                          {item.level ? formatLevel(item.level) : t("commonAllLevels")}
                        </span>
                      </div>

                      <div className="space-y-3 p-5">
                        <div>
                          <h2 className="font-display text-base font-semibold text-foreground">
                            {item.module || item.name || "Intensive Workshop"}
                          </h2>
                          <p className="mt-0.5 text-xs text-muted">{t("dawaratWithTeacher", { teacher: teacherName })}</p>
                        </div>

                        <div className="space-y-1.5 text-xs text-muted">
                          <p className="flex items-center gap-2">
                            <Clock className="h-3.5 w-3.5 text-primary" />
                            <span>{sessionDate}</span>
                          </p>
                          <p className="flex items-center gap-2">
                            <Building2 className="h-3.5 w-3.5 text-primary" />
                            <span>{item.amphi?.name || item.annex || t("dawaratMainAmphi")}</span>
                          </p>
                          {remaining !== null ? (
                            <p className="font-mono-num flex items-center gap-2">
                              <Ticket className="h-3.5 w-3.5 text-primary" />
                              <span>
                                {remaining > 0 ? t("dawaratSeatsRemaining", { count: remaining }) : t("dawaratWaitlist")}
                              </span>
                            </p>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 border-t border-border px-5 py-3.5">
                      <div>
                        <span className="block text-[11px] text-muted">{t("ticketFee")}</span>
                        <span className="font-mono-num text-sm font-bold text-foreground">
                          {item.price_per_month ? `${item.price_per_month} DZD` : t("dawaratFreeInquiry")}
                        </span>
                      </div>
                      <Link
                        to={`/dawarat/${item.id}/register`}
                        className="inline-flex items-center justify-center rounded-md bg-primary px-3.5 py-2 text-xs font-medium text-on-primary transition-colors hover:bg-primary-hover"
                      >
                        {t("reserveSeat")}
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </SafeBoundary>
      </main>

      <Footer />
    </div>
  );
}
