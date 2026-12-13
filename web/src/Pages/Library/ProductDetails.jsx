import { useCallback, useEffect, useState } from "react";
import { useAtom } from "jotai";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { ArrowLeft, Search, ShoppingBag } from "lucide-react";
import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import { formVisibilityAtom, cartCountAtom } from "@/Components/Atoms/CartFormAtoms";
import { CartForm } from "./Components/CartForm";
import { Footer } from "@/Components/Footers/Footer";
import { Products } from "./Products";
import { FormModal } from "@/Components/Dropdowns/FormModal";
import { ProductPhotos } from "@/Components/Carousels/ProductPhotos";
import {
  ActionButton,
  CardGridSkeleton,
  DetailSkeleton,
  FieldError,
  FormErrorBanner,
  SafeBoundary,
} from "@/Components/Resilience";
import { extractApiErrors } from "@/config/axios.js";
import { fetchProduct, fetchProducts } from "@/services/products.js";
import { createGuestOrder } from "@/services/orders.js";
import { notifyError, notifySuccess } from "@/utils/feedback.js";
import {
  emailSchema,
  phoneSchema,
  positiveNumberSchema,
  requiredString,
  validateSchema,
} from "@/utils/validation.js";

const productOrderSchema = z.object({
  firstName: requiredString("First name"),
  lastName: requiredString("Last name"),
  phone_numbers: phoneSchema,
  email: emailSchema,
  gender: z.string().refine((v) => v === "male" || v === "female", "Please select a gender"),
  qte: positiveNumberSchema("Quantity"),
});

const inputCls =
  "mt-1.5 w-full rounded-md border border-border bg-canvas px-3 py-2 text-xs text-foreground placeholder:text-placeholder focus:border-primary focus:outline-none";

