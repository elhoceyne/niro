import { useCallback, useEffect, useState } from "react";
import { useAtom } from "jotai";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { ArrowLeft } from "lucide-react";
import { formVisibilityAtom, genderAtom, emailAtom, phoneNumAtom } from "@/Components/Atoms/CartFormAtoms";
import { ProductPhotos } from "@/Components/Carousels/ProductPhotos";
import { Footer } from "@/Components/Footers/Footer";
import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import {
  ActionButton,
  DetailSkeleton,
  FieldError,
  FormErrorBanner,
  SafeBoundary,
} from "@/Components/Resilience";
import { extractApiErrors } from "@/config/axios.js";
import { fetchProduct } from "@/services/products.js";
import { createGuestOrder } from "@/services/orders.js";
import { notifyError, notifySuccess } from "@/utils/feedback.js";
import {
  emailSchema,
  phoneSchema,
  positiveNumberSchema,
  requiredString,
  validateSchema,
} from "@/utils/validation.js";

const buyProductSchema = z.object({
  firstName: requiredString("First name"),
  lastName: requiredString("Last name"),
  phone_numbers: phoneSchema,
  email: emailSchema,
  gender: z.string().refine((v) => v === "male" || v === "female", "Please select a gender"),
  qte: positiveNumberSchema("Quantity"),
});

const inputCls =
  "mt-1.5 w-full rounded-md border border-border bg-canvas px-3 py-2 text-xs text-foreground placeholder:text-placeholder focus:border-primary focus:outline-none";

export function BuyProduct() {
  const { t } = useTranslation();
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
      setProductError("No product identifier was provided.");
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
      setProductError(message || "Unable to load product details right now.");
    } finally {
      setIsProductLoading(false);
    }
  }, [productId]);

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
      setFormError("Product details are still loading.");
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
        products: [{ ...product, qte: Number(qte) }],
      });
      setForm(false);
      notifySuccess("Ordered successfully");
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

  return (
    <div className="flex min-h-screen w-full flex-col bg-canvas text-foreground">
      <IndexNavbar />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
        <div className="mb-6">
          <Link
            to="/library"
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-elevated"
          >
            <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
            <span>{t("backToLibrary")}</span>
          </Link>
        </div>

        <SafeBoundary title="Unable to load product checkout" onReset={loadProduct}>
          {isProductLoading ? (
            <DetailSkeleton />
          ) : productError || !product?.id ? (
            <div className="flex flex-col items-center justify-center gap-4 rounded-lg border border-danger/30 bg-danger/5 p-10 text-center">
              <div className="space-y-1">
                <h1 className="font-display text-lg font-bold text-foreground">
                  Product unavailable
                </h1>
                <p className="text-xs text-muted">
                  {productError || "We could not find the requested library item."}
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <ActionButton variant="secondary" onClick={loadProduct}>
                  Retry
                </ActionButton>
                <Link
                  to="/library"
                  className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-xs font-medium text-on-primary hover:bg-primary-hover"
                >
                  {t("backToLibrary")}
                </Link>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
              <div className="rounded-lg border border-border bg-surface p-5 space-y-4 lg:col-span-5">
                <div className="aspect-square overflow-hidden rounded-md border border-border bg-canvas">
                  <SafeBoundary variant="inline" fallback={null}>
                    <ProductPhotos product={product} />
                  </SafeBoundary>
                </div>
                <div className="flex items-start justify-between gap-4 border-t border-border pt-4">
                  <h1 className="font-display text-lg font-semibold text-foreground">
                    {product.name}
                  </h1>
                  <span className="font-mono-num shrink-0 text-base font-bold text-primary">
                    {product.price}.00 DA
                  </span>
                </div>
                <div>
                  <label htmlFor="buy-product-qte" className="block text-xs font-medium text-foreground">Quantity</label>
                  <input
                    id="buy-product-qte"
                    type="number"
                    min={1}
                    onWheel={(e) => e.target.blur()}
                    value={qte}
                    onChange={(e) => {
                      setQte(e.target.value);
                      clearFieldError("qte");
                    }}
                    className={inputCls}
                  />
                  <FieldError error={fieldErrors.qte} />
                </div>
              </div>

              <form
                onSubmit={create_order}
                noValidate
                className="rounded-lg border border-border bg-surface p-6 space-y-4 lg:col-span-7"
              >
                <div className="border-b border-border pb-4">
                  <h2 className="font-display text-xl font-bold text-foreground">
                    Buy Product Now
                  </h2>
                  <p className="mt-1 text-xs text-muted">
                    Complete your contact details to confirm your bookstore order.
                  </p>
                </div>

                <FormErrorBanner message={formError} />

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="buy-product-lastname" className="block text-xs font-medium text-foreground">Last Name</label>
                    <input
                      id="buy-product-lastname"
                      type="text"
                      className={inputCls}
                      placeholder="Last Name"
                      onChange={(e) => {
                        setLastName(e.target.value);
                        clearFieldError("lastName");
                      }}
                      value={lastName}
                    />
                    <FieldError error={fieldErrors.lastName || fieldErrors.lastname} />
                  </div>
                  <div>
                    <label htmlFor="buy-product-firstname" className="block text-xs font-medium text-foreground">First Name</label>
                    <input
                      id="buy-product-firstname"
                      type="text"
                      className={inputCls}
                      placeholder="First Name"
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
                  <label htmlFor="buy-product-phone" className="block text-xs font-medium text-foreground">Phone Number</label>
                  <input
                    id="buy-product-phone"
                    type="tel"
                    inputMode="tel"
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
                    <label htmlFor="buy-product-email" className="block text-xs font-medium text-foreground">Email Address</label>
                    <input
                      id="buy-product-email"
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
                    <label htmlFor="buy-product-gender" className="block text-xs font-medium text-foreground">Gender</label>
                    <select
                      id="buy-product-gender"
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
                  loading={loading}
                  loadingText="Ordering..."
                  className="w-full py-2.5"
                >
                  Order Now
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
