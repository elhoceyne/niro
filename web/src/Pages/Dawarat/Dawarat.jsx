import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import moment from "moment";
import api, { extractApiErrors } from "@/config/axios.js";
import { getFileUrl } from "@/services/files.js";
import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import { Footer } from "@/Components/Footers/Footer";
import { NiroLogo } from "@/Components/Brand/NiroLogo";
import { ActionButton, CardGridSkeleton, SafeBoundary } from "@/Components/Resilience";

const NAVBAR_CLASS =
  "z-50 w-full flex flex-wrap items-center justify-between bg-[#0b1f3a] text-white px-4 sm:px-8 lg:px-12 py-3 border-b border-white/10";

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
    <div className="flex min-h-screen w-full flex-col bg-canvas text-foreground">
      <IndexNavbar className={NAVBAR_CLASS} />

      <section className="border-b border-border bg-[#0b1f3a] px-4 py-12 text-white sm:px-8 lg:px-12 lg:py-16">
        <div className="mx-auto grid max-w-7xl items-center gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-7">
            <NiroLogo variant="white" size="md" subBrand={t("dawarat")} />
            <h1 className="font-display text-3xl font-bold leading-tight tracking-tight text-white sm:text-4xl lg:text-5xl">
              Intensive Dawarat Workshops & Exam Bootcamps
            </h1>
            <p className="max-w-2xl text-base leading-relaxed text-slate-200">
              Focused, high-impact amphitheater workshops led by senior Niro educators. Reserve your seat online in seconds.
            </p>
          </div>
          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-2xl border border-white/15 bg-white/5 p-2 shadow-xl">
              <div className="flex aspect-16/10 w-full flex-col items-center justify-center gap-3 rounded-xl border border-white/10 bg-gradient-to-br from-white/10 via-sky-500/10 to-amber-400/10 p-6 text-center">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-amber-300">
                  <i className="fa-solid fa-chalkboard-user text-xl" />
                </span>
                <span className="text-sm font-medium text-slate-200">
                  Niro Dawarat Amphitheater Showcase
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-8 lg:px-12">
        <div className="mb-8 grid grid-cols-1 gap-3 rounded-2xl border border-border bg-surface p-4 shadow-xs md:grid-cols-12">
          <div className="relative md:col-span-8">
            <i className="fa-solid fa-magnifying-glass pointer-events-none absolute start-3.5 top-1/2 -translate-y-1/2 text-xs text-muted" />
            <input
              type="text"
              placeholder="Search workshop topic, educator, or amphitheater..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-xl border border-border bg-canvas py-2.5 pe-3.5 ps-9 text-sm text-foreground placeholder:text-placeholder focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>
          <div className="md:col-span-4">
            <select
              aria-label="Filter workshops by level"
              value={selectedLevel}
              onChange={(e) => setSelectedLevel(e.target.value)}
              className="w-full rounded-xl border border-border bg-canvas px-3.5 py-2.5 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              <option value="all">All academic levels</option>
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
            <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-danger/30 bg-danger/5 p-10 text-center">
              <i className="fa-solid fa-triangle-exclamation text-2xl text-danger" />
              <div className="space-y-1">
                <h2 className="font-display text-lg font-bold text-foreground">
                  Could not load workshops
                </h2>
                <p className="text-sm text-muted">{error}</p>
              </div>
              <ActionButton variant="secondary" onClick={loadDawarats}>
                Retry
              </ActionButton>
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-4 rounded-2xl border border-border bg-surface p-12 text-center">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                <i className="fa-solid fa-ticket text-xl" />
              </span>
              <div className="space-y-1">
                <h2 className="font-display text-lg font-bold text-foreground">
                  No Dawarat workshops available
                </h2>
                <p className="text-sm text-muted">
                  {search || selectedLevel !== "all"
                    ? "Try resetting your filters to see all upcoming workshops."
                    : "New workshop sessions will open for reservation soon."}
                </p>
              </div>
              {(search || selectedLevel !== "all") && (
                <ActionButton
                  variant="secondary"
                  onClick={() => {
                    setSearch("");
                    setSelectedLevel("all");
                  }}
                >
                  Reset filters
                </ActionButton>
              )}
            </div>
          ) : (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {filtered.map((item) => {
                const coverPath = item.photos?.[0]?.url;
                const coverUrl = coverPath ? getFileUrl(coverPath) : "";
                const teacherName = getTeacherName(item.teacher);
                const firstSession = item.sessions?.[0];
                const sessionDate = firstSession?.starts_at
                  ? moment(firstSession.starts_at).format("MMM D, YYYY • HH:mm")
                  : "Date announced soon";
                const ticketsCount = Array.isArray(item.tickets) ? item.tickets.length : 0;
                const remaining =
                  typeof item.capacity === "number"
                    ? Math.max(0, item.capacity - ticketsCount)
                    : null;

                return (
                  <article
                    key={item.id}
                    className="flex flex-col justify-between overflow-hidden rounded-2xl border border-border bg-surface shadow-xs"
                  >
                    <div>
                      <div className="relative overflow-hidden">
                        {coverUrl ? (
                          <img
                            src={coverUrl}
                            alt={item.module || item.name || "Dawarat workshop"}
                            className="aspect-16/10 w-full object-cover"
                          />
                        ) : (
                          <div className="flex aspect-16/10 w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-amber-500/10 via-slate-100 to-blue-500/10 p-4 text-center">
                            <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-border/70 bg-surface text-primary shadow-xs">
                              <i className="fa-solid fa-chalkboard-user text-base" />
                            </span>
                            <span className="text-[11px] font-medium uppercase tracking-wider text-muted">
                              {item.module || "Workshop"}
                            </span>
                          </div>
                        )}
                        <span className="absolute start-3 top-3 rounded-full bg-slate-950/75 px-3 py-1 text-xs font-medium text-white">
                          {formatLevel(item.level)}
                        </span>
                      </div>

                      <div className="space-y-3 p-5">
                        <div>
                          <h2 className="font-display text-lg font-bold text-foreground">
                            {item.module || item.name || "Intensive Workshop"}
                          </h2>
                          <p className="mt-0.5 text-sm text-muted">
                            With {teacherName}
                          </p>
                        </div>

                        <div className="space-y-1.5 text-xs text-muted">
                          <p className="flex items-center gap-2">
                            <i className="fa-regular fa-clock w-4 text-primary" />
                            <span>{sessionDate}</span>
                          </p>
                          <p className="flex items-center gap-2">
                            <i className="fa-solid fa-building-columns w-4 text-primary" />
                            <span>{item.amphi?.name || item.annex || "Main Amphitheater"}</span>
                          </p>
                          {remaining !== null && (
                            <p className="flex items-center gap-2">
                              <i className="fa-solid fa-chair w-4 text-primary" />
                              <span>
                                {remaining > 0 ? `${remaining} seats remaining` : "Waitlist / Check availability"}
                              </span>
                            </p>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 border-t border-border px-5 py-4">
                      <div>
                        <span className="block text-[11px] text-muted">Ticket fee</span>
                        <span className="font-display text-base font-bold text-foreground">
                          {item.price_per_month ? `${item.price_per_month} DZD` : "Free / On inquiry"}
                        </span>
                      </div>
                      <Link
                        to={`/dawarat/${item.id}/register`}
                        className="inline-flex items-center justify-center rounded-xl bg-primary px-4 py-2 text-xs font-semibold text-on-primary transition-colors hover:bg-primary-hover"
                      >
                        Reserve Seat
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