export function ProductDetails() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [form, setForm] = useAtom(formVisibilityAtom);
  const [cartCount] = useAtom(cartCountAtom);
  const [products, setProducts] = useState([]);
  const [isProductsLoading, setIsProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState("");
  const [isProductLoading, setIsProductLoading] = useState(true);
  const [productError, setProductError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [product, setProduct] = useState({});
  const [gender, setGender] = useState("male");
  const [email, setEmail] = useState("");
  const [phone_numbers, setPhones] = useState("");
  const [loading, setLoading] = useState(false);
  const [qte, setQte] = useState(1);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState("");

  const { id } = useParams();

  const loadProduct = useCallback(async () => {
    if (!id) {
      setProductError("No product identifier was provided.");
      setIsProductLoading(false);
      return;
    }
    setIsProductLoading(true);
    setProductError("");
    try {
      const data = await fetchProduct(id);
      setProduct(data ?? {});
    } catch (err) {
      const { message } = extractApiErrors(err);
      setProductError(message || "Unable to load product details right now.");
    } finally {
      setIsProductLoading(false);
    }
  }, [id]);

  const loadProducts = useCallback(async () => {
    setIsProductsLoading(true);
    setProductsError("");
    try {
      const res = await fetchProducts({ page: currentPage });
      setProducts(res?.data ?? []);
      setTotalPages(res?.last_page ?? 1);
    } catch (err) {
      const { message } = extractApiErrors(err);
      setProductsError(message || "Unable to load related catalog right now.");
    } finally {
      setIsProductsLoading(false);
    }
  }, [currentPage]);

  useEffect(() => {
    loadProduct();
  }, [loadProduct]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const clearFieldError = (field) => {
    setFieldErrors((prev) => {
      if (!prev[field]) return prev;
      const next = { ...prev };
      delete next[field];
      return next;
    });
    if (formError) setFormError("");
  };

  const filteredProducts = products.filter((p) =>
    (p.name ?? "").toLowerCase().includes(searchQuery.toLowerCase())
  );

  const create_order = async (event) => {
    event?.preventDefault();
    if (loading) return;

    const validation = validateSchema(productOrderSchema, {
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

      <div className="border-b border-border bg-surface">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link
            to="/library"
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-elevated"
          >
            <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
            <span>{t("backToLibrary")}</span>
          </Link>

          <div className="flex items-center gap-2">
            <Link
              to="/library/cart"
              className="inline-flex items-center rounded-md border border-border bg-surface px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-surface-elevated"
            >
              {t("goToCart")}
            </Link>
            <button
              type="button"
              onClick={() => setForm(true)}
              className="inline-flex items-center gap-1.5 rounded-md bg-primary px-3 py-1.5 text-xs font-medium text-on-primary transition-colors hover:bg-primary-hover"
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              <span>{t("quickCart")}</span>
              {cartCount > 0 ? (
                <span className="font-mono-num rounded-sm bg-white/20 px-1.5 py-0.5 text-[10px] font-bold">
                  {cartCount}
                </span>
              ) : null}
            </button>
          </div>
        </div>
      </div>

      {form ? (
        <FormModal hide={() => setForm(false)} title="Shopping Cart">
          <CartForm />
        </FormModal>
      ) : null}

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-12 px-4 py-10 sm:px-6">
        <SafeBoundary title="Unable to display product details" onReset={loadProduct}>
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
                  <label htmlFor="product-detail-qte" className="block text-xs font-medium text-foreground">Quantity</label>
                  <input
                    id="product-detail-qte"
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
                    Express Direct Order
                  </h2>
                  <p className="mt-1 text-xs text-muted">
                    Order this item directly for campus pickup or delivery.
                  </p>
                </div>

                <FormErrorBanner message={formError} />

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="product-detail-lastname" className="block text-xs font-medium text-foreground">Last Name</label>
                    <input
                      id="product-detail-lastname"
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
                    <label htmlFor="product-detail-firstname" className="block text-xs font-medium text-foreground">First Name</label>
                    <input
                      id="product-detail-firstname"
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
                  <label htmlFor="product-detail-phone" className="block text-xs font-medium text-foreground">Phone Number</label>
                  <input
                    id="product-detail-phone"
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
                    <label htmlFor="product-detail-email" className="block text-xs font-medium text-foreground">Email Address</label>
                    <input
                      id="product-detail-email"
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
                    <label htmlFor="product-detail-gender" className="block text-xs font-medium text-foreground">Gender</label>
                    <select
                      id="product-detail-gender"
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
                  Place Order Now
                </ActionButton>
              </form>
            </div>
          )}
        </SafeBoundary>

        <section className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
            <h2 className="font-display text-xl font-bold text-foreground">
              Related Library Catalog
            </h2>
            <div className="relative w-full sm:max-w-xs">
              <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
              <input
                type="text"
                placeholder={t("searchPlaceholder")}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full rounded-md border border-border bg-surface py-2 pe-3 ps-9 text-xs text-foreground placeholder:text-placeholder focus:border-primary focus:outline-none"
              />
            </div>
          </div>

          <SafeBoundary title="Unable to display products" onReset={loadProducts}>
            {isProductsLoading ? (
              <CardGridSkeleton count={8} />
            ) : productsError ? (
              <div className="flex flex-col items-center justify-center gap-4 rounded-lg border border-danger/30 bg-danger/5 p-10 text-center">
                <div className="space-y-1">
                  <h3 className="font-display text-base font-semibold text-foreground">
                    Could not load library items
                  </h3>
                  <p className="text-xs text-muted">{productsError}</p>
                </div>
                <ActionButton onClick={loadProducts} variant="secondary">
                  Retry
                </ActionButton>
              </div>
            ) : (
              <Products
                products={filteredProducts}
                setProducts={setProducts}
                setCurrentPage={setCurrentPage}
                currentPage={currentPage}
                totalPages={totalPages}
              />
            )}
          </SafeBoundary>
        </section>
      </main>

      <Footer />
    </div>
  );
}
