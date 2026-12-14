import { useCallback, useEffect, useState } from "react";
import { useAtom } from "jotai";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { ArrowLeft, Plus, ShoppingBag, ShoppingCart } from "lucide-react";
import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import {
  formVisibilityAtom,
  cartCountAtom,
  cartProductsAtom,
} from "@/Components/Atoms/CartFormAtoms";
import { CartForm } from "./Components/CartForm";
import { Footer } from "@/Components/Footers/Footer";
import { Products } from "./Products";
import { ProductPhotos } from "@/Components/Carousels/ProductPhotos";
import {
  ActionButton,
  FieldError,
  FormErrorBanner,
  SafeBoundary,
} from "@/Components/Resilience";
import { Dialog } from "@/Components/UI/Dialog";
import { SearchInput } from "@/Components/UI/Primitives";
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

const getInputClassName = (hasError = false) =>
  `h-10 w-full rounded-xl border bg-md-surface-lowest px-3.5 text-sm text-foreground placeholder:text-placeholder transition-colors focus:outline-none focus:ring-2 ${
    hasError
      ? "border-danger focus:border-danger focus:ring-danger/20"
      : "border-md-outline-variant focus:border-primary focus:ring-primary/20"
  }`;

const labelCls = "mb-1.5 block text-xs font-medium text-foreground";

function formatPrice(value) {
  const numeric = Number(value);
  return Number.isFinite(numeric) ? `${numeric.toFixed(2)} DA` : `${value ?? 0}.00 DA`;
}

function ProductDetailSkeleton() {
  return (
    <div
      className="grid animate-pulse grid-cols-1 items-start gap-8 lg:grid-cols-12"
      aria-busy="true"
      aria-label="Loading product details"
    >
      <div className="space-y-4 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5 lg:col-span-5">
        <div className="aspect-square w-full rounded-[20px] bg-skeleton" />
        <div className="flex items-start justify-between gap-4 border-t border-md-outline-variant pt-4">
          <div className="h-6 w-2/3 rounded-full bg-skeleton" />
          <div className="h-6 w-24 rounded-full bg-skeleton" />
        </div>
        <div className="flex flex-wrap gap-1.5">
          <div className="h-5 w-16 rounded-full bg-skeleton" />
          <div className="h-5 w-20 rounded-full bg-skeleton" />
        </div>
        <div className="space-y-2 pt-1">
          <div className="h-3.5 w-16 rounded-full bg-skeleton" />
          <div className="h-10 w-full rounded-xl bg-skeleton" />
        </div>
        <div className="h-9 w-full rounded-full bg-skeleton" />
      </div>

      <div className="space-y-5 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-6 lg:col-span-7">
        <div className="space-y-2 border-b border-md-outline-variant pb-4">
          <div className="h-6 w-48 rounded-full bg-skeleton" />
          <div className="h-3.5 w-72 max-w-full rounded-full bg-skeleton" />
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
          <div className="h-3.5 w-28 rounded-full bg-skeleton" />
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
        <div className="flex items-center justify-between border-t border-md-outline-variant pt-4">
          <div className="h-4 w-24 rounded-full bg-skeleton" />
          <div className="h-5 w-28 rounded-full bg-skeleton" />
        </div>
        <div className="h-10 w-full rounded-full bg-skeleton" />
      </div>
    </div>
  );
}

