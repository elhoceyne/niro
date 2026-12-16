import { useCallback, useEffect, useMemo, useState } from "react";
import { useAtom } from "jotai";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { AlertCircle, ArrowLeft, Minus, Plus, ShoppingBag } from "lucide-react";
import { formVisibilityAtom, genderAtom, emailAtom, phoneNumAtom } from "@/Components/Atoms/CartFormAtoms";
import { ProductPhotos } from "@/Components/Carousels/ProductPhotos";
import { Footer } from "@/Components/Footers/Footer";
import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import {
  ActionButton,
  FieldError,
  FormErrorBanner,
  SafeBoundary,
} from "@/Components/Resilience";
import { IconButton } from "@/Components/UI/Primitives";
import { extractApiErrors } from "@/config/axios.js";
import { fetchProduct } from "@/services/products.js";
import { createGuestOrder } from "@/services/orders.js";
import { notifyError, notifySuccess } from "@/utils/feedback.js";
import { formatCurrency, translateGender } from "@/utils/i18nDynamic.js";
import {
  emailSchema,
  phoneSchema,
  validateSchema,
} from "@/utils/validation.js";

function buildBuyProductSchema(t) {
  return z.object({
    firstName: z
      .string({ error: t("valFieldRequired", { field: t("contactFirstName") }) })
      .trim()
      .min(1, t("valFieldRequired", { field: t("contactFirstName") })),
    lastName: z
      .string({ error: t("valFieldRequired", { field: t("lastName") }) })
      .trim()
      .min(1, t("valFieldRequired", { field: t("lastName") })),
    phone_numbers: phoneSchema,
    email: emailSchema,
    gender: z.string().refine((v) => v === "male" || v === "female", t("valSelectGender")),
    qte: z.coerce
      .number({ error: t("valMustBeNumber", { field: t("quantity") }) })
      .refine((n) => Number.isFinite(n) && n > 0, t("valMustBeGreaterThanZero", { field: t("quantity") })),
  });
}

const INPUT_BASE =
  "w-full rounded-xl border bg-md-surface-lowest px-3.5 py-2.5 text-sm text-foreground placeholder:text-placeholder transition-colors focus:outline-none focus:ring-2";

const getInputCls = (hasError) =>
  `${INPUT_BASE} ${
    hasError
      ? "border-danger focus:border-danger focus:ring-danger/20"
      : "border-md-outline-variant focus:border-primary focus:ring-primary/20"
  }`;

const LABEL_CLS = "mb-1.5 block text-xs font-medium text-foreground";

function BuyProductSkeleton() {
  const { t } = useTranslation();
  return (
    <div
      className="grid animate-pulse grid-cols-1 items-start gap-8 lg:grid-cols-12"
      aria-busy="true"
      aria-label={t("loadingProductCheckout")}
    >
      <div className="space-y-5 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5 lg:col-span-5">
        <div className="aspect-square w-full rounded-[20px] bg-skeleton" />
        <div className="flex items-start justify-between gap-4 border-t border-md-outline-variant pt-4">
          <div className="h-6 w-2/3 rounded-full bg-skeleton" />
          <div className="h-6 w-24 rounded-full bg-skeleton" />
        </div>
        <div className="space-y-2">
          <div className="h-3.5 w-16 rounded-full bg-skeleton" />
          <div className="flex items-center gap-2">
            <div className="h-9 w-9 shrink-0 rounded-full bg-skeleton" />
            <div className="h-10 flex-1 rounded-xl bg-skeleton" />
            <div className="h-9 w-9 shrink-0 rounded-full bg-skeleton" />
          </div>
        </div>
        <div className="h-24 w-full rounded-[20px] bg-skeleton/70" />
      </div>

      <div className="space-y-5 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-6 lg:col-span-7">
        <div className="space-y-2 border-b border-md-outline-variant pb-4">
          <div className="h-6 w-44 rounded-full bg-skeleton" />
          <div className="h-4 w-72 max-w-full rounded-full bg-skeleton" />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <div className="h-3.5 w-20 rounded-full bg-skeleton" />
            <div className="h-10 w-full rounded-xl bg-skeleton" />
          </div>
          <div className="space-y-2">
            <div className="h-3.5 w-20 rounded-full bg-skeleton" />
            <div className="h-10 w-full rounded-xl bg-skeleton" />
          </div>
        </div>
        <div className="space-y-2">
          <div className="h-3.5 w-24 rounded-full bg-skeleton" />
          <div className="h-10 w-full rounded-xl bg-skeleton" />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <div className="h-3.5 w-24 rounded-full bg-skeleton" />
            <div className="h-10 w-full rounded-xl bg-skeleton" />
          </div>
          <div className="space-y-2">
            <div className="h-3.5 w-16 rounded-full bg-skeleton" />
            <div className="h-10 w-full rounded-xl bg-skeleton" />
          </div>
        </div>
        <div className="h-10 w-full rounded-full bg-skeleton" />
      </div>
    </div>
  );
}

