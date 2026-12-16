import { useCallback, useEffect, useState } from "react";
import { useAtom } from "jotai";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ShoppingBag, ShoppingCart } from "lucide-react";
import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import { formVisibilityAtom, cartCountAtom } from "@/Components/Atoms/CartFormAtoms";
import { CartForm } from "./Components/CartForm";
import { PublicLibrary as PublicLibraryCarousel } from "@/Components/Carousels/PublicLibrary";
import { Footer } from "@/Components/Footers/Footer";
import { Products } from "./Products";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { Dialog } from "@/Components/UI/Dialog";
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

export function PublicLibrary() {
  const { t } = useTranslation();
  const [form, setForm] = useAtom(formVisibilityAtom);
  const [cartCount] = useAtom(cartCountAtom);
  const [products, setProducts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalProducts, setTotalProducts] = useState(0);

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
      const rows = res?.data ?? [];
      setProducts(rows);
      setTotalPages(res?.last_page ?? 1);
      setTotalProducts(res?.total ?? rows.length);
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

      <SafeBoundary title={t("libraryShowcaseUnavailable")}>
        <PublicLibraryCarousel />
      </SafeBoundary>

      {/* Sticky Bookstore Search & Cart Bar */}
      <div className="sticky top-[61px] z-20 border-b border-md-outline-variant bg-md-surface/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <SearchInput
            id="library-search"
            value={searchQuery}
            onChange={(val) => {
              setSearchQuery(val);
              setCurrentPage(1);
            }}
            placeholder={t("searchPlaceholder")}
            ariaLabel={t("searchPlaceholder")}
            className="min-w-[220px] flex-1 sm:max-w-md"
          />

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/library/cart"
              data-label="library-go-to-cart"
              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-full border border-md-outline-variant bg-md-surface-lowest px-4 text-xs font-medium leading-none text-foreground transition-[border-radius,background-color] hover:border-md-outline hover:bg-md-surface-high active:rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <ShoppingCart className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{t("goToCart")}</span>
            </Link>
            <ActionButton
              type="button"
              dataLabel="library-quick-cart-btn"
              variant="primary"
              size="md"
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
        dataLabel="library-cart-dialog"
        title={t("libraryShoppingCart")}
        closeLabel={t("close")}
      >
        <CartForm />
      </Dialog>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-md-outline-variant pb-4">
          <div className="min-w-0">
            <h2 className="font-display text-2xl font-bold tracking-tight text-foreground">
              {t("libraryCatalogTitle")}
            </h2>
            <p className="mt-1 text-xs text-muted">
              {t("libraryCatalogSub")}
            </p>
          </div>
          {isLoading ? (
            <div className="h-6 w-20 animate-pulse rounded-full bg-skeleton" />
          ) : !error ? (
            <span className="font-mono-num rounded-full border border-md-outline-variant bg-md-surface-low px-3 py-1 text-xs font-medium text-muted">
              {t("libraryItemsCount", { count: totalProducts })}
            </span>
          ) : null}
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
              setCurrentPage={setCurrentPage}
              currentPage={currentPage}
              totalPages={totalPages}
            />
          )}
        </SafeBoundary>
      </main>

      <Footer />
    </div>
  );
}
