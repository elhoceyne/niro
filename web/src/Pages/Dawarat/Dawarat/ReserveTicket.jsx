import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { z } from "zod";
import Swal from "sweetalert2";
import { ArrowLeft } from "lucide-react";
import { extractApiErrors } from "@/config/axios.js";
import { DawaratPhotos } from "@/Components/Carousels/DawaratPhotos";
import { Footer } from "@/Components/Footers/Footer";
import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import { SelectOption } from "@/Components/Dropdowns/SelectOption";
import { fetchDawaratPublic, reserveGuestTicket } from "@/services/dawarat.js";
import { fetchLevels } from "@/services/levels.js";
import { useAsyncAction } from "@/hooks/useAsyncAction.js";
import {
  ActionButton,
  DetailSkeleton,
  FieldError,
  FormErrorBanner,
  SafeBoundary,
} from "@/Components/Resilience";
import { emailSchema, phoneSchema, requiredString, validateSchema } from "@/utils/validation.js";

const reserveTicketSchema = z.object({
  firstName: requiredString("First name"),
  lastName: requiredString("Last name"),
  name: requiredString("Full name"),
  email: emailSchema,
  phone_numbers: phoneSchema,
  gender: z.enum(["male", "female"], { message: "Select a valid gender" }),
  level_id: z
    .union([z.string(), z.number()], { required_error: "Level is required" })
    .transform((val) => String(val ?? "").trim())
    .refine((val) => val.length > 0, "Level is required"),
});

const inputCls =
  "mt-1.5 w-full rounded-md border border-border bg-canvas px-3 py-2 text-xs text-foreground placeholder:text-placeholder focus:border-primary focus:outline-none";

