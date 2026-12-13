import { startTransition, useActionState, useState } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { Check } from "lucide-react";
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
  requiredString,
  validateSchema,
} from "@/utils/validation.js";

const contactSchema = z.object({
  firstname: requiredString("First name"),
  lastname: requiredString("Family name"),
  phone_number: phoneSchema,
  email: emailSchema,
  message: requiredString("Message").min(10, "Message must be at least 10 characters"),
});

const INITIAL_FORM = {
  firstname: "",
  lastname: "",
  phone_number: "",
  email: "",
  message: "",
};

const inputClass = (hasError) =>
  `w-full rounded-md border bg-canvas px-3 py-2 text-xs text-foreground placeholder:text-placeholder transition-colors focus:outline-none focus:ring-2 ${
    hasError
      ? "border-danger focus:border-danger focus:ring-danger/20"
      : "border-border focus:border-primary focus:ring-primary/20"
  }`;

export function ContactUs() {
  const { t } = useTranslation();
  const [form, setForm] = useState(INITIAL_FORM);
  const [clientErrors, setClientErrors] = useState({});
  const [clientBanner, setClientBanner] = useState("");
  const [sentNotice, setSentNotice] = useState(false);

  const [state, dispatch, isPending] = useActionState(
    async (_, payload) => {
      try {
        await sendContact({
          email: payload.email,
          name: `${payload.firstname} ${payload.lastname}`.trim(),
          message: payload.message,
          phone_number: payload.phone_number,
        });
        notifySuccess("Message sent. Our team will follow up shortly.");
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
    <div className="flex min-h-screen w-full flex-col bg-surface text-foreground">
      <IndexNavbar />

      <section className="border-b border-border bg-canvas/70 py-10 sm:py-12">
        <div className="mx-auto max-w-6xl space-y-2 px-4 sm:px-6">
          <div className="text-xs font-medium text-muted">
            {t("contact")}
          </div>
          <h1 className="font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
            {t("contactHeadline")}
          </h1>
          <p className="max-w-2xl text-sm leading-relaxed text-muted">
            {t("contactSub")}
          </p>
        </div>
      </section>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-12 sm:px-6">
        <div className="grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <NiroLocation />
          </div>

          <div className="lg:col-span-7">
            <div className="rounded-lg border border-border bg-surface p-6 sm:p-8">
              <div className="mb-6 space-y-1">
                <h2 className="font-display text-lg font-bold text-foreground">
                  {t("sendInquiry")}
                </h2>
                <p className="text-xs text-muted">
                  All fields are required so our team can reach you back accurately.
                </p>
              </div>

              {sentNotice ? (
                <div
                  role="status"
                  className="mb-5 flex items-center gap-2 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-700 dark:text-emerald-300"
                >
                  <Check className="h-4 w-4 shrink-0" />
                  <span>Your message has been delivered. We will get back to you shortly.</span>
                </div>
              ) : null}

              <form onSubmit={handleSubmit} noValidate className="space-y-4">
                <FormErrorBanner message={bannerError} />

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      className="mb-1.5 block text-xs font-medium text-foreground"
                      htmlFor="contact-firstname"
                    >
                      First name
                    </label>
                    <input
                      id="contact-firstname"
                      name="firstname"
                      type="text"
                      value={form.firstname}
                      onChange={(e) => updateField("firstname", e.target.value)}
                      className={inputClass(fieldErrors.firstname)}
                      placeholder="First name"
                    />
                    <FieldError error={fieldErrors.firstname} />
                  </div>
                  <div>
                    <label
                      className="mb-1.5 block text-xs font-medium text-foreground"
                      htmlFor="contact-lastname"
                    >
                      Family name
                    </label>
                    <input
                      id="contact-lastname"
                      name="lastname"
                      type="text"
                      value={form.lastname}
                      onChange={(e) => updateField("lastname", e.target.value)}
                      className={inputClass(fieldErrors.lastname)}
                      placeholder="Family name"
                    />
                    <FieldError error={fieldErrors.lastname} />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      className="mb-1.5 block text-xs font-medium text-foreground"
                      htmlFor="contact-phone"
                    >
                      Phone number
                    </label>
                    <input
                      id="contact-phone"
                      name="phone_number"
                      type="tel"
                      inputMode="tel"
                      value={form.phone_number}
                      onChange={(e) => updateField("phone_number", e.target.value)}
                      className={inputClass(fieldErrors.phone_number)}
                      placeholder="0550 00 00 00"
                    />
                    <FieldError error={fieldErrors.phone_number} />
                  </div>
                  <div>
                    <label
                      className="mb-1.5 block text-xs font-medium text-foreground"
                      htmlFor="contact-email"
                    >
                      Email address
                    </label>
                    <input
                      id="contact-email"
                      name="email"
                      type="email"
                      value={form.email}
                      onChange={(e) => updateField("email", e.target.value)}
                      className={inputClass(fieldErrors.email)}
                      placeholder="you@example.com"
                    />
                    <FieldError error={fieldErrors.email} />
                  </div>
                </div>

                <div>
                  <label
                    className="mb-1.5 block text-xs font-medium text-foreground"
                    htmlFor="contact-message"
                  >
                    Message
                  </label>
                  <textarea
                    id="contact-message"
                    name="message"
                    rows={5}
                    value={form.message}
                    onChange={(e) => updateField("message", e.target.value)}
                    className={inputClass(fieldErrors.message)}
                    placeholder="Tell us what program, grade level, or workshop you are asking about..."
                  />
                  <FieldError error={fieldErrors.message} />
                </div>

                <ActionButton
                  type="submit"
                  loading={isPending}
                  loadingText={t("sendingMessage")}
                  className="w-full py-2.5 sm:w-auto sm:px-6"
                >
                  {t("sendMessage")}
                </ActionButton>
              </form>
            </div>
          </div>
        </div>
      </main>

      <Footer />
    </div>
  );
}
