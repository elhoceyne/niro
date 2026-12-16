import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ArrowRight, Pencil, Plus, Trash2, User } from "lucide-react";
import { ActionButton, FormErrorBanner, SafeBoundary } from "@/Components/Resilience";
import { Dialog } from "@/Components/UI/Dialog";
import { EmptyState, IconButton, SectionHeader } from "@/Components/UI/Primitives";
import { usePosts, useDeletePost } from "@/hooks/usePosts.js";
import { getFileUrl } from "@/services/files.js";
import { PostForm } from "./PostForm";

function formatDateTime(value, locale) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" });
}

function PostFeedSkeleton({ count = 3 }) {
  const { t } = useTranslation();
  return (
    <div className="space-y-4" role="status" aria-label={t("loadingPosts")}>
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="animate-pulse space-y-4 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0 flex-1 space-y-2">
              <div className="h-5 w-2/5 rounded-full bg-skeleton" />
              <div className="h-3.5 w-44 rounded-full bg-skeleton" />
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <div className="h-7 w-7 rounded-full bg-skeleton" />
              <div className="h-7 w-7 rounded-full bg-skeleton" />
            </div>
          </div>
          <div className="space-y-2">
            <div className="h-3.5 w-full rounded-full bg-skeleton" />
            <div className="h-3.5 w-4/5 rounded-full bg-skeleton" />
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-md-outline-variant pt-3">
            <div className="flex items-center gap-2.5">
              <div className="h-7 w-7 rounded-full bg-skeleton" />
              <div className="h-3.5 w-28 rounded-full bg-skeleton" />
            </div>
            <div className="h-7 w-24 rounded-full bg-skeleton" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function Posts() {
  const { t, i18n } = useTranslation();
  const dateLocale =
    i18n.language === "ar" ? "ar-DZ" : i18n.language === "fr" ? "fr-FR" : "en-US";
  const navigate = useNavigate();
  const [form, setForm] = useState(false);
  const [post, setPost] = useState({});
  const [method, setMethod] = useState("add");
  const user_id = window.localStorage.getItem("user_id");

  const { isLoading, error, reload } = usePosts();
  const { optimisticPosts, deletePost, deletingId } = useDeletePost();

  const showForm = (action, data = {}) => {
    setMethod(action);
    setPost(data);
    setForm(true);
  };
  const hide = () => setForm(false);

  return (
    <div className="space-y-6">
      <Dialog
        open={form}
        onClose={hide}
        size="md"
        title={method === "edit" ? t("editCampusPost") : t("publishCampusPost")}
        closeLabel={t("close")}
      >
        <PostForm action={method} data={post} hide={hide} />
      </Dialog>

      <SectionHeader
        title={t("navNews")}
        subtitle={t("contactSub")}
        action={
          <ActionButton
            type="button"
            variant="primary"
            size="md"
            data-label="create-post-btn"
            onClick={() => showForm("add", {})}
          >
            <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{t("createNewPost")}</span>
          </ActionButton>
        }
      />

      <SafeBoundary title={t("unableToDisplayNewsPosts")} onReset={reload}>
        {isLoading ? (
          <PostFeedSkeleton count={3} />
        ) : error ? (
          <div className="space-y-3 rounded-[24px] border border-danger/30 bg-danger/5 p-5">
            <FormErrorBanner message={error} className="border-0 bg-transparent p-0" />
            <ActionButton type="button" variant="secondary" size="sm" onClick={reload}>
              {t("commonRetry")}
            </ActionButton>
          </div>
        ) : optimisticPosts.length === 0 ? (
          <EmptyState
            title={t("noPostsPublishedYet")}
            description={t("noPostsPublishedYetSub")}
            actionLabel={t("createNewPost")}
            onAction={() => showForm("add", {})}
          />
        ) : (
          <div className="space-y-4">
            {optimisticPosts.map((item) => {
              const imgUrl = item.user?.profile_picture?.url
                ? getFileUrl(item.user.profile_picture.url)
                : null;
              const isOwner = Boolean(user_id) && String(user_id) === String(item.user_id);

              return (
                <article
                  key={item.id}
                  className="space-y-4 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5 transition-colors hover:border-primary/40 hover:bg-md-surface-low/40"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 space-y-1">
                      <Link
                        to={`/posts/${item.id}`}
                        className="inline-block rounded-sm text-start font-display text-base font-semibold text-foreground transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                      >
                        {item.title}
                      </Link>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                        <span>{item.user?.firstname || t("campusStaff")}</span>
                        <span className="font-mono-num">
                          {formatDateTime(item.updated_at, dateLocale)}
                        </span>
                      </div>
                    </div>

                    {isOwner ? (
                      <div className="flex shrink-0 items-center gap-1.5">
                        <IconButton
                          tone="neutral"
                          size="sm"
                          data-label={`edit-post-${item.id}`}
                          onClick={() => showForm("edit", item)}
                          aria-label={t("editPost")}
                        >
                          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                        </IconButton>
                        <IconButton
                          tone="danger"
                          size="sm"
                          data-label={`delete-post-${item.id}`}
                          loading={deletingId === item.id}
                          disabled={deletingId === item.id}
                          onClick={() => deletePost(item.id)}
                          aria-label={t("deletePost")}
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </IconButton>
                      </div>
                    ) : null}
                  </div>

                  {item.content ? (
                    <p className="text-sm leading-relaxed text-muted whitespace-pre-line">
                      {item.content}
                    </p>
                  ) : null}

                  {Array.isArray(item.photos) && item.photos.length > 0 ? (
                    <div className="flex gap-3 overflow-x-auto pb-1">
                      {item.photos.map((photo, index) => (
                        <img
                          key={photo.id ?? index}
                          className="h-32 w-52 shrink-0 rounded-[20px] border border-md-outline-variant object-cover"
                          src={getFileUrl(photo.url)}
                          alt={item.title || t("postPhotoNumber", { index: index + 1 })}
                        />
                      ))}
                    </div>
                  ) : null}

                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-md-outline-variant pt-3 text-xs text-muted">
                    <div className="flex items-center gap-2.5">
                      {imgUrl ? (
                        <img
                          className="h-7 w-7 rounded-full border border-md-outline-variant object-cover"
                          src={imgUrl}
                          alt={item.user?.firstname || t("author")}
                        />
                      ) : (
                        <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-md-outline-variant bg-md-surface-container text-muted leading-none">
                          <User className="h-3.5 w-3.5" aria-hidden="true" />
                        </span>
                      )}
                      <span className="font-medium text-foreground">
                        {item.user?.firstname || t("administration")}
                      </span>
                    </div>

                    <ActionButton
                      type="button"
                      variant="secondary"
                      size="xs"
                      data-label={`read-more-post-${item.id}`}
                      onClick={() => navigate(`/posts/${item.id}`)}
                    >
                      <span>{t("readMore")}</span>
                      <ArrowRight className="h-3.5 w-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
                    </ActionButton>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </SafeBoundary>
    </div>
  );
}
