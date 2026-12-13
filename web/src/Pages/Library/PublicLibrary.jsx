import { useCallback, useEffect, useState } from "react";
import { useAtom } from "jotai";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Search, ShoppingBag } from "lucide-react";
import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import { formVisibilityAtom, cartCountAtom } from "@/Components/Atoms/CartFormAtoms";
import { CartForm } from "./Components/CartForm";
import { PublicLibrary as PublicLibraryCarousel } from "@/Components/Carousels/PublicLibrary";
import { Footer } from "@/Components/Footers/Footer";
import { Products } from "./Products";
import { FormModal } from "@/Components/Dropdowns/FormModal";
import { ActionButton, CardGridSkeleton, SafeBoundary } from "@/Components/Resilience";
import { extractApiErrors } from "@/config/axios.js";
import { fetchProducts } from "@/services/products.js";

export function PublicLibrary() {
  const { t } = useTranslation();
  const [form, setForm] = useAtom(formVisibilityAtom);
  const [cartCount] = useAtom(cartCountAtom);
  const [products, setProducts] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const loadProducts = useCallback(async () => {
    setIsLoading(true);
    setError("");
    try {
      const res = await fetchProducts({ page: currentPage });
      setProducts(res?.data ?? []);
      setTotalPages(res?.last_page ?? 1);
    } catch (err) {
      const { message } = extractApiErrors(err);
      setError(message || "Unable to load library catalog right now.");
    } finally {
      setIsLoading(false);
    }
  }, [currentPage]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const filteredProducts = products.filter((p) =>
    (p.name ?? "").toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="flex min-h-screen w-full flex-col bg-surface text-foreground">
      <IndexNavbar />

      <SafeBoundary title="Library showcase unavailable">
        <PublicLibraryCarousel />
      </SafeBoundary>

      {/* Sticky Bookstore Search & Cart Bar */}
      <div className="sticky top-[57px] z-20 border-b border-border bg-canvas/95 backdrop-blur-xs">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="relative flex-1 min-w-[220px] max-w-md">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
            <input
              type="text"
              placeholder={t("searchPlaceholder")}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full rounded-md border border-border bg-surface py-2 pe-3 ps-9 text-xs text-foreground placeholder:text-placeholder focus:border-primary focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/library/cart"
              className="inline-flex items-center rounded-md border border-border bg-surface px-3.5 py-2 text-xs font-medium text-foreground transition-colors hover:bg-surface-elevated"
            >
              {t("goToCart")}
            </Link>
            <button
              type="button"
              onClick={() => setForm(true)}
              className="relative inline-flex items-center gap-2 rounded-md bg-primary px-3.5 py-2 text-xs font-medium text-on-primary transition-colors hover:bg-primary-hover"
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
        <FormModal hide={() => setForm(false)} title={t("libraryShoppingCart")}>
          <CartForm />
        </FormModal>
      ) : null}

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
        <div className="mb-6 flex items-baseline justify-between gap-4 border-b border-border pb-4">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-foreground">
              {t("libraryCatalogTitle")}
            </h2>
            <p className="mt-1 text-xs text-muted">
              {t("libraryCatalogSub")}
            </p>
          </div>
          <span className="font-mono-num text-xs text-muted">
            {t("libraryItemsCount", { count: filteredProducts.length })}
          </span>
        </div>

        <SafeBoundary title="Unable to display products" onReset={loadProducts}>
          {isLoading ? (
            <CardGridSkeleton count={8} />
          ) : error ? (
            <div className="flex flex-col items-center justify-center gap-4 rounded-lg border border-danger/30 bg-danger/5 p-10 text-center">
              <div className="space-y-1">
                <h3 className="font-display text-base font-semibold text-foreground">
                  {t("libraryLoadError")}
                </h3>
                <p className="text-xs text-muted">{error}</p>
              </div>
              <ActionButton onClick={loadProducts} variant="secondary">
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
      </main>

      <Footer />
    </div>
  );
}
