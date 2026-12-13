import { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ChevronLeft, ChevronRight, Info, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { Orders } from "./Orders/Orders";
import { ProductPhotos } from "@/Components/Carousels/ProductPhotos";
import { Form } from "./Products/Form";
import { FormModal } from "@/Components/Dropdowns/FormModal";
import { ActionButton, CardGridSkeleton, FormErrorBanner, SafeBoundary } from "@/Components/Resilience";
import { EmptyState, SectionHeader } from "@/Components/UI/Primitives";
import { useDeleteProduct, useProducts } from "@/hooks/useProducts.js";

export function Library() {
  const { t } = useTranslation();
  const [searchQuery, setSearchQuery] = useState("");
  const [method, setMethod] = useState("add");
  const [form, setForm] = useState(false);
  const [product, setProduct] = useState({});
  const [currentPage, setCurrentPage] = useState(1);

  const productsQuery = useProducts({ page: currentPage });
  const destroy = useDeleteProduct();

  const showForm = (action, data = {}) => {
    setMethod(action);
    setProduct(data);
    setForm(true);
  };
  const hide = () => setForm(false);

  const filteredProducts = (productsQuery.products ?? []).filter((p) =>
    (p.name ?? "").toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-8">
      {form ? (
        <FormModal hide={hide} title={method === "edit" ? "Edit Product" : "Add Product"}>
          <Form action={method} data={product} hide={hide} />
        </FormModal>
      ) : null}

      <SectionHeader
        title={t("navLibraryStore")}
        subtitle={t("libraryDetail")}
        action={
          <ActionButton type="button" onClick={() => showForm("add", {})}>
            <Plus className="h-3.5 w-3.5" />
            <span>Add Product</span>
          </ActionButton>
        }
      />

      <SafeBoundary title="Unable to load orders">
        <Orders />
      </SafeBoundary>

      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h4 className="font-display text-base font-semibold text-foreground">
            {t("libraryCatalogTitle")}
          </h4>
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

        <SafeBoundary title="Unable to display products" onReset={productsQuery.reload}>
          {productsQuery.error ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-surface p-4">
              <FormErrorBanner message={productsQuery.error} className="flex-1" />
              <ActionButton variant="secondary" onClick={productsQuery.reload}>
                Retry
              </ActionButton>
            </div>
          ) : null}

          {productsQuery.isLoading ? (
            <CardGridSkeleton count={8} />
          ) : !productsQuery.error && filteredProducts.length === 0 ? (
            <EmptyState
              title="No products in catalog"
              description="Add your first textbook, study guide, or kit to the institutional bookstore."
              actionLabel="Add Product"
              onAction={() => showForm("add", {})}
            />
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {filteredProducts.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-col justify-between overflow-hidden rounded-lg border border-border bg-surface"
                >
                  <div>
                    <div className="border-b border-border bg-canvas p-3">
                      <SafeBoundary variant="inline" fallback={null}>
                        <ProductPhotos product={p} />
                      </SafeBoundary>
                    </div>
                    <div className="space-y-2 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <Link
                          to={`/library/products/${p.id}`}
                          className="line-clamp-2 text-xs font-semibold text-foreground hover:text-primary"
                        >
                          {p.name}
                        </Link>
                        <span className="font-mono-num shrink-0 text-xs font-bold text-primary">
                          {p.price}.00 DA
                        </span>
                      </div>

                      {p.tags ? (
                        <div className="flex flex-wrap gap-1">
                          {p.tags
                            .split("-")
                            .map((tag) => tag.trim())
                            .filter(Boolean)
                            .map((tag, i) => (
                              <span
                                key={i}
                                className="rounded-sm border border-border bg-canvas px-1.5 py-0.5 text-[10px] text-muted"
                              >
                                {tag}
                              </span>
                            ))}
                        </div>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-1.5 border-t border-border px-4 py-2.5">
                    <Link
                      to={`/library/products/${p.id}`}
                      aria-label="Product details"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border bg-surface text-muted transition-colors hover:bg-surface-elevated hover:text-foreground"
                    >
                      <Info className="h-3.5 w-3.5" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => showForm("edit", p)}
                      aria-label="Edit product"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border bg-surface text-muted transition-colors hover:bg-surface-elevated hover:text-foreground"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={destroy.deletingId === p.id}
                      onClick={() => destroy(p.id)}
                      aria-label="Delete product"
                      className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border bg-surface text-danger transition-colors hover:bg-danger/10 disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </SafeBoundary>

        <div className="flex items-center justify-center gap-2 pt-2">
          <ActionButton
            variant="secondary"
            disabled={currentPage <= 1 || productsQuery.isLoading}
            onClick={() => setCurrentPage((p) => p - 1)}
          >
            <ChevronLeft className="h-3.5 w-3.5 rtl:rotate-180" />
            <span>Previous</span>
          </ActionButton>
          <ActionButton
            variant="secondary"
            disabled={currentPage >= (productsQuery.totalPages || 1) || productsQuery.isLoading}
            onClick={() => setCurrentPage((p) => p + 1)}
          >
            <span>Next</span>
            <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" />
          </ActionButton>
        </div>
      </div>
    </div>
  );
}
