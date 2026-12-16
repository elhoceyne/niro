import { startTransition, useActionState, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { Check, Send } from "lucide-react";
import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import { Footer } from "@/Components/Footers/Footer";
import { NiroLocation } from "@/Components/Maps/NiroLocation";
import { ActionButton, FieldError, FormErrorBanner } from "@/Components/Resilience";
import { extractApiErrors } from "@/config/axios.js";
import { sendContact } from "@/services/contacts.js";
import { notifyError, notifySuccess } from "@/utils/feedback.js";
import {
  emailSchema,
  phoneSchema,
  validateSchema,
} from "@/utils/validation.js";

const INITIAL_FORM = {
  firstname: "",
  lastname: "",
  phone_number: "",
  email: "",
  message: "",
};

const inputClass = (hasError) =>
  `w-full rounded-xl border bg-md-surface-lowest px-3.5 py-2.5 text-sm text-foreground placeholder:text-placeholder transition-colors focus:outline-none focus:ring-2 ${
    hasError
      ? "border-danger focus:border-danger focus:ring-danger/20"
      : "border-md-outline-variant focus:border-primary focus:ring-primary/20"
  }`;

export function ContactUs() {
  const { t } = useTranslation();
  const [form, setForm] = useState(INITIAL_FORM);
  const [clientErrors, setClientErrors] = useState({});
  const [clientBanner, setClientBanner] = useState("");
  const [sentNotice, setSentNotice] = useState(false);

  const contactSchema = useMemo(
    () =>
      z.object({
        firstname: z.string().trim().min(1, t("firstNameRequired")),
        lastname: z.string().trim().min(1, t("familyNameRequired")),
        phone_number: phoneSchema,
        email: emailSchema,
        message: z
          .string()
          .trim()
          .min(1, t("messageRequired"))
          .min(10, t("messageMinLength")),
      }),
    [t]
  );

  const [state, dispatch, isPending] = useActionState(
    async (_, payload) => {
      try {
        await sendContact(
          {
            email: payload.email,
            name: `${payload.firstname} ${payload.lastname}`.trim(),
            message: payload.message,
            phone_number: payload.phone_number,
          },
          { silent: true }
        );
        notifySuccess(t("contactSuccessToast"));
        setForm(INITIAL_FORM);
        setSentNotice(true);
        return { success: true, error: null, fieldErrors: {} };
      } catch (err) {
        const { message, fieldErrors } = extractApiErrors(err);
        notifyError(message);
        return { success: false, error: message, fieldErrors };
      }
    },
    { success: false, error: null, fieldErrors: {} }
  );

  const updateField = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setSentNotice(false);
    if (clientErrors[field]) {
      setClientErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (clientBanner) setClientBanner("");
  };

  const hasClientErrors = Object.keys(clientErrors).length > 0;
  const fieldErrors = hasClientErrors ? clientErrors : state?.fieldErrors ?? {};
  const bannerError = clientBanner || (!hasClientErrors ? state?.error : "");

  const handleSubmit = (event) => {
    event.preventDefault();
    setSentNotice(false);
    const validation = validateSchema(contactSchema, form);
    if (!validation.success) {
      setClientErrors(validation.fieldErrors);
      setClientBanner(validation.message);
      return;
    }

    setClientErrors({});
    setClientBanner("");
    startTransition(() => {
      dispatch(validation.data);
    });
  };

  return (
    <div className="flex min-h-screen w-full flex-col bg-md-surface text-foreground">
      <IndexNavbar />

      <section className="border-b border-md-outline-variant bg-md-surface-low py-10 sm:py-12">
        <div className="mx-auto max-w-6xl space-y-2 px-4 sm:px-6">
          <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            {t("contactHeadline")}
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted">
            {t("contactSub")}
          </p>
        </div>
      </section>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6 sm:py-12">
        <div className="grid items-stretch gap-8 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <NiroLocation />
          </div>

          <div className="lg:col-span-7">
            <div className="flex h-full flex-col rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-6 sm:p-8">
              <div className="mb-6 space-y-1.5">
                <h2 className="font-display text-lg font-bold tracking-tight text-foreground">
                  {t("sendInquiry")}
                </h2>
                <p className="text-sm leading-relaxed text-muted">
                  {t("contactFormHelper")}
                </p>
              </div>

              {sentNotice ? (
                <div
                  role="status"
                  className="mb-5 flex items-start gap-2.5 rounded-[20px] border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-start text-xs font-medium text-emerald-700 dark:text-emerald-300"
                >
                  <span className="mt-0.5 inline-flex h-4 w-4 shrink-0 items-center justify-center leading-none">
                    <Check className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">{t("contactDeliveredNotice")}</span>
                </div>
              ) : null}

              <form onSubmit={handleSubmit} noValidate data-label="contact-form" className="space-y-4">
                <FormErrorBanner message={bannerError} />

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      className="mb-1.5 block text-sm font-medium text-foreground"
                      htmlFor="contact-firstname"
                    >
                      {t("contactFirstName")}
                    </label>
                    <input
                      id="contact-firstname"
                      name="firstname"
                      data-label="contact-firstname"
                      type="text"
                      autoComplete="given-name"
                      aria-invalid={Boolean(fieldErrors.firstname) || undefined}
                      value={form.firstname}
                      onChange={(e) => updateField("firstname", e.target.value)}
                      className={inputClass(fieldErrors.firstname)}
                      placeholder={t("contactFirstName")}
                    />
                    <FieldError error={fieldErrors.firstname} />
                  </div>
                  <div>
                    <label
                      className="mb-1.5 block text-sm font-medium text-foreground"
                      htmlFor="contact-lastname"
                    >
                      {t("contactFamilyName")}
                    </label>
                    <input
                      id="contact-lastname"
                      name="lastname"
                      data-label="contact-lastname"
                      type="text"
                      autoComplete="family-name"
                      aria-invalid={Boolean(fieldErrors.lastname) || undefined}
                      value={form.lastname}
                      onChange={(e) => updateField("lastname", e.target.value)}
                      className={inputClass(fieldErrors.lastname)}
                      placeholder={t("contactFamilyName")}
                    />
                    <FieldError error={fieldErrors.lastname} />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      className="mb-1.5 block text-sm font-medium text-foreground"
                      htmlFor="contact-phone"
                    >
                      {t("contactPhoneNumber")}
                    </label>
                    <input
                      id="contact-phone"
                      name="phone_number"
                      data-label="contact-phone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      aria-invalid={Boolean(fieldErrors.phone_number) || undefined}
                      value={form.phone_number}
                      onChange={(e) => updateField("phone_number", e.target.value)}
                      className={inputClass(fieldErrors.phone_number)}
                      placeholder="0550 00 00 00"
                    />
                    <FieldError error={fieldErrors.phone_number} />
                  </div>
                  <div>
                    <label
                      className="mb-1.5 block text-sm font-medium text-foreground"
                      htmlFor="contact-email"
                    >
                      {t("contactEmailAddress")}
                    </label>
                    <input
                      id="contact-email"
                      name="email"
                      data-label="contact-email"
                      type="email"
                      autoComplete="email"
                      aria-invalid={Boolean(fieldErrors.email) || undefined}
                      value={form.email}
                      onChange={(e) => updateField("email", e.target.value)}
                      className={inputClass(fieldErrors.email)}
                      placeholder={t("contactEmailPlaceholder")}
                    />
                    <FieldError error={fieldErrors.email} />
                  </div>
                </div>

                <div>
                  <label
                    className="mb-1.5 block text-sm font-medium text-foreground"
                    htmlFor="contact-message"
                  >
                    {t("contactMessageLabel")}
                  </label>
                  <textarea
                    id="contact-message"
                    name="message"
                    data-label="contact-message"
                    rows={5}
                    aria-invalid={Boolean(fieldErrors.message) || undefined}
                    value={form.message}
                    onChange={(e) => updateField("message", e.target.value)}
                    className={`${inputClass(fieldErrors.message)} resize-y`}
                    placeholder={t("contactMessagePlaceholder")}
                  />
                  <FieldError error={fieldErrors.message} />
                </div>

                <div className="pt-1">
                  <ActionButton
                    type="submit"
                    size="lg"
                    dataLabel="contact-submit"
                    loading={isPending}
                    loadingText={t("sendingMessage")}
                    className="w-full sm:w-auto sm:px-6"
                  >
                    <Send className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{t("sendMessage")}</span>
                  </ActionButton>
                </div>
              </form>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