export function BuyProduct() {
  const { t } = useTranslation();
  const buyProductSchema = useMemo(() => buildBuyProductSchema(t), [t]);
  const [, setForm] = useAtom(formVisibilityAtom);
  const [gender, setGender] = useAtom(genderAtom);
  const [email, setEmail] = useAtom(emailAtom);
  const [phone_numbers, setPhones] = useAtom(phoneNumAtom);
  const [loading, setLoading] = useState(false);
  const [isProductLoading, setIsProductLoading] = useState(true);
  const [productError, setProductError] = useState("");
  const [qte, setQte] = useState(1);
  const [product, setProduct] = useState({});
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");

  const { productId } = useParams();
  const navigate = useNavigate();

  const loadProduct = useCallback(async () => {
    if (!productId) {
      setProductError(t("noProductIdentifier"));
      setIsProductLoading(false);
      return;
    }
    setIsProductLoading(true);
    setProductError("");
    try {
      const data = await fetchProduct(productId);
      setProduct(data ?? {});
    } catch (err) {
      const { message } = extractApiErrors(err);
      setProductError(message || t("unableToLoadProductDetails"));
    } finally {
      setIsProductLoading(false);
    }
  }, [productId, t]);

  useEffect(() => {
    loadProduct();
  }, [loadProduct]);

  const clearFieldError = (field) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
    if (formError) setFormError("");
  };

  const create_order = async (event) => {
    event?.preventDefault();
    if (loading) return;

    const validation = validateSchema(buyProductSchema, {
      firstName,
      lastName,
      phone_numbers,
      email,
      gender,
      qte,
    });
    if (!validation.success) {
      setFieldErrors(validation.fieldErrors);
      setFormError(validation.message);
      return;
    }
    if (!product?.id) {
      setFormError(t("productDetailsStillLoading"));
      return;
    }

    setFieldErrors({});
    setFormError("");
    setLoading(true);
    try {
      await createGuestOrder({
        name: `${lastName.trim()} ${firstName.trim()}`.trim(),
        firstname: firstName.trim(),
        lastname: lastName.trim(),
        address: "Campus Pickup",
        birthdate: "2000-01-01",
        birthplace: "Algiers",
        email: email.trim(),
        phone_numbers: phone_numbers.trim(),
        gender,
        products: [{ id: product.id, qte: Number(qte) }],
      });
      setForm(false);
      notifySuccess(t("orderPlacedSuccess"));
      navigate("/library");
    } catch (err) {
      const extracted = extractApiErrors(err);
      setFieldErrors(extracted.fieldErrors);
      setFormError(extracted.message);
      notifyError(extracted.message);
    } finally {
      setLoading(false);
    }
  };

  const updateQuantity = (nextValue) => {
    setQte(nextValue);
    clearFieldError("qte");
  };

  const parsedQte = Number(qte);
  const summaryQte = Number.isFinite(parsedQte) && parsedQte > 0 ? Math.floor(parsedQte) : 0;
  const unitPrice = Number(product?.price) || 0;
  const totalPrice = unitPrice * summaryQte;
  const productTags = product?.tags
    ? product.tags
        .split("-")
        .map((tag) => tag.trim())
        .filter(Boolean)
    : [];

  return (
    <div className="flex min-h-screen w-full flex-col bg-md-surface text-foreground">
      <IndexNavbar />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/library"
            data-label="buy-back-to-library"
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-md-outline-variant bg-md-surface-lowest px-4 text-xs font-medium leading-none text-foreground transition-[border-radius,background-color] hover:border-md-outline hover:bg-md-surface-high active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
            <span>{t("backToLibrary")}</span>
          </Link>
        </div>

        <SafeBoundary title={t("unableToLoadProductCheckout")} onReset={loadProduct}>
          {isProductLoading ? (
            <BuyProductSkeleton />
          ) : productError || !product?.id ? (
            <div
              role="alert"
              className="flex flex-col items-center justify-center gap-4 rounded-[24px] border border-danger/30 bg-danger/5 p-10 text-center"
            >
              <div className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-danger/30 bg-danger/10 text-danger leading-none">
                <AlertCircle className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <h1 className="font-display text-lg font-bold text-foreground">
                  {t("productUnavailable")}
                </h1>
                <p className="text-xs text-muted">
                  {productError || t("productNotFoundFallback")}
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-3">
                <ActionButton variant="secondary" size="md" onClick={loadProduct}>
                  {t("commonRetry")}
                </ActionButton>
                <Link
                  to="/library"
                  className="inline-flex h-9 items-center justify-center rounded-full border border-primary bg-primary px-4 text-xs font-medium leading-none text-on-primary transition-[border-radius,background-color] hover:border-primary-hover hover:bg-primary-hover active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  {t("backToLibrary")}
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
              <div className="space-y-5 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5 lg:col-span-5">
                <div className="aspect-square overflow-hidden rounded-[20px] border border-md-outline-variant bg-md-surface-low">
                  <SafeBoundary variant="inline" fallback={null}>
                    <ProductPhotos product={product} />
                  </SafeBoundary>
                </div>

                <div className="space-y-3 border-t border-md-outline-variant pt-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 space-y-1">
                      <h1 className="font-display text-lg font-semibold tracking-tight text-foreground">
                        {product.name}
                      </h1>
                      {product.level ? (
                        <p className="text-xs text-muted">{product.level}</p>
                      ) : null}
                    </div>
                    <span className="font-mono-num shrink-0 text-base font-bold text-primary">
                      {formatCurrency(unitPrice, "DZD")}
                    </span>
                  </div>

                  {product.description ? (
                    <p className="text-xs leading-relaxed text-muted">
                      {product.description}
                    </p>
                  ) : null}

                  {productTags.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {productTags.map((tag, idx) => (
                        <span
                          key={`${tag}-${idx}`}
                          className="rounded-full border border-md-outline-variant bg-md-surface-container px-2.5 py-0.5 text-xs font-medium text-muted"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>

                <div>
                  <label htmlFor="buy-product-qte" className={LABEL_CLS}>
                    {t("quantity")}
                  </label>
                  <div className="flex items-center gap-2">
                    <IconButton
                      tone="neutral"
                      size="lg"
                      dataLabel="buy-product-qte-dec"
                      disabled={loading || summaryQte <= 1}
                      onClick={() => updateQuantity(Math.max(1, summaryQte - 1))}
                      aria-label={t("decreaseQuantity")}
                      title={t("decreaseQuantity")}
                    >
                      <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                    </IconButton>
                    <input
                      id="buy-product-qte"
                      data-label="buy-product-qte"
                      type="number"
                      min={1}
                      aria-invalid={fieldErrors.qte ? "true" : undefined}
                      onWheel={(e) => e.target.blur()}
                      value={qte}
                      onChange={(e) => updateQuantity(e.target.value)}
                      className={`${getInputCls(fieldErrors.qte)} min-w-0 flex-1 font-mono-num text-center`}
                    />
                    <IconButton
                      tone="neutral"
                      size="lg"
                      dataLabel="buy-product-qte-inc"
                      disabled={loading}
                      onClick={() => updateQuantity(summaryQte + 1)}
                      aria-label={t("increaseQuantity")}
                      title={t("increaseQuantity")}
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    </IconButton>
                  </div>
                  <FieldError error={fieldErrors.qte} />
                </div>

                <div className="space-y-2 border-t border-md-outline-variant pt-4 text-xs">
                  <div className="flex items-center justify-between text-muted">
                    <span>{t("unitPrice")}</span>
                    <span className="font-mono-num font-medium text-foreground">
                      {formatCurrency(unitPrice, "DZD")}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-muted">
                    <span>{t("quantity")}</span>
                    <span className="font-mono-num font-medium text-foreground">
                      × {summaryQte}
                    </span>
                  </div>
                  <div className="flex items-center justify-between border-t border-md-outline-variant pt-2">
                    <span className="font-semibold text-foreground">{t("estimatedTotal")}</span>
                    <span className="font-mono-num text-sm font-bold text-primary">
                      {formatCurrency(totalPrice, "DZD")}
                    </span>
                  </div>
                  <p className="text-xs text-muted">
                    {t("campusPickupNote")}
                  </p>
                </div>
              </div>

              <form
                onSubmit={create_order}
                noValidate
                className="space-y-5 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-6 lg:col-span-7"
              >
                <div className="border-b border-md-outline-variant pb-4">
                  <h2 className="font-display text-xl font-bold tracking-tight text-foreground">
                    {t("buyProductNow")}
                  </h2>
                  <p className="mt-1 text-xs text-muted">
                    {t("buyProductSub")}
                  </p>
                </div>

                <FormErrorBanner message={formError} />

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="buy-product-lastname" className={LABEL_CLS}>
                      {t("lastName")}
                    </label>
                    <input
                      id="buy-product-lastname"
                      data-label="buy-product-lastname"
                      type="text"
                      autoComplete="family-name"
                      aria-invalid={
                        fieldErrors.lastName || fieldErrors.lastname ? "true" : undefined
                      }
                      className={getInputCls(fieldErrors.lastName || fieldErrors.lastname)}
                      placeholder={t("enterLastName")}
                      onChange={(e) => {
                        setLastName(e.target.value);
                        clearFieldError("lastName");
                      }}
                      value={lastName}
                    />
                    <FieldError error={fieldErrors.lastName || fieldErrors.lastname} />
                  </div>
                  <div>
                    <label htmlFor="buy-product-firstname" className={LABEL_CLS}>
                      {t("contactFirstName")}
                    </label>
                    <input
                      id="buy-product-firstname"
                      data-label="buy-product-firstname"
                      type="text"
                      autoComplete="given-name"
                      aria-invalid={
                        fieldErrors.firstName || fieldErrors.firstname ? "true" : undefined
                      }
                      className={getInputCls(fieldErrors.firstName || fieldErrors.firstname)}
                      placeholder={t("enterFirstName")}
                      onChange={(e) => {
                        setFirstName(e.target.value);
                        clearFieldError("firstName");
                      }}
                      value={firstName}
                    />
                    <FieldError error={fieldErrors.firstName || fieldErrors.firstname} />
                  </div>
                </div>

                <div>
                  <label htmlFor="buy-product-phone" className={LABEL_CLS}>
                    {t("contactPhoneNumber")}
                  </label>
                  <input
                    id="buy-product-phone"
                    data-label="buy-product-phone"
                    type="tel"
                    inputMode="tel"
                    autoComplete="tel"
                    aria-invalid={fieldErrors.phone_numbers ? "true" : undefined}
                    className={getInputCls(fieldErrors.phone_numbers)}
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
                    <label htmlFor="buy-product-email" className={LABEL_CLS}>
                      {t("contactEmailAddress")}
                    </label>
                    <input
                      id="buy-product-email"
                      data-label="buy-product-email"
                      type="email"
                      autoComplete="email"
                      aria-invalid={fieldErrors.email ? "true" : undefined}
                      className={getInputCls(fieldErrors.email)}
                      placeholder={t("emailExamplePlaceholder")}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        clearFieldError("email");
                      }}
                      value={email}
                    />
                    <FieldError error={fieldErrors.email} />
                  </div>
                  <div>
                    <label htmlFor="buy-product-gender" className={LABEL_CLS}>
                      {t("colGender")}
                    </label>
                    <select
                      id="buy-product-gender"
                      data-label="buy-product-gender"
                      aria-invalid={fieldErrors.gender ? "true" : undefined}
                      className={getInputCls(fieldErrors.gender)}
                      onChange={(e) => {
                        setGender(e.target.value);
                        clearFieldError("gender");
                      }}
                      value={gender}
                    >
                      <option value="">{t("selectGender")}</option>
                      <option value="male">{translateGender("male")}</option>
                      <option value="female">{translateGender("female")}</option>
                    </select>
                    <FieldError error={fieldErrors.gender} />
                  </div>
                </div>

                <ActionButton
                  type="submit"
                  dataLabel="buy-submit-order"
                  variant="primary"
                  size="lg"
                  loading={loading}
                  loadingText={t("ordering")}
                  className="w-full"
                >
                  <ShoppingBag className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t("orderNow")}</span>
                </ActionButton>
              </form>
            </div>
          )}
        </SafeBoundary>
      </main>

      <Footer />
    </div>
  );
}
