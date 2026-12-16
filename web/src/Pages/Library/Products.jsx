import { useAtom } from "jotai";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { cartProductsAtom, cartCountAtom } from "@/Components/Atoms/CartFormAtoms";
import { ProductPhotos } from "@/Components/Carousels/ProductPhotos";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { EmptyState } from "@/Components/UI/Primitives";
import { formatCurrency } from "@/utils/i18nDynamic.js";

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
        <EmptyState title={t("libraryEmptyTitle")} description={t("libraryEmptySub")} />
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {products.map((product, index) => (
            <article
              key={product.id ?? index}
              className="flex flex-col justify-between overflow-hidden rounded-[24px] border border-md-outline-variant bg-md-surface-lowest transition-colors hover:border-primary/40 hover:bg-md-surface-low/40"
            >
              <div>
                <div className="border-b border-md-outline-variant bg-md-surface-low/60 p-3">
                  <SafeBoundary variant="inline" fallback={null}>
                    <ProductPhotos product={product} />
                  </SafeBoundary>
                </div>

                <div className="space-y-2.5 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <Link
                      to={`/products/${product.id}`}
                      className="line-clamp-2 rounded-sm text-sm font-semibold text-foreground transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                      {product.name}
                    </Link>
                    <span className="font-mono-num shrink-0 text-sm font-bold text-primary">
                      {formatCurrency(product.price ?? 0, "DZD")}
                    </span>
                  </div>

                  {product.tags ? (
                    <div className="flex flex-wrap gap-1.5">
                      {product.tags
                        .split("-")
                        .map((tag) => tag.trim())
                        .filter(Boolean)
                        .map((tag, tagIndex) => (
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
              </div>

              <div className="border-t border-md-outline-variant bg-md-surface-low/40 p-4 pt-3">
                <ActionButton
                  type="button"
                  dataLabel={`add-to-cart-${product.id}`}
                  variant="primary"
                  size="md"
                  className="w-full"
                  onClick={() => handleAddButton(product)}
                >
                  <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{t("addToCart")}</span>
                </ActionButton>
              </div>
            </article>
          ))}
        </div>
      )}

      {totalPages > 1 ? (
        <div className="flex items-center justify-center gap-2 pt-2">
          <ActionButton
            type="button"
            dataLabel="products-prev-page"
            variant="secondary"
            size="sm"
            disabled={currentPage <= 1}
            onClick={() => handlePageChange(currentPage - 1)}
          >
            <ChevronLeft className="h-3.5 w-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
            <span>{t("previous")}</span>
          </ActionButton>
          <span className="font-mono-num rounded-full border border-md-outline-variant bg-md-surface-low px-3.5 py-1 text-xs font-medium text-muted">
            {currentPage} / {totalPages}
          </span>
          <ActionButton
            type="button"
            dataLabel="products-next-page"
            variant="secondary"
            size="sm"
            disabled={currentPage >= totalPages}
            onClick={() => handlePageChange(currentPage + 1)}
          >
            <span>{t("next")}</span>
            <ChevronRight className="h-3.5 w-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
          </ActionButton>
        </div>
      ) : null}
    </div>
  );
}
