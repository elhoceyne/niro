import { useAtom } from "jotai";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { cartProductsAtom, cartCountAtom } from "@/Components/Atoms/CartFormAtoms";
import { ProductPhotos } from "@/Components/Carousels/ProductPhotos";
import { SafeBoundary } from "@/Components/Resilience";

export function Products({ products, setCurrentPage, currentPage = 1, totalPages = 1 }) {
  const { t } = useTranslation();
  const [, setCartCount] = useAtom(cartCountAtom);
  const [, setCartProducts] = useAtom(cartProductsAtom);

  const handlePageChange = (page) => {
    setCurrentPage?.(page);
  };

  const handleAddButton = (data) => {
    setCartProducts((prev) => {
      const existingProduct = prev.find((product) => product.id === data.id);
      if (existingProduct) {
        return prev.map((product) =>
          product.id === data.id ? { ...product, qte: product.qte + 1 } : product
        );
      }
      return [...prev, { ...data, qte: 1 }];
    });
    setCartCount((prev) => prev + 1);
  };

  return (
    <div className="space-y-8">
      {!products || products.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border bg-canvas/50 p-12 text-center">
          <p className="text-sm font-medium text-foreground">No library items found</p>
          <p className="mt-1 text-xs text-muted">
            Try clearing your search query or check back soon for new academic releases.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {products.map((product) => (
            <article
              key={product.id}
              className="flex flex-col justify-between overflow-hidden rounded-lg border border-border bg-surface transition-colors hover:border-primary/40"
            >
              <div>
                <div className="border-b border-border bg-canvas p-3">
                  <SafeBoundary variant="inline" fallback={null}>
                    <ProductPhotos product={product} />
                  </SafeBoundary>
                </div>

                <div className="space-y-2.5 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      to={`/products/${product.id}`}
                      className="line-clamp-2 text-sm font-semibold text-foreground hover:text-primary"
                    >
                      {product.name}
                    </Link>
                    <span className="font-mono-num shrink-0 text-sm font-bold text-primary">
                      {product.price}.00 DA
                    </span>
                  </div>

                  {product.tags ? (
                    <div className="flex flex-wrap gap-1.5">
                      {product.tags
                        .split("-")
                        .map((tag) => tag.trim())
                        .filter(Boolean)
                        .map((tag, index) => (
                          <span
                            key={index}
                            className="rounded-sm border border-border bg-canvas px-2 py-0.5 text-[11px] font-medium text-muted"
                          >
                            {tag}
                          </span>
                        ))}
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="border-t border-border p-4 pt-3">
                <button
                  type="button"
                  onClick={() => handleAddButton(product)}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-primary px-3.5 py-2 text-xs font-medium text-on-primary transition-colors hover:bg-primary-hover"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>{t("addToCart")}</span>
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {totalPages > 1 ? (
        <div className="flex items-center justify-center gap-2 pt-2">
          <button
            type="button"
            disabled={currentPage <= 1}
            onClick={() => handlePageChange(currentPage - 1)}
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3.5 py-2 text-xs font-medium text-foreground transition-colors hover:bg-surface-elevated disabled:cursor-not-allowed disabled:opacity-50"
          >
            <ChevronLeft className="h-3.5 w-3.5 rtl:rotate-180" />
            <span>{t("previous")}</span>
          </button>
          <span className="font-mono-num px-3 text-xs text-muted">
            {currentPage} / {totalPages}
          </span>
          <button
            type="button"
            disabled={currentPage >= totalPages}
            onClick={() => handlePageChange(currentPage + 1)}
            className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3.5 py-2 text-xs font-medium text-foreground transition-colors hover:bg-surface-elevated disabled:cursor-not-allowed disabled:opacity-50"
          >
            <span>{t("next")}</span>
            <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" />
          </button>
        </div>
      ) : null}
    </div>
  );
}
