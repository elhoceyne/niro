import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Link, useNavigate, useParams } from "react-router-dom";
import { z } from "zod";
import { ArrowLeft, Building2, CheckCircle2, Clock, Ticket } from "lucide-react";
import { extractApiErrors } from "@/config/axios.js";
import { DawaratPhotos } from "@/Components/Carousels/DawaratPhotos";
import { Footer } from "@/Components/Footers/Footer";
import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import { SelectOption } from "@/Components/Dropdowns/SelectOption";
import { Dialog } from "@/Components/UI/Dialog";
import { StatusBadge } from "@/Components/UI/Primitives";
import { fetchDawaratPublic, fetchDawaratSeating, reserveGuestTicket } from "@/services/dawarat.js";
import { fetchLevels } from "@/services/levels.js";
import { VenueSeatMap } from "../Amphitheaters/VenueSeatMap";
import { normalizeVenueLayout } from "../Amphitheaters/venueLayoutUtils";
import { useAsyncAction } from "@/hooks/useAsyncAction.js";
import { formatCurrency, translateApiMessage } from "@/utils/i18nDynamic.js";
import {
  ActionButton,
  FieldError,
  FormErrorBanner,
  SafeBoundary,
} from "@/Components/Resilience";
import { emailSchema, phoneSchema, validateSchema } from "@/utils/validation.js";

function buildReserveTicketSchema(t) {
  const req = (field) =>
    z
      .string({ error: t("valFieldRequired", { field }) })
      .trim()
      .min(1, t("valFieldRequired", { field }));

  return z.object({
    firstName: req(t("contactFirstName")),
    lastName: req(t("lastName")),
    name: req(t("fullName")),
    email: emailSchema,
    phone_numbers: phoneSchema,
    gender: z.enum(["male", "female"], { message: t("valSelectValidGender") }),
    level_id: z
      .union([z.string(), z.number()], { required_error: t("valFieldRequired", { field: t("level") }) })
      .transform((val) => String(val ?? "").trim())
      .refine((val) => val.length > 0, t("valFieldRequired", { field: t("level") })),
  });
}

const getInputClassName = (hasError) =>
  `h-9 w-full rounded-xl border bg-md-surface-lowest px-3 text-sm text-foreground placeholder:text-placeholder transition-colors focus:outline-none focus:ring-2 ${
    hasError
      ? "border-danger focus:border-danger focus:ring-danger/20"
      : "border-md-outline-variant focus:border-primary focus:ring-primary/20"
  }`;

const labelCls = "mb-1.5 block text-xs font-medium text-foreground";

function formatFee(value, freeLabel) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric) || numeric <= 0) return freeLabel;
  return formatCurrency(numeric, "DZD");
}

function formatSessionStart(value, locale) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat(locale, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);
}

function WorkshopCardSkeleton() {
  const { t } = useTranslation();
  return (
    <div
      className="animate-pulse space-y-4 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5"
      aria-busy="true"
      aria-label={t("loadingWorkshopDetails")}
    >
      <div className="aspect-square w-full rounded-[20px] bg-skeleton" />
      <div className="space-y-3 border-t border-md-outline-variant pt-4">
        <div className="flex flex-wrap gap-2">
          <div className="h-5 w-24 rounded-full bg-skeleton" />
          <div className="h-5 w-20 rounded-full bg-skeleton" />
        </div>
        <div className="flex items-start justify-between gap-4">
          <div className="space-y-2 flex-1">
            <div className="h-5 w-3/4 rounded bg-skeleton" />
            <div className="h-3.5 w-1/2 rounded bg-skeleton" />
          </div>
          <div className="h-5 w-24 rounded bg-skeleton" />
        </div>
        <div className="space-y-2 pt-1">
          <div className="h-3.5 w-2/3 rounded bg-skeleton" />
          <div className="h-3.5 w-1/2 rounded bg-skeleton" />
        </div>
      </div>
    </div>
  );
}