export function ReserveTicket() {
  const { id } = useParams();
  const navigate = useNavigate();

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
  const [levelsError, setLevelsError] = useState("");
  const [levelPage, setLevelPage] = useState(1);
  const [levelLastPage, setLevelLastPage] = useState(1);
  const [levelSearch, setLevelSearch] = useState("");
  const [clientErrors, setClientErrors] = useState({});
  const [clientBanner, setClientBanner] = useState("");

  const {
    execute,
    isPending,
    error: serverError,
    fieldErrors: serverFieldErrors,
  } = useAsyncAction(
    (payload) => reserveGuestTicket(payload),
    {
      toastOnError: true,
      onSuccess: () => {
        Swal.fire({
          title: "Success!",
          text: "Ticket reservation successfully",
          icon: "success",
          showConfirmButton: false,
          timer: 3000,
          didClose: () => navigate("/"),
        });
      },
    }
  );

  const clearFieldError = (field) => {
    if (clientErrors[field]) {
      setClientErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (clientBanner) setClientBanner("");
  };

  const loadDawarat = useCallback(async () => {
    if (!id) {
      setDawaratError("No workshop identifier was provided.");
      setLoadingDawarat(false);
      return;
    }
    setLoadingDawarat(true);
    setDawaratError("");
    try {
      const data = await fetchDawaratPublic(id);
      setDawarat({ ...data, pictures: data?.photos });
    } catch (err) {
      const { message } = extractApiErrors(err);
      setDawaratError(message || "Unable to load this workshop right now.");
    } finally {
      setLoadingDawarat(false);
    }
  }, [id]);

  useEffect(() => {
    loadDawarat();
  }, [loadDawarat]);

  const loadLevels = useCallback(async () => {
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
      setLevelsError(message || "Unable to load academic levels.");
    }
  }, [levelPage, levelSearch]);

  useEffect(() => {
    loadLevels();
  }, [loadLevels]);

  const hasClientErrors = Object.keys(clientErrors).length > 0;
  const fieldErrors = hasClientErrors ? clientErrors : serverFieldErrors ?? {};
  const bannerError = clientBanner || (!hasClientErrors ? serverError : "");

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

    setClientErrors({});
    setClientBanner("");

    await execute({
      name: validation.data.name,
      firstname: validation.data.firstName,
      lastname: validation.data.lastName,
      email: validation.data.email,
      phone_numbers: validation.data.phone_numbers,
      gender: validation.data.gender,
      level_id: validation.data.level_id,
      dawarat_id: dawarat.id,
    });
  };

  return (
    <div className="flex min-h-screen w-full flex-col bg-canvas text-foreground">
      <IndexNavbar />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
        <div className="mb-6 flex items-center justify-between gap-4">
          <Link
            to="/dawarat"
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-elevated"
          >
            <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
            <span>All Dawarat Workshops</span>
          </Link>
        </div>

        <SafeBoundary variant="section" title="Reservation error" onReset={loadDawarat}>
          <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
            <div className="lg:col-span-5">
              {loadingDawarat ? (
                <DetailSkeleton />
              ) : dawaratError || !dawarat?.id ? (
                <div className="flex flex-col items-center justify-center gap-4 rounded-lg border border-danger/30 bg-danger/5 p-8 text-center">
                  <div className="space-y-1">
                    <h1 className="font-display text-base font-semibold text-foreground">
                      Workshop unavailable
                    </h1>
                    <p className="text-xs text-muted">
                      {dawaratError || "We could not load this workshop's details."}
                    </p>
                  </div>
                  <div className="flex flex-wrap justify-center gap-2">
                    <ActionButton variant="secondary" onClick={loadDawarat}>
                      Retry
                    </ActionButton>
                    <Link
                      to="/dawarat"
                      className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-xs font-medium text-on-primary hover:bg-primary-hover"
                    >
                      Back to Dawarat
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="overflow-hidden rounded-lg border border-border bg-surface p-5 space-y-4">
                  <div className="aspect-square overflow-hidden rounded-md border border-border bg-canvas">
                    <DawaratPhotos product={dawarat} />
                  </div>
                  <div className="flex items-start justify-between gap-4 border-t border-border pt-4">
                    <div>
                      <div className="text-[11px] text-muted">
                        {[dawarat.level?.education, dawarat.level?.year, dawarat.level?.specialty]
                          .filter(Boolean)
                          .join(" ") || "Workshop"}
                      </div>
                      <h1 className="font-display text-lg font-semibold text-foreground">
                        {dawarat.module || dawarat.name || "Dawarat Workshop"}
                      </h1>
                      {dawarat.teacher?.user?.firstname ? (
                        <p className="text-xs text-muted">
                          With {dawarat.teacher.user.firstname} {dawarat.teacher.user.lastname || ""}
                        </p>
                      ) : null}
                    </div>
                    <div className="font-mono-num text-base font-bold text-primary whitespace-nowrap">
                      {dawarat.price_per_month ? `${dawarat.price_per_month}.00 DA` : "Free"}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <form
              onSubmit={handleSubmit}
              noValidate
              className="rounded-lg border border-border bg-surface p-6 space-y-4 lg:col-span-7"
            >
              <div className="border-b border-border pb-4">
                <h2 className="font-display text-xl font-bold text-foreground">
                  Reserve Workshop Seat
                </h2>
                <p className="mt-1 text-xs text-muted">
                  Complete your registration details to receive a confirmed seat reservation.
                </p>
              </div>

              <FormErrorBanner message={bannerError} />

              <div>
                <label className="block text-xs font-medium text-foreground">Academic Level</label>
                <div className="mt-1.5">
                  <SelectOption
                    value={level_id}
                    onChange={(option) => {
                      setLevelId(option?.id || "");
                      clearFieldError("level_id");
                    }}
                    data={levels}
                    page={levelPage}
                    setPage={setLevelPage}
                    withPagination={true}
                    lastPage={levelLastPage}
                    setSearch={setLevelSearch}
                  />
                </div>
                <FieldError error={fieldErrors.level_id} />
                {levelsError ? (
                  <p className="mt-1 flex items-center gap-2 text-xs text-danger">
                    <span>{levelsError}</span>
                    <button
                      type="button"
                      onClick={loadLevels}
                      className="font-medium underline hover:opacity-80"
                    >
                      Retry
                    </button>
                  </p>
                ) : null}
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-foreground" htmlFor="reserve-lastname">
                    Last Name
                  </label>
                  <input
                    id="reserve-lastname"
                    type="text"
                    className={inputCls}
                    placeholder="Last Name"
                    onChange={(e) => {
                      setLastName(e.target.value);
                      clearFieldError("lastName");
                      clearFieldError("name");
                    }}
                    value={lastName}
                  />
                  <FieldError error={fieldErrors.lastName || fieldErrors.lastname} />
                </div>

                <div>
                  <label className="block text-xs font-medium text-foreground" htmlFor="reserve-firstname">
                    First Name
                  </label>
                  <input
                    id="reserve-firstname"
                    type="text"
                    className={inputCls}
                    placeholder="First Name"
                    onChange={(e) => {
                      setFirstName(e.target.value);
                      clearFieldError("firstName");
                      clearFieldError("name");
                    }}
                    value={firstName}
                  />
                  <FieldError error={fieldErrors.firstName || fieldErrors.firstname || fieldErrors.name} />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-foreground" htmlFor="reserve-phone">
                  Phone Number
                </label>
                <input
                  id="reserve-phone"
                  type="tel"
                  className={inputCls}
                  placeholder="0550 00 00 00"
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
                  <label className="block text-xs font-medium text-foreground" htmlFor="reserve-email">
                    Email Address
                  </label>
                  <input
                    id="reserve-email"
                    type="email"
                    className={inputCls}
                    placeholder="you@example.com"
                    onChange={(e) => {
                      setEmail(e.target.value);
                      clearFieldError("email");
                    }}
                    value={email}
                  />
                  <FieldError error={fieldErrors.email} />
                </div>

                <div>
                  <label className="block text-xs font-medium text-foreground" htmlFor="reserve-gender">
                    Gender
                  </label>
                  <select
                    id="reserve-gender"
                    className={inputCls}
                    onChange={(e) => {
                      setGender(e.target.value);
                      clearFieldError("gender");
                    }}
                    value={gender}
                  >
                    <option value="">Select Gender</option>
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                  </select>
                  <FieldError error={fieldErrors.gender} />
                </div>
              </div>

              <ActionButton
                type="submit"
                loading={isPending}
                disabled={loadingDawarat || !dawarat?.id}
                loadingText="Reserving..."
                className="w-full py-2.5"
              >
                Order Ticket Now
              </ActionButton>
            </form>
          </div>
        </SafeBoundary>
      </main>

      <Footer />
    </div>
  );
}