function ProductGridSkeleton({ count = 8 }) {
  return (
    <div
      className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4"
      aria-busy="true"
      aria-label="Loading products"
    >
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="flex animate-pulse flex-col justify-between overflow-hidden rounded-[24px] border border-md-outline-variant bg-md-surface-lowest"
        >
          <div>
            <div className="border-b border-md-outline-variant bg-md-surface-low/60 p-3">
              <div className="aspect-square w-full rounded-[20px] bg-skeleton" />
            </div>
            <div className="space-y-2.5 p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="h-4 w-2/3 rounded-full bg-skeleton" />
                <div className="h-4 w-16 rounded-full bg-skeleton" />
              </div>
              <div className="flex flex-wrap gap-1.5">
                <div className="h-5 w-14 rounded-full bg-skeleton" />
                <div className="h-5 w-16 rounded-full bg-skeleton" />
              </div>
            </div>
          </div>
          <div className="border-t border-md-outline-variant bg-md-surface-low/40 p-4 pt-3">
            <div className="h-9 w-full rounded-full bg-skeleton" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ProductDetails() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [form, setForm] = useAtom(formVisibilityAtom);
  const [cartCount, setCartCount] = useAtom(cartCountAtom);
  const [, setCartProducts] = useAtom(cartProductsAtom);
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
    setQte(1);
    setFieldErrors({});
    setFormError("");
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

  const productTags = product?.tags
    ? product.tags
        .split("-")
        .map((tag) => tag.trim())
        .filter(Boolean)
    : [];

  const numericQty = Number(qte);
  const unitPrice = Number(product?.price);
  const orderTotal =
    Number.isFinite(unitPrice) && Number.isFinite(numericQty) && numericQty > 0
      ? unitPrice * numericQty
      : 0;

  const handleAddToCart = () => {
    if (!product?.id) return;
    const parsedQty = positiveNumberSchema("Quantity").safeParse(qte);
    if (!parsedQty.success) {
      setFieldErrors((prev) => ({
        ...prev,
        qte: parsedQty.error.issues[0]?.message || "Quantity must be greater than 0",
      }));
      return;
    }

    const qtyToAdd = Math.trunc(parsedQty.data);
    setCartProducts((prev) => {
      const existingProduct = prev.find((item) => item.id === product.id);
      if (existingProduct) {
        return prev.map((item) =>
          item.id === product.id
            ? { ...item, qte: (Number(item.qte) || 0) + qtyToAdd }
            : item
        );
      }
      return [...prev, { ...product, qte: qtyToAdd }];
    });
    setCartCount((prev) => prev + qtyToAdd);
    notifySuccess(`${product.name} added to cart`);
  };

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

  const lastNameError = fieldErrors.lastName || fieldErrors.lastname;
  const firstNameError = fieldErrors.firstName || fieldErrors.firstname;

  return (
    <div className="flex min-h-screen w-full flex-col bg-md-surface text-foreground">
      <IndexNavbar />

      <div className="sticky top-[61px] z-20 border-b border-md-outline-variant bg-md-surface/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link
            to="/library"
            className="inline-flex h-8 items-center justify-center gap-1.5 rounded-full border border-md-outline-variant bg-md-surface-lowest px-3.5 text-xs font-medium leading-none text-foreground transition-[border-radius,background-color] hover:border-md-outline hover:bg-md-surface-high active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <ArrowLeft className="h-3.5 w-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
            <span>{t("backToLibrary")}</span>
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/library/cart"
              className="inline-flex h-8 items-center justify-center gap-1.5 rounded-full border border-md-outline-variant bg-md-surface-lowest px-3.5 text-xs font-medium leading-none text-foreground transition-[border-radius,background-color] hover:border-md-outline hover:bg-md-surface-high active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <ShoppingCart className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t("goToCart")}</span>
            </Link>
            <ActionButton
              type="button"
              variant="primary"
              size="sm"
              onClick={() => setForm(true)}
            >
              <ShoppingBag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t("quickCart")}</span>
              {cartCount > 0 ? (
                <span className="font-mono-num rounded-full bg-white/20 px-1.5 py-0.5 text-xs font-bold leading-none">
                  {cartCount}
                </span>
              ) : null}
            </ActionButton>
          </div>
        </div>
      </div>

      <Dialog
        open={Boolean(form)}
        onClose={() => setForm(false)}
        size="xl"
        title={t("libraryShoppingCart")}
        closeLabel={t("close")}
      >
        <CartForm />
      </Dialog>

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-12 px-4 py-10 sm:px-6">
        <SafeBoundary title="Unable to display product details" onReset={loadProduct}>
          {isProductLoading ? (
            <ProductDetailSkeleton />
          ) : productError || !product?.id ? (
            <div
              role="alert"
              className="flex flex-col items-center justify-center gap-4 rounded-[24px] border border-danger/30 bg-danger/5 p-10 text-center"
            >
              <div className="space-y-1">
                <h1 className="font-display text-lg font-bold text-foreground">
                  Product unavailable
                </h1>
                <p className="text-xs text-muted">
                  {productError || "We could not find the requested library item."}
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <ActionButton variant="secondary" onClick={loadProduct}>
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
              <div className="space-y-4 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5 lg:col-span-5">
                <div className="aspect-square overflow-hidden rounded-[20px] border border-md-outline-variant bg-md-surface-low">
                  <SafeBoundary variant="inline" fallback={null}>
                    <ProductPhotos key={product.id} product={product} />
                  </SafeBoundary>
                </div>

                <div className="space-y-2.5 border-t border-md-outline-variant pt-4">
                  <div className="flex items-start justify-between gap-4">
                    <h1 className="font-display text-lg font-semibold text-foreground">
                      {product.name}
                    </h1>
                    <span className="font-mono-num shrink-0 text-base font-bold text-primary">
                      {formatPrice(product.price)}
                    </span>
                  </div>

                  {productTags.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {productTags.map((tag, tagIndex) => (
                        <span
                          key={`${tag}-${tagIndex}`}
                          className="rounded-full border border-md-outline-variant bg-md-surface-container px-2.5 py-0.5 text-xs font-medium text-muted"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </div>

                <div>
                  <label htmlFor="product-detail-qte" className={labelCls}>
                    Quantity
                  </label>
                  <input
                    id="product-detail-qte"
                    type="number"
                    min={1}
                    onWheel={(e) => e.target.blur()}
                    value={qte}
                    aria-invalid={Boolean(fieldErrors.qte) || undefined}
                    onChange={(e) => {
                      setQte(e.target.value);
                      clearFieldError("qte");
                    }}
                    className={getInputClassName(Boolean(fieldErrors.qte))}
                  />
                  <FieldError error={fieldErrors.qte} />
                </div>

                <ActionButton
                  type="button"
                  variant="secondary"
                  size="md"
                  className="w-full"
                  onClick={handleAddToCart}
                >
                  <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{t("addToCart")}</span>
                </ActionButton>
              </div>

              <form
                onSubmit={create_order}
                noValidate
                className="space-y-4 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-6 lg:col-span-7"
              >
                <div className="border-b border-md-outline-variant pb-4">
                  <h2 className="font-display text-xl font-bold text-foreground">
                    Express direct order
                  </h2>
                  <p className="mt-1 text-xs text-muted">
                    Order this item directly for campus pickup or delivery.
                  </p>
                </div>

                <FormErrorBanner message={formError} />

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="product-detail-lastname" className={labelCls}>
                      Last name
                    </label>
                    <input
                      id="product-detail-lastname"
                      type="text"
                      className={getInputClassName(Boolean(lastNameError))}
                      placeholder="Last name"
                      aria-invalid={Boolean(lastNameError) || undefined}
                      onChange={(e) => {
                        setLastName(e.target.value);
                        clearFieldError("lastName");
                      }}
                      value={lastName}
                    />
                    <FieldError error={lastNameError} />
                  </div>
                  <div>
                    <label htmlFor="product-detail-firstname" className={labelCls}>
                      First name
                    </label>
                    <input
                      id="product-detail-firstname"
                      type="text"
                      className={getInputClassName(Boolean(firstNameError))}
                      placeholder="First name"
                      aria-invalid={Boolean(firstNameError) || undefined}
                      onChange={(e) => {
                        setFirstName(e.target.value);
                        clearFieldError("firstName");
                      }}
                      value={firstName}
                    />
                    <FieldError error={firstNameError} />
                  </div>
                </div>

                <div>
                  <label htmlFor="product-detail-phone" className={labelCls}>
                    Phone number
                  </label>
                  <input
                    id="product-detail-phone"
                    type="tel"
                    inputMode="tel"
                    className={getInputClassName(Boolean(fieldErrors.phone_numbers))}
                    placeholder="0550 00 00 00"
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
                    <label htmlFor="product-detail-email" className={labelCls}>
                      Email address
                    </label>
                    <input
                      id="product-detail-email"
                      type="email"
                      className={getInputClassName(Boolean(fieldErrors.email))}
                      placeholder="you@example.com"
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
                    <label htmlFor="product-detail-gender" className={labelCls}>
                      Gender
                    </label>
                    <select
                      id="product-detail-gender"
                      className={getInputClassName(Boolean(fieldErrors.gender))}
                      aria-invalid={Boolean(fieldErrors.gender) || undefined}
                      onChange={(e) => {
                        setGender(e.target.value);
                        clearFieldError("gender");
                      }}
                      value={gender}
                    >
                      <option value="">Select gender</option>
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                    </select>
                    <FieldError error={fieldErrors.gender} />
                  </div>
                </div>

                <div className="flex items-center justify-between border-t border-md-outline-variant pt-4">
                  <span className="text-xs font-medium text-muted">Order total</span>
                  <span className="font-mono-num text-base font-bold text-foreground">
                    {orderTotal.toFixed(2)} DA
                  </span>
                </div>

                <ActionButton
                  type="submit"
                  size="lg"
                  loading={loading}
                  loadingText="Ordering..."
                  className="w-full"
                >
                  Place order now
                </ActionButton>
              </form>
            </div>
          )}
        </SafeBoundary>

        <section className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-md-outline-variant pb-4">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-display text-xl font-bold text-foreground">
                Related library catalog
              </h2>
              {isProductsLoading ? (
                <div className="h-6 w-20 animate-pulse rounded-full bg-skeleton" />
              ) : !productsError ? (
                <span className="font-mono-num rounded-full border border-md-outline-variant bg-md-surface-low px-3 py-1 text-xs font-medium text-muted">
                  {t("libraryItemsCount", { count: filteredProducts.length })}
                </span>
              ) : null}
            </div>
            <SearchInput
              id="related-products-search"
              value={searchQuery}
              onChange={(val) => setSearchQuery(val)}
              placeholder={t("searchPlaceholder")}
              ariaLabel={t("searchPlaceholder")}
              className="w-full sm:max-w-xs"
            />
          </div>

          <SafeBoundary title="Unable to display products" onReset={loadProducts}>
            {isProductsLoading ? (
              <ProductGridSkeleton count={8} />
            ) : productsError ? (
              <div
                role="alert"
                className="flex flex-col items-center justify-center gap-4 rounded-[24px] border border-danger/30 bg-danger/5 p-10 text-center"
              >
                <div className="space-y-1">
                  <h3 className="font-display text-base font-semibold text-foreground">
                    {t("libraryLoadError")}
                  </h3>
                  <p className="text-xs text-muted">{productsError}</p>
                </div>
                <ActionButton onClick={loadProducts} variant="secondary" size="sm">
                  {t("commonRetry")}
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