export function ReserveTicket() {
  const { t, i18n } = useTranslation();
  const { id } = useParams();
  const navigate = useNavigate();
  const reserveTicketSchema = useMemo(() => buildReserveTicketSchema(t), [t]);
  const dateLocale = i18n.language === "ar" ? "ar-DZ" : i18n.language === "fr" ? "fr-FR" : "en-US";

  const [gender, setGender] = useState("male");
  const [email, setEmail] = useState("");
  const [phone_numbers, setPhones] = useState("");
  const [dawarat, setDawarat] = useState({});
  const [loadingDawarat, setLoadingDawarat] = useState(true);
  const [dawaratError, setDawaratError] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [level_id, setLevelId] = useState("");
  const [levels, setLevels] = useState([]);
  const [loadingLevels, setLoadingLevels] = useState(true);
  const [levelsError, setLevelsError] = useState("");
  const [levelPage, setLevelPage] = useState(1);
  const [levelLastPage, setLevelLastPage] = useState(1);
  const [levelSearch, setLevelSearch] = useState("");
  const [clientErrors, setClientErrors] = useState({});
  const [clientBanner, setClientBanner] = useState("");
  const [confirmationOpen, setConfirmationOpen] = useState(false);
  const [submittedReservation, setSubmittedReservation] = useState(null);
  const [bookedSeats, setBookedSeats] = useState([]);
  const [selectedSeat, setSelectedSeat] = useState(null);

  const {
    execute,
    isPending,
    error: serverError,
    fieldErrors: serverFieldErrors,
    setError: setServerError,
    setFieldErrors: setServerFieldErrors,
  } = useAsyncAction((payload) => reserveGuestTicket(payload), {
    toastOnError: true,
  });

  const clearFieldError = (...fields) => {
    setClientErrors((prev) => {
      if (!fields.some((field) => prev[field])) return prev;
      const next = { ...prev };
      for (const field of fields) delete next[field];
      return next;
    });
    if (clientBanner) setClientBanner("");
    if (serverError) setServerError("");
    setServerFieldErrors((prev) => {
      if (!prev || !fields.some((field) => prev[field] || prev[field.toLowerCase()])) {
        return prev;
      }
      const next = { ...prev };
      for (const field of fields) {
        delete next[field];
        delete next[field.toLowerCase()];
      }
      return next;
    });
  };

  const loadDawarat = useCallback(async () => {
    if (!id) {
      setDawaratError(t("noWorkshopIdentifier"));
      setLoadingDawarat(false);
      return;
    }
    setLoadingDawarat(true);
    setDawaratError("");
    try {
      const seatingPayload = await fetchDawaratSeating(id).catch(() => null);
      if (seatingPayload?.dawarat) {
        const d = seatingPayload.dawarat;
        setDawarat({ ...d, amphi: seatingPayload.amphi ?? d.amphi, pictures: d.photos });
        setBookedSeats(Array.isArray(seatingPayload.booked_seats) ? seatingPayload.booked_seats : []);
      } else {
        const data = await fetchDawaratPublic(id);
        setDawarat({ ...data, pictures: data?.photos });
        setBookedSeats(Array.isArray(data?.tickets) ? data.tickets : []);
      }
    } catch (err) {
      const { message } = extractApiErrors(err);
      setDawaratError(message ? translateApiMessage(message) : t("workshopLoadError"));
    } finally {
      setLoadingDawarat(false);
    }
  }, [id, t]);

  useEffect(() => {
    loadDawarat();
  }, [loadDawarat]);

  const loadLevels = useCallback(async () => {
    setLoadingLevels(true);
    setLevelsError("");
    try {
      const res = await fetchLevels({ page: levelPage, search: levelSearch });
      setLevels(
        (res?.data ?? []).map((item) => ({
          ...item,
          label: `${item.education ? item.education + " " : ""}${item.year ? item.year + " " : ""}${item.specialty ?? ""}`,
        }))
      );
      setLevelLastPage(res?.last_page ?? 1);
    } catch (err) {
      const { message } = extractApiErrors(err);
      setLevelsError(message ? translateApiMessage(message) : t("levelsLoadError"));
    } finally {
      setLoadingLevels(false);
    }
  }, [levelPage, levelSearch, t]);

  useEffect(() => {
    loadLevels();
  }, [loadLevels]);

  const hasClientErrors = Object.keys(clientErrors).length > 0;
  const fieldErrors = hasClientErrors ? clientErrors : serverFieldErrors ?? {};
  const bannerError = clientBanner || (!hasClientErrors ? serverError : "");

  const workshopTitle = dawarat.module || dawarat.name || t("dawaratWorkshopAlt");
  const levelLabel = [dawarat.level?.education, dawarat.level?.year, dawarat.level?.specialty]
    .filter(Boolean)
    .join(" ");
  const venueLabel = dawarat.amphi?.name || dawarat.annex || "";
  const firstSessionLabel = formatSessionStart(dawarat.sessions?.[0]?.starts_at, dateLocale);
  const ticketsCount = Array.isArray(dawarat.tickets)
    ? dawarat.tickets.length
    : Number(dawarat.tickets_count ?? bookedSeats.length ?? 0);
  const remainingSeats =
    typeof dawarat.remaining_places === "number"
      ? dawarat.remaining_places
      : typeof dawarat.capacity === "number"
        ? Math.max(0, dawarat.capacity - ticketsCount)
        : null;

  const venueLayout = useMemo(() => {
    if (!dawarat?.amphi) return null;
    return normalizeVenueLayout(dawarat.amphi);
  }, [dawarat?.amphi]);

  const handleCloseConfirmation = () => {
    setConfirmationOpen(false);
    navigate("/");
  };

  const handleBrowseWorkshops = () => {
    setConfirmationOpen(false);
    navigate("/dawarat");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const fullName = `${lastName} ${firstName}`.trim();
    const validation = validateSchema(reserveTicketSchema, {
      firstName,
      lastName,
      name: fullName,
      email,
      phone_numbers,
      gender,
      level_id,
    });

    if (!validation.success) {
      setClientErrors(validation.fieldErrors);
      setClientBanner(validation.message);
      return;
    }

    if (venueLayout && (remainingSeats === null || remainingSeats > 0) && !selectedSeat) {
      setClientBanner(
        t("venueSelectSeatRequired", {
          defaultValue: "Please click an available seat on the seating map to book your place.",
        })
      );
      return;
    }

    setClientErrors({});
    setClientBanner("");

    const result = await execute({
      name: validation.data.name,
      firstname: validation.data.firstName,
      lastname: validation.data.lastName,
      email: validation.data.email,
      phone_numbers: validation.data.phone_numbers,
      gender: validation.data.gender,
      level_id: validation.data.level_id,
      dawarat_id: dawarat.id,
      ...(selectedSeat
        ? {
            row: selectedSeat.row,
            seat: selectedSeat.seat,
            seat_key: selectedSeat.seatKey,
            seat_label: selectedSeat.seatLabel,
            level_name: selectedSeat.levelName,
            section_name: selectedSeat.sectionName,
          }
        : {}),
    });

    if (result?.success) {
      setSubmittedReservation({
        name: validation.data.name,
        email: validation.data.email,
        phone: validation.data.phone_numbers,
        workshop: workshopTitle,
        seatLabel: selectedSeat?.seatLabel || null,
        fee: formatFee(dawarat.price_per_month, t("free")),
      });
      setSelectedSeat(null);
      await loadDawarat();
      setConfirmationOpen(true);
    } else if (result?.error) {
      // Refresh live seat availability in case of a 409 seat booking conflict
      await loadDawarat();
    }
  };

  const lastNameError = fieldErrors.lastName || fieldErrors.lastname;
  const firstNameError = fieldErrors.firstName || fieldErrors.firstname || fieldErrors.name;

  return (
    <div className="flex min-h-screen w-full flex-col bg-md-surface text-foreground">
      <IndexNavbar />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <div className="mb-6 flex items-center justify-between gap-4">
          <Link
            to="/dawarat"
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-md-outline-variant bg-md-surface-lowest px-4 text-xs font-medium leading-none text-foreground transition-[border-radius,background-color,border-color] hover:border-md-outline hover:bg-md-surface-high active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
            <span>{t("allDawaratWorkshops")}</span>
          </Link>
        </div>

        <SafeBoundary variant="section" title={t("reservationError")} onReset={loadDawarat}>
          {venueLayout ? (
            <div className="mb-8 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Ticket className="h-4 w-4 text-primary" aria-hidden="true" />
                  <h2 className="font-display text-base font-semibold text-foreground">
                    {t("venueChoosePlaceTitle", { defaultValue: "Select Your Exact Seat" })}
                  </h2>
                </div>
                {selectedSeat ? (
                  <StatusBadge tone="warning">{selectedSeat.seatLabel}</StatusBadge>
                ) : (
                  <StatusBadge tone="neutral">
                    {t("venueNoSeatSelectedYet", { defaultValue: "No seat selected yet" })}
                  </StatusBadge>
                )}
              </div>
              <VenueSeatMap
                layout={venueLayout}
                mode="book"
                bookedSeats={bookedSeats}
                selectedSeatKey={selectedSeat?.seatKey || null}
                onSelectSeat={(seatObj) => {
                  setSelectedSeat(seatObj);
                  if (clientBanner) setClientBanner("");
                }}
                onClearSeat={() => setSelectedSeat(null)}
                pricePerSeat={dawarat.price_per_month}
              />
            </div>
          ) : null}

          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
            <div className="lg:col-span-5">
              {loadingDawarat ? (
                <WorkshopCardSkeleton />
              ) : dawaratError || !dawarat?.id ? (
                <div
                  role="alert"
                  className="flex flex-col items-center justify-center gap-4 rounded-[24px] border border-danger/30 bg-danger/5 p-8 text-center"
                >
                  <div className="space-y-1">
                    <h1 className="font-display text-base font-semibold text-foreground">
                      {t("workshopUnavailable")}
                    </h1>
                    <p className="text-xs text-muted">
                      {dawaratError || t("workshopUnavailableDesc")}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <ActionButton variant="secondary" size="md" onClick={loadDawarat}>
                      {t("commonRetry")}
                    </ActionButton>
                    <Link
                      to="/dawarat"
                      className="inline-flex h-9 items-center justify-center rounded-full border border-primary bg-primary px-4 text-xs font-medium leading-none text-on-primary transition-[border-radius,background-color,border-color] hover:border-primary-hover hover:bg-primary-hover active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                      {t("backToDawarat")}
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="space-y-4 overflow-hidden rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5">
                  <div className="aspect-square overflow-hidden rounded-[20px] border border-md-outline-variant bg-md-surface-container">
                    <SafeBoundary variant="inline" fallback={null}>
                      <DawaratPhotos key={dawarat.id} product={dawarat} />
                    </SafeBoundary>
                  </div>

                  <div className="space-y-3 border-t border-md-outline-variant pt-4">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge tone="primary">{levelLabel || t("workshop")}</StatusBadge>
                      {remainingSeats !== null ? (
                        <StatusBadge tone={remainingSeats > 0 ? "success" : "warning"}>
                          <span className="font-mono-num">
                            {remainingSeats > 0 ? t("seatsLeft", { count: remainingSeats }) : t("waitlist")}
                          </span>
                        </StatusBadge>
                      ) : null}
                    </div>

                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <h1 className="font-display text-lg font-semibold text-foreground">
                          {workshopTitle}
                        </h1>
                        {dawarat.teacher?.user?.firstname ? (
                          <p className="mt-0.5 text-xs text-muted">
                            {t("dawaratWithTeacher", {
                              teacher: `${dawarat.teacher.user.firstname} ${dawarat.teacher.user.lastname || ""}`.trim(),
                            })}
                          </p>
                        ) : null}
                      </div>
                      <div className="font-mono-num shrink-0 text-base font-bold text-primary whitespace-nowrap">
                        {formatFee(dawarat.price_per_month, t("free"))}
                      </div>
                    </div>

                    {firstSessionLabel || venueLabel ? (
                      <div className="space-y-1.5 border-t border-md-outline-variant/70 pt-3 text-xs text-muted">
                        {firstSessionLabel ? (
                          <p className="flex items-center gap-2">
                            <Clock className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                            <span>{firstSessionLabel}</span>
                          </p>
                        ) : null}
                        {venueLabel ? (
                          <p className="flex items-center gap-2">
                            <Building2 className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
                            <span>{venueLabel}</span>
                          </p>
                        ) : null}
                      </div>
                    ) : null}
                  </div>
                </div>
              )}
            </div>

            <form
              onSubmit={handleSubmit}
              noValidate
              className="space-y-4 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-6 lg:col-span-7"
            >
              <div className="border-b border-md-outline-variant pb-4">
                <h2 className="font-display text-xl font-bold text-foreground">
                  {t("reserveWorkshopSeat")}
                </h2>
                <p className="mt-1 text-xs text-muted">
                  {t("reserveWorkshopSeatSub")}
                </p>
              </div>

              <FormErrorBanner message={bannerError} />

              <div>
                <label className={labelCls}>{t("academicLevel")}</label>
                <SelectOption
                  dataLabel="reserve-level"
                  value={level_id}
                  placeholder={loadingLevels ? t("loadingAcademicLevels") : t("selectAcademicLevel")}
                  onChange={(option) => {
                    setLevelId(option?.id || "");
                    clearFieldError("level_id");
                  }}
                  data={levels}
                  page={levelPage}
                  setPage={setLevelPage}
                  withPagination={true}
                  lastPage={levelLastPage}
                  setSearch={(val) => {
                    setLevelPage(1);
                    setLevelSearch(val);
                  }}
                />
                <FieldError error={fieldErrors.level_id} />
                {levelsError ? (
                  <p role="alert" className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-danger">
                    <span>{levelsError}</span>
                    <ActionButton
                      type="button"
                      variant="danger-subtle"
                      size="xs"
                      onClick={loadLevels}
                    >
                      {t("commonRetry")}
                    </ActionButton>
                  </p>
                ) : null}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className={labelCls} htmlFor="reserve-lastname">
                    {t("lastName")}
                  </label>
                  <input
                    id="reserve-lastname"
                    data-label="reserve-lastname"
                    type="text"
                    autoComplete="family-name"
                    className={getInputClassName(Boolean(lastNameError))}
                    placeholder={t("lastName")}
                    aria-invalid={Boolean(lastNameError) || undefined}
                    onChange={(e) => {
                      setLastName(e.target.value);
                      clearFieldError("lastName", "name");
                    }}
                    value={lastName}
                  />
                  <FieldError error={lastNameError} />
                </div>

                <div>
                  <label className={labelCls} htmlFor="reserve-firstname">
                    {t("contactFirstName")}
                  </label>
                  <input
                    id="reserve-firstname"
                    data-label="reserve-firstname"
                    type="text"
                    autoComplete="given-name"
                    className={getInputClassName(Boolean(firstNameError))}
                    placeholder={t("contactFirstName")}
                    aria-invalid={Boolean(firstNameError) || undefined}
                    onChange={(e) => {
                      setFirstName(e.target.value);
                      clearFieldError("firstName", "name");
                    }}
                    value={firstName}
                  />
                  <FieldError error={firstNameError} />
                </div>
              </div>

              <div>
                <label className={labelCls} htmlFor="reserve-phone">
                  {t("contactPhoneNumber")}
                </label>
                <input
                  id="reserve-phone"
                  data-label="reserve-phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  className={getInputClassName(Boolean(fieldErrors.phone_numbers))}
                  placeholder={t("phonePlaceholder")}
                  aria-invalid={Boolean(fieldErrors.phone_numbers) || undefined}
                  value={phone_numbers}
                  onChange={(e) => {
                    setPhones(e.target.value);
                    clearFieldError("phone_numbers");
                  }}
                />
                <FieldError error={fieldErrors.phone_numbers} />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className={labelCls} htmlFor="reserve-email">
                    {t("authEmailLabel")}
                  </label>
                  <input
                    id="reserve-email"
                    data-label="reserve-email"
                    type="email"
                    autoComplete="email"
                    className={getInputClassName(Boolean(fieldErrors.email))}
                    placeholder={t("emailPlaceholder")}
                    aria-invalid={Boolean(fieldErrors.email) || undefined}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      clearFieldError("email");
                    }}
                    value={email}
                  />
                  <FieldError error={fieldErrors.email} />
                </div>

                <div>
                  <label className={labelCls} htmlFor="reserve-gender">
                    {t("colGender")}
                  </label>
                  <select
                    id="reserve-gender"
                    data-label="reserve-gender"
                    className={getInputClassName(Boolean(fieldErrors.gender))}
                    aria-invalid={Boolean(fieldErrors.gender) || undefined}
                    onChange={(e) => {
                      setGender(e.target.value);
                      clearFieldError("gender");
                    }}
                    value={gender}
                  >
                    <option value="">{t("selectGender")}</option>
                    <option value="male">{t("genderMale")}</option>
                    <option value="female">{t("genderFemale")}</option>
                  </select>
                  <FieldError error={fieldErrors.gender} />
                </div>
              </div>

              <ActionButton
                type="submit"
                dataLabel="reserve-submit"
                size="lg"
                loading={isPending}
                disabled={loadingDawarat || !dawarat?.id}
                loadingText={t("reserving")}
                className="w-full"
              >
                {t("reserveTicketNow")}
              </ActionButton>
            </form>
          </div>
        </SafeBoundary>
      </main>

      <Footer />

      <Dialog
        open={confirmationOpen}
        onClose={handleCloseConfirmation}
        size="sm"
        closeLabel={t("close")}
        title={t("reservationConfirmed")}
        subtitle={t("reservationConfirmedSub")}
        footer={
          <>
            <ActionButton variant="secondary" size="md" onClick={handleBrowseWorkshops}>
              {t("browseWorkshops")}
            </ActionButton>
            <ActionButton variant="primary" size="md" onClick={handleCloseConfirmation}>
              {t("backToHome")}
            </ActionButton>
          </>
        }
      >
        <div className="w-full space-y-4">
          <div className="flex items-start gap-3 rounded-[20px] border border-success/30 bg-success/10 p-3.5">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-success" aria-hidden="true" />
            <div className="space-y-1 text-xs">
              <p className="font-semibold text-foreground">
                {t("ticketReservedSuccess")}
              </p>
              <p className="text-muted">
                {t("ticketReservedSuccessDesc", {
                  workshop: submittedReservation?.workshop || workshopTitle,
                })}
              </p>
            </div>
          </div>

          {submittedReservation ? (
            <dl className="divide-y divide-border rounded-[20px] border border-md-outline-variant bg-md-surface-low text-xs">
              <div className="flex items-center justify-between gap-4 px-3.5 py-2.5">
                <dt className="text-muted">{t("attendee")}</dt>
                <dd className="font-medium text-foreground text-end">{submittedReservation.name}</dd>
              </div>
              <div className="flex items-center justify-between gap-4 px-3.5 py-2.5">
                <dt className="text-muted">{t("colEmail")}</dt>
                <dd className="font-medium text-foreground text-end">{submittedReservation.email}</dd>
              </div>
              <div className="flex items-center justify-between gap-4 px-3.5 py-2.5">
                <dt className="text-muted">{t("phone")}</dt>
                <dd className="font-mono-num font-medium text-foreground text-end">{submittedReservation.phone}</dd>
              </div>
              <div className="flex items-center justify-between gap-4 px-3.5 py-2.5">
                <dt className="text-muted">{t("workshopFee")}</dt>
                <dd className="font-mono-num font-bold text-primary text-end">{submittedReservation.fee}</dd>
              </div>
              {submittedReservation.seatLabel ? (
                <div className="flex items-center justify-between gap-4 px-3.5 py-2.5">
                  <dt className="text-muted">{t("rowSeatHeader")}</dt>
                  <dd className="font-semibold text-foreground text-end">{submittedReservation.seatLabel}</dd>
                </div>
              ) : null}
            </dl>
          ) : null}
        </div>
      </Dialog>
    </div>
  );
}
