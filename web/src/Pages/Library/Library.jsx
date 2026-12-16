import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Info, LayoutGrid, Pencil, Plus, Trash2, Wallet } from "lucide-react";
import { AuthorPayouts } from "./AuthorPayouts";
import { Orders } from "./Orders/Orders";
import { ProductPhotos } from "@/Components/Carousels/ProductPhotos";
import { Form } from "./Products/Form";
import { ActionButton, FormErrorBanner, SafeBoundary } from "@/Components/Resilience";
import { ActionTooltip } from "@/Components/UI/ActionTooltip";
import { Dialog } from "@/Components/UI/Dialog";
import {
	EmptyState,
	IconButton,
	SearchInput,
	SectionHeader,
	SegmentedTabs,
	StatusBadge,
	TablePagination,
} from "@/Components/UI/Primitives";
import { useDeleteProduct, useProducts } from "@/hooks/useProducts.js";
import { formatCurrency } from "@/utils/i18nDynamic.js";

export function Library() {
  const { t } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get("tab") === "author-payouts" ? "author-payouts" : "overview";
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [method, setMethod] = useState("add");
  const [form, setForm] = useState(false);
  const [product, setProduct] = useState({});
  const [currentPage, setCurrentPage] = useState(1);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
    }, 220);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  const productsQuery = useProducts({
    page: currentPage,
    ...(debouncedSearch ? { search: debouncedSearch } : {}),
  });
  const destroy = useDeleteProduct();

  const tabItems = useMemo(
    () => [
      {
        id: "overview",
        label: t("libraryOverviewTab", { defaultValue: "Orders & Catalog" }),
        icon: LayoutGrid,
        dataLabel: "library-tab-overview",
      },
      {
        id: "author-payouts",
        label: t("authorPayoutsTitle", { defaultValue: "Author Royalties & Payouts" }),
        icon: Wallet,
        dataLabel: "library-tab-author-payouts",
      },
    ],
    [t]
  );

  const handleTabChange = (nextTab) => {
    const nextParams = new URLSearchParams(searchParams);
    if (nextTab === "author-payouts") {
      nextParams.set("tab", "author-payouts");
    } else {
      nextParams.delete("tab");
    }
    setSearchParams(nextParams, { replace: true });
  };

  const showForm = (action, data = {}) => {
    setMethod(action);
    setProduct(data);
    setForm(true);
  };
  const hide = () => setForm(false);

  const products = productsQuery.products ?? [];

  const hasSearch = searchQuery.trim().length > 0;

  return (
    <div className="space-y-8">
      <Dialog
        open={form}
        onClose={hide}
        size="md"
        dataLabel="library-product-form-dialog"
        title={method === "edit" ? t("editProduct") : t("addProduct")}
        closeLabel={t("close")}
      >
        <Form action={method} data={product} hide={hide} />
      </Dialog>

      <SectionHeader
        title={t("navLibraryStore")}
        subtitle={t("libraryDetail")}
        action={
          <ActionButton
            type="button"
            dataLabel="library-add-product-btn"
            onClick={() => showForm("add", {})}
          >
            <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{t("addProduct")}</span>
          </ActionButton>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <SegmentedTabs
          items={tabItems}
          activeId={activeTab}
          onChange={handleTabChange}
        />
      </div>

      {activeTab === "author-payouts" ? (
        <SafeBoundary title={t("unableToLoadAuthorPayouts", { defaultValue: "Unable to load author royalties" })}>
          <AuthorPayouts />
        </SafeBoundary>
      ) : (
        <>
          <SafeBoundary title={t("unableToLoadOrders")}>
            <Orders />
          </SafeBoundary>

          <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-base font-semibold text-foreground">
            {t("libraryCatalogTitle")}
          </h2>
          <SearchInput
            id="library-dashboard-products-search"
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

        <SafeBoundary title={t("unableToDisplayProducts")} onReset={productsQuery.reload}>
          {productsQuery.error ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[20px] border border-md-outline-variant bg-md-surface-low p-4">
              <FormErrorBanner message={productsQuery.error} className="flex-1" />
              <ActionButton variant="secondary" size="sm" onClick={productsQuery.reload}>
                {t("commonRetry")}
              </ActionButton>
            </div>
          ) : null}

          {productsQuery.isLoading ? (
            <div
              className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4"
              aria-busy="true"
              aria-label={t("loadingProducts")}
            >
              {Array.from({ length: 8 }).map((_, idx) => (
                <div
                  key={idx}
                  className="flex animate-pulse flex-col overflow-hidden rounded-[24px] border border-md-outline-variant bg-md-surface-lowest"
                >
                  <div className="border-b border-md-outline-variant bg-md-surface-low/60 p-3">
                    <div className="aspect-square w-full rounded-[20px] bg-skeleton" />
                  </div>
                  <div className="space-y-2.5 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div className="h-4 w-2/3 rounded-full bg-skeleton" />
                      <div className="h-4 w-16 rounded-full bg-skeleton" />
                    </div>
                    <div className="flex gap-1">
                      <div className="h-4 w-12 rounded-full bg-skeleton" />
                      <div className="h-4 w-14 rounded-full bg-skeleton" />
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-1.5 border-t border-md-outline-variant px-4 py-2.5">
                    <div className="h-7 w-7 rounded-full bg-skeleton" />
                    <div className="h-7 w-7 rounded-full bg-skeleton" />
                    <div className="h-7 w-7 rounded-full bg-skeleton" />
                  </div>
                </div>
              ))}
            </div>
          ) : !productsQuery.error && products.length === 0 ? (
            hasSearch ? (
              <EmptyState
                title={t("noMatchingProducts")}
                description={t("noMatchingProductsSub")}
                actionLabel={t("clearSearch")}
                onAction={() => {
                  setSearchQuery("");
                  setCurrentPage(1);
                }}
              />
            ) : (
              <EmptyState
                title={t("noProductsInCatalog")}
                description={t("noProductsInCatalogSub")}
                actionLabel={t("addProduct")}
                onAction={() => showForm("add", {})}
              />
            )
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {products.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-col justify-between overflow-hidden rounded-[24px] border border-md-outline-variant bg-md-surface-lowest transition-colors hover:border-primary/40 hover:bg-md-surface-low/40"
                >
                  <div>
                    <div className="border-b border-md-outline-variant bg-md-surface-low/60 p-3">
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
                          {formatCurrency(p.price ?? 0, "DZD")}
                        </span>
                      </div>

                      {p.ownership_type && p.ownership_type !== "school" ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <StatusBadge tone={p.ownership_type === "teacher" ? "primary" : "warning"}>
                            {p.ownership_type === "teacher"
                              ? [
                                  p.author_teacher?.user?.firstname ?? p.authorTeacher?.user?.firstname,
                                  p.author_teacher?.user?.lastname ?? p.authorTeacher?.user?.lastname,
                                ]
                                  .filter(Boolean)
                                  .join(" ") ||
                                t("ownershipSchoolTeacher", { defaultValue: "School Teacher Author" })
                              : p.author_name ||
                                t("ownershipExternalAuthor", { defaultValue: "External Author" })}
                          </StatusBadge>
                          {p.author_cut_value !== null &&
                          p.author_cut_value !== undefined &&
                          p.author_cut_value !== "" ? (
                            <StatusBadge tone="info" className="font-mono-num">
                              {p.author_cut_type === "fixed"
                                ? `${formatCurrency(p.author_cut_value, "DZD")} / ${t("unitShort", { defaultValue: "unit" })}`
                                : `${Number(p.author_cut_value)}%`}
                            </StatusBadge>
                          ) : null}
                        </div>
                      ) : null}

                      {p.tags ? (
                        <div className="flex flex-wrap gap-1">
                          {p.tags
                            .split("-")
                            .map((tag) => tag.trim())
                            .filter(Boolean)
                            .map((tag, i) => (
                              <span
                                key={i}
                                className="rounded-full border border-md-outline-variant bg-md-surface-container px-2.5 py-0.5 text-xs font-medium text-muted"
                              >
                                {tag}
                              </span>
                            ))}
                        </div>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-1.5 border-t border-md-outline-variant px-4 py-2.5">
                    <ActionTooltip label={t("productDetails")}>
                      <Link
                        to={`/library/products/${p.id}`}
                        data-label={`product-details-${p.id}`}
                        aria-label={t("productDetails")}
                        className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-info/30 bg-info/10 text-info leading-none transition-[border-radius,background-color] hover:border-info/50 hover:bg-info/20 active:rounded-lg"
                      >
                        <Info className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </ActionTooltip>
                    <IconButton
                      tone="warning"
                      size="sm"
                      dataLabel={`edit-product-${p.id}`}
                      onClick={() => showForm("edit", p)}
                      aria-label={t("editProduct")}
                    >
                      <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                    </IconButton>
                    <IconButton
                      tone="danger"
                      size="sm"
                      dataLabel={`delete-product-${p.id}`}
                      loading={destroy.deletingId === p.id}
                      disabled={destroy.deletingId === p.id}
                      onClick={() => destroy(p.id)}
                      aria-label={t("deleteProduct")}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </IconButton>
                  </div>
                </div>
              ))}
            </div>
          )}
        </SafeBoundary>

        {!productsQuery.error && (products.length > 0 || currentPage > 1) ? (
          <TablePagination
            currentPage={currentPage}
            totalPages={productsQuery.totalPages || 1}
            onPageChange={setCurrentPage}
            disabled={productsQuery.isLoading}
            className="pt-2"
          />
        ) : null}
      </div>
        </>
      )}
    </div>
  );
}
