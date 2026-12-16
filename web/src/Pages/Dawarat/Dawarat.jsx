import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import moment from "moment";
import { ArrowRight, Building2, Clock, Ticket } from "lucide-react";
import api, { extractApiErrors } from "@/config/axios.js";
import { getFileUrl } from "@/services/files.js";
import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import { Footer } from "@/Components/Footers/Footer";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { EmptyState, SafeImage, SearchInput } from "@/Components/UI/Primitives";
import { formatCurrency, translateApiMessage } from "@/utils/i18nDynamic.js";
import { amphiWorkshop } from "@/assets/images";

function DawaratGridSkeleton({ count = 6 }) {
  const { t } = useTranslation();
  return (
    <div
      className="grid gap-6 md:grid-cols-2 lg:grid-cols-3"
      aria-busy="true"
      aria-label={t("loadingDawaratWorkshops")}
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="flex animate-pulse flex-col justify-between overflow-hidden rounded-[24px] border border-md-outline-variant bg-md-surface-lowest"
        >
          <div>
            <div className="relative border-b border-md-outline-variant bg-md-surface-container/50">
              <div className="aspect-16/10 w-full bg-skeleton" />
              <div className="absolute start-3 top-3 h-5 w-24 rounded-full bg-skeleton/80" />
            </div>

            <div className="space-y-3 p-5">
              <div className="space-y-1.5">
                <div className="h-4 w-3/4 rounded bg-skeleton" />
                <div className="h-3 w-1/2 rounded bg-skeleton" />
              </div>

              <div className="space-y-2 pt-0.5">
                <div className="flex items-center gap-2">
                  <div className="h-3.5 w-3.5 shrink-0 rounded bg-skeleton" />
                  <div className="h-3 w-36 rounded bg-skeleton" />
                </div>
                <div className="flex items-center gap-2">
                  <div className="h-3.5 w-3.5 shrink-0 rounded bg-skeleton" />
                  <div className="h-3 w-32 rounded bg-skeleton" />
                </div>
                <div className="flex items-center gap-2">
                  <div className="h-3.5 w-3.5 shrink-0 rounded bg-skeleton" />
                  <div className="h-3 w-28 rounded bg-skeleton" />
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-md-outline-variant bg-md-surface-low/60 px-5 py-3.5">
            <div className="space-y-1.5">
              <div className="h-2.5 w-14 rounded bg-skeleton" />
              <div className="h-4 w-20 rounded bg-skeleton" />
            </div>
            <div className="h-8 w-24 rounded-full bg-skeleton" />
          </div>
        </div>
      ))}
    </div>
  );
}

function formatLevel(level, allLevelsLabel) {
  if (!level) return allLevelsLabel;
  return [level.education, level.year, level.specialty].filter(Boolean).join(" ") || allLevelsLabel;
}

function getTeacherName(teacher, fallback) {
  const user = teacher?.user;
  return [user?.firstname, user?.lastname].filter(Boolean).join(" ").trim() || fallback;
}

