import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowLeft, Search } from "lucide-react";
import { IndexNavbar } from "@/Components/Navbars/IndexNavbar";
import { Footer } from "@/Components/Footers/Footer";
import { Products } from "./Products";
import { CartPageForm } from "./Components/CartPageForm";
import { ActionButton, CardGridSkeleton, SafeBoundary } from "@/Components/Resilience";
import { extractApiErrors } from "@/config/axios.js";
import { fetchProducts } from "@/services/products.js";

export function CartPage() {
  const { t } = useTranslation();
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
    <div className="flex min-h-screen w-full flex-col bg-canvas text-foreground">
      <IndexNavbar />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-12 px-4 py-10 sm:px-6">
        <section className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
            <div>
              <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
                {t("libraryCatalogTitle")}
              </h1>
              <p className="mt-1 text-xs text-muted">
                {t("libraryCatalogSub")}
              </p>
            </div>
            <Link
              to="/library"
              className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3.5 py-2 text-xs font-medium text-foreground transition-colors hover:bg-surface-elevated"
            >
              <ArrowLeft className="h-3.5 w-3.5 rtl:rotate-180" />
              <span>{t("backToLibrary")}</span>
            </Link>
          </div>

          <div className="rounded-lg border border-border bg-surface p-5 sm:p-6">
            <SafeBoundary title="Cart form unavailable">
              <CartPageForm />
            </SafeBoundary>
          </div>
        </section>

        <section className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
            <h2 className="font-display text-xl font-bold text-foreground">
              More from Niro Library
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
            {isLoading ? (
              <CardGridSkeleton count={8} />
            ) : error ? (
              <div className="flex flex-col items-center justify-center gap-4 rounded-lg border border-danger/30 bg-danger/5 p-10 text-center">
                <div className="space-y-1">
                  <h3 className="font-display text-base font-semibold text-foreground">
                    Could not load library items
                  </h3>
                  <p className="text-xs text-muted">{error}</p>
                </div>
                <ActionButton onClick={loadProducts} variant="secondary">
                  Retry
                </ActionButton>
              </div>
            ) : (
              <Products
                products={filteredProducts}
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
