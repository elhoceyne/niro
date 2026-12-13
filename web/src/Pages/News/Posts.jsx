import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import moment from "moment/moment";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { FormModal } from "@/Components/Dropdowns/FormModal";
import { ActionButton, CardGridSkeleton, FormErrorBanner, SafeBoundary } from "@/Components/Resilience";
import { EmptyState, SectionHeader } from "@/Components/UI/Primitives";
import { usePosts, useDeletePost } from "@/hooks/usePosts.js";
import { getFileUrl } from "@/services/files.js";
import { PostForm } from "./PostForm";

export function Posts() {
  const { t } = useTranslation();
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
      {form ? (
        <FormModal hide={hide} title={method === "edit" ? "Edit Campus Post" : "Publish Campus Post"}>
          <PostForm action={method} data={post} hide={hide} />
        </FormModal>
      ) : null}

      <SectionHeader
        title={t("navNews")}
        subtitle={t("contactSub")}
        action={
          <ActionButton type="button" onClick={() => showForm("add", {})}>
            <Plus className="h-3.5 w-3.5" />
            <span>Create New Post</span>
          </ActionButton>
        }
      />

      <SafeBoundary title="Unable to display news posts" onReset={reload}>
        {isLoading ? (
          <CardGridSkeleton count={6} />
        ) : error ? (
          <div className="space-y-3 rounded-lg border border-danger/30 bg-danger/5 p-4">
            <FormErrorBanner message={error} className="border-0 bg-transparent p-0" />
            <ActionButton type="button" variant="secondary" onClick={reload}>
              Retry
            </ActionButton>
          </div>
        ) : optimisticPosts.length === 0 ? (
          <EmptyState
            title="No posts published yet"
            description="Create your first campus announcement or news update."
            actionLabel="Create New Post"
            onAction={() => showForm("add", {})}
          />
        ) : (
          <div className="space-y-4">
            {optimisticPosts.map((item) => {
              const imgUrl = item.user?.profile_picture?.url
                ? getFileUrl(item.user.profile_picture.url)
                : null;

              return (
                <article
                  key={item.id}
                  className="rounded-lg border border-border bg-surface p-5 space-y-4"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 space-y-1">
                      <button
                        type="button"
                        onClick={() => navigate("/posts/" + item.id)}
                        className="text-start font-display text-base font-semibold text-foreground hover:text-primary"
                      >
                        {item.title}
                      </button>
                      <div className="font-mono-num text-[11px] text-muted">
                        {item.user?.firstname || "Campus Staff"} ·{" "}
                        {moment(item.updated_at).format("YYYY-MM-DD HH:mm")}
                      </div>
                    </div>

                    {user_id == item.user_id ? (
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => showForm("edit", item)}
                          aria-label="Edit post"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border bg-surface text-muted transition-colors hover:bg-surface-elevated hover:text-foreground"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === item.id}
                          onClick={() => deletePost(item.id)}
                          aria-label="Delete post"
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-border bg-surface text-danger transition-colors hover:bg-danger/10 disabled:opacity-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ) : null}
                  </div>

                  {item.content ? (
                    <p className="text-xs leading-relaxed text-muted whitespace-pre-line">
                      {item.content}
                    </p>
                  ) : null}

                  {Array.isArray(item.photos) && item.photos.length > 0 ? (
                    <div className="flex gap-3 overflow-x-auto pb-1">
                      {item.photos.map((photo, index) => (
                        <img
                          key={photo.id ?? index}
                          className="h-32 w-52 shrink-0 rounded-md border border-border object-cover"
                          src={getFileUrl(photo.url)}
                          alt={item.title || `Post photo ${index + 1}`}
                        />
                      ))}
                    </div>
                  ) : null}

                  <div className="flex items-center gap-3 border-t border-border pt-3 text-xs text-muted">
                    {imgUrl ? (
                      <img
                        className="h-7 w-7 rounded-md border border-border object-cover"
                        src={imgUrl}
                        alt={item.user?.firstname || "Author"}
                      />
                    ) : null}
                    <span className="font-medium text-foreground">
                      {item.user?.firstname || "Administration"}
                    </span>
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