export function Dawarat() {
  const { t, i18n } = useTranslation();
  const [dawarats, setDawarats] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [selectedLevel, setSelectedLevel] = useState("all");

  const dateLocale = i18n.language === "ar" ? "ar-DZ" : i18n.language === "fr" ? "fr-FR" : "en-US";
  const allLevelsLabel = t("commonAllLevels");
  const guestLecturerLabel = t("niroGuestLecturer");

  const schoolSlug = useMemo(() => {
    if (typeof window === "undefined") return "";
    return new URLSearchParams(window.location.search).get("school")?.trim() || "";
  }, []);

  const loadDawarats = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const { data } = await api.get("/dawarat/all-details", {
        params: { perPage: 30 },
        ...(schoolSlug ? { headers: { "X-School-Slug": schoolSlug } } : {}),
        silentAuth: true,
        silent: true,
      });
      const list = Array.isArray(data) ? data : (data?.data ?? []);
      setDawarats(list);
    } catch (err) {
      const { message } = extractApiErrors(err);
      setError(message ? translateApiMessage(message) : t("dawaratLoadErrorFallback"));
    } finally {
      setIsLoading(false);
    }
  }, [schoolSlug, t]);

  useEffect(() => {
    loadDawarats();
  }, [loadDawarats]);

  const levels = useMemo(() => {
    const map = new Map();
    for (const item of dawarats) {
      if (item?.level?.id) {
        map.set(String(item.level.id), formatLevel(item.level, allLevelsLabel));
      }
    }
    return Array.from(map.entries()).map(([id, label]) => ({ id, label }));
  }, [dawarats, allLevelsLabel]);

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
        getTeacherName(item.teacher, guestLecturerLabel),
        item.amphi?.name,
        formatLevel(item.level, allLevelsLabel),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
    });
  }, [dawarats, search, selectedLevel, allLevelsLabel, guestLecturerLabel]);

  const hasActiveFilters = Boolean(search || selectedLevel !== "all");

  return (
    <div className="flex min-h-screen w-full flex-col bg-md-surface text-foreground">
      <IndexNavbar />

      <section className="border-b border-md-outline-variant bg-md-surface-low py-12 sm:py-14">
        <div className="mx-auto grid max-w-6xl items-stretch gap-10 px-4 sm:px-6 lg:grid-cols-12">
          <div className="flex flex-col justify-center space-y-5 text-start lg:col-span-6">
            <h1 className="font-display text-3xl font-bold leading-[1.12] tracking-tight text-foreground sm:text-5xl">
              {t("dawaratHeadline")}
            </h1>
            <p className="max-w-xl text-base leading-relaxed text-muted">
              {t("dawaratHeroDesc")}
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <a
                href="#dawarat-catalog"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-full border border-primary bg-primary px-5 text-sm font-medium leading-none text-on-primary transition-[border-radius,background-color,border-color] hover:border-primary-hover hover:bg-primary-hover active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <span>{t("browseWorkshops")}</span>
                <ArrowRight className="h-4 w-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
              </a>
              <Link
                to="/program"
                className="inline-flex h-11 items-center justify-center rounded-full border border-md-outline-variant/60 bg-md-secondary-container px-5 text-sm font-medium leading-none text-md-on-secondary-container transition-[border-radius,background-color] hover:bg-md-surface-highest active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                {t("weeklyProgram")}
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded-[28px] border border-md-outline-variant bg-md-surface-lowest">
              <SafeImage
                src={amphiWorkshop}
                alt={t("dawaratHeroImageAlt")}
                className="h-full max-h-[340px] w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      <main id="dawarat-catalog" className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
        <div className="mb-8 grid grid-cols-1 gap-3 rounded-[20px] border border-md-outline-variant bg-md-surface-low p-4 md:grid-cols-12">
          <div className="md:col-span-8">
            <SearchInput
              id="dawarat-search"
              placeholder={t("dawaratSearchPlaceholder")}
              value={search}
              onChange={setSearch}
              ariaLabel={t("dawaratSearchPlaceholder")}
            />
          </div>
          <div className="md:col-span-4">
            <select
              aria-label={t("filterWorkshopsByLevel")}
              value={selectedLevel}
              onChange={(e) => setSelectedLevel(e.target.value)}
              className="h-9 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 text-sm text-foreground transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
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

        <SafeBoundary title={t("unableToDisplayDawaratCatalog")} onReset={loadDawarats}>
          {isLoading ? (
            <DawaratGridSkeleton count={6} />
          ) : error ? (
            <div
              role="alert"
              className="flex flex-col items-center justify-center gap-4 rounded-[24px] border border-danger/30 bg-danger/5 p-10 text-center"
            >
              <div className="space-y-1">
                <h2 className="font-display text-base font-semibold text-foreground">
                  {t("dawaratLoadError")}
                </h2>
                <p className="text-xs text-muted">{error}</p>
              </div>
              <ActionButton onClick={loadDawarats} variant="secondary" size="sm">
                {t("commonRetry")}
              </ActionButton>
            </div>
          ) : filtered.length === 0 ? (
            <EmptyState
              title={t("dawaratEmptyTitle")}
              description={
                hasActiveFilters
                  ? t("dawaratEmptyFilteredSub")
                  : t("dawaratEmptySub")
              }
              actionLabel={hasActiveFilters ? t("commonResetFilters") : undefined}
              onAction={
                hasActiveFilters
                  ? () => {
                      setSearch("");
                      setSelectedLevel("all");
                    }
                  : undefined
              }
            />
          ) : (
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {filtered.map((item) => {
                const coverPath = item.photos?.[0]?.url;
                const coverUrl = coverPath ? getFileUrl(coverPath) : amphiWorkshop;
                const teacherName = getTeacherName(item.teacher, guestLecturerLabel);
                const firstSession = item.sessions?.[0];
                const parsedStart = firstSession?.starts_at ? moment(firstSession.starts_at) : null;
                const sessionDate =
                  parsedStart && parsedStart.isValid()
                    ? new Intl.DateTimeFormat(dateLocale, {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                        hour12: false,
                      }).format(parsedStart.toDate())
                    : t("commonDateSoon");
                const activeTicketsCount =
                  item.tickets_count != null
                    ? Number(item.tickets_count)
                    : Array.isArray(item.tickets)
                      ? item.tickets.filter((tk) => tk.status !== "canceled").length
                      : 0;
                const remaining =
                  item.remaining_places != null
                    ? Number(item.remaining_places)
                    : typeof item.capacity === "number"
                      ? Math.max(0, item.capacity - activeTicketsCount)
                      : null;

                return (
                  <article
                    key={item.id}
                    className="flex flex-col justify-between overflow-hidden rounded-[24px] border border-md-outline-variant bg-md-surface-lowest text-start transition-colors hover:border-primary/45"
                  >
                    <div>
                      <div className="relative overflow-hidden border-b border-md-outline-variant bg-md-surface-container">
                        <SafeImage
                          src={coverUrl}
                          alt={item.module || item.name || t("dawaratWorkshopAlt")}
                          className="aspect-16/10 w-full object-cover"
                        />
                        <span className="absolute start-3 top-3 rounded-full border border-white/15 bg-slate-950/85 px-3 py-1 text-xs font-medium leading-none text-white">
                          {item.level ? formatLevel(item.level, allLevelsLabel) : t("commonAllLevels")}
                        </span>
                      </div>

                      <div className="space-y-3 p-5">
                        <div>
                          <h2 className="font-display text-base font-semibold text-foreground">
                            {item.module || item.name || t("intensiveWorkshop")}
                          </h2>
                          <p className="mt-0.5 text-xs text-muted">{t("dawaratWithTeacher", { teacher: teacherName })}</p>
                        </div>

                        <div className="space-y-1.5 text-xs text-muted">
                          <p className="flex items-center gap-2">
                            <Clock className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                            <span>{sessionDate}</span>
                          </p>
                          <p className="flex items-center gap-2">
                            <Building2 className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                            <span>{item.amphi?.name || item.annex || t("dawaratMainAmphi")}</span>
                          </p>
                          {remaining !== null ? (
                            <p className="font-mono-num flex items-center gap-2">
                              <Ticket className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                              <span>
                                {remaining > 0 ? t("dawaratSeatsRemaining", { count: remaining }) : t("dawaratWaitlist")}
                              </span>
                            </p>
                          ) : null}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 border-t border-md-outline-variant bg-md-surface-low/60 px-5 py-3.5">
                      <div>
                        <span className="block text-xs text-muted">{t("ticketFee")}</span>
                        <span className="font-mono-num text-sm font-bold text-foreground">
                          {item.price_per_month ? formatCurrency(item.price_per_month, "DZD") : t("dawaratFreeInquiry")}
                        </span>
                      </div>
                      <Link
                        to={`/dawarat/${item.id}/register`}
                        className="inline-flex h-8 shrink-0 items-center justify-center rounded-full border border-primary bg-primary px-4 text-xs font-medium leading-none whitespace-nowrap text-on-primary transition-[border-radius,background-color,border-color] hover:border-primary-hover hover:bg-primary-hover active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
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
