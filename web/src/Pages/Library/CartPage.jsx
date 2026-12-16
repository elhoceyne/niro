import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeft } from "lucide-react";
import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import { Footer } from "@/Components/Footers/Footer";
import { Products } from "./Products";
import { CartPageForm } from "./Components/CartPageForm";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { SearchInput } from "@/Components/UI/Primitives";
import { extractApiErrors } from "@/config/axios.js";
import { fetchProducts } from "@/services/products.js";

function ProductGridSkeleton({ count = 8 }) {
  const { t } = useTranslation();
  return (
    <div
      className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4"
      aria-busy="true"
      aria-label={t("loadingProducts")}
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

export function CartPage() {
  const { t } = useTranslation();
  const [products, setProducts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
    }, 220);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  const loadProducts = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const res = await fetchProducts({
        page: currentPage,
        ...(debouncedSearch ? { search: debouncedSearch } : {}),
      });
      setProducts(res?.data ?? []);
      setTotalPages(res?.last_page ?? 1);
    } catch (err) {
      const { message } = extractApiErrors(err);
      setError(message || t("unableToLoadCatalog"));
    } finally {
      setIsLoading(false);
    }
  }, [currentPage, debouncedSearch, t]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  return (
    <div className="flex min-h-screen w-full flex-col bg-md-surface text-foreground">
      <IndexNavbar />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-12 px-4 py-10 sm:px-6">
        <section className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-md-outline-variant pb-4">
            <div className="min-w-0">
              <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
                {t("libraryShoppingCart")}
              </h1>
              <p className="mt-1 text-xs text-muted">
                {t("libraryCatalogSub")}
              </p>
            </div>
            <Link
              to="/library"
              data-label="cart-back-to-library"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-md-outline-variant bg-md-surface-lowest px-4 text-xs font-medium leading-none text-foreground transition-[border-radius,background-color] hover:border-md-outline hover:bg-md-surface-high active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <ArrowLeft className="h-3.5 w-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
              <span>{t("backToLibrary")}</span>
            </Link>
          </div>

          <SafeBoundary title={t("cartFormUnavailable")}>
            <CartPageForm />
          </SafeBoundary>
        </section>

        <section className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-md-outline-variant pb-4">
            <h2 className="font-display text-xl font-bold text-foreground">
              {t("moreFromNiroLibrary")}
            </h2>
            <SearchInput
              id="cart-catalog-search"
              value={searchQuery}
              onChange={(val) => {
                setSearchQuery(val);
                setCurrentPage(1);
              }}
              placeholder={t("searchPlaceholder")}
              ariaLabel={t("searchPlaceholder")}
              className="w-full sm:max-w-xs"
            />
          </div>

          <SafeBoundary title={t("unableToDisplayProducts")} onReset={loadProducts}>
            {isLoading ? (
              <ProductGridSkeleton count={8} />
            ) : error ? (
              <div
                role="alert"
                className="flex flex-col items-center justify-center gap-4 rounded-[24px] border border-danger/30 bg-danger/5 p-10 text-center"
              >
                <div className="space-y-1">
                  <h3 className="font-display text-base font-semibold text-foreground">
                    {t("libraryLoadError")}
                  </h3>
                  <p className="text-xs text-muted">{error}</p>
                </div>
                <ActionButton onClick={loadProducts} variant="secondary" size="sm">
                  {t("commonRetry")}
                </ActionButton>
              </div>
            ) : (
              <Products
                products={products}
                setProducts={setProducts}
                currentPage={currentPage}
                setCurrentPage={setCurrentPage}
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
