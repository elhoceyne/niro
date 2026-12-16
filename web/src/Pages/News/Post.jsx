import { useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
	ArrowLeft,
	Calendar,
	ChevronLeft,
	ChevronRight,
	Pencil,
	Trash2,
	User,
} from "lucide-react";
import { ActionButton, FormErrorBanner, SafeBoundary } from "@/Components/Resilience";
import { Dialog } from "@/Components/UI/Dialog";
import { EmptyState, IconButton } from "@/Components/UI/Primitives";
import { extractApiErrors } from "@/config/axios.js";
import { usePost } from "@/hooks/usePosts.js";
import { getFileUrl } from "@/services/files.js";
import { deletePost } from "@/services/posts.js";
import { confirmAction, notifyError, notifySuccess } from "@/utils/feedback.js";
import { PostForm } from "./PostForm";

function formatDateTime(value, locale) {
	if (!value) return "—";
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return "—";
	return date.toLocaleString(locale, { dateStyle: "medium", timeStyle: "short" });
}

function PostDetailSkeleton() {
	const { t } = useTranslation();
	return (
		<div
			className="animate-pulse space-y-6 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5 sm:p-6"
			role="status"
			aria-label={t("loadingPost")}
		>
			<div className="flex items-start justify-between gap-4">
				<div className="min-w-0 flex-1 space-y-2.5">
					<div className="h-7 w-2/3 rounded-full bg-skeleton" />
					<div className="h-3.5 w-44 rounded-full bg-skeleton" />
				</div>
				<div className="flex shrink-0 items-center gap-1.5">
					<div className="h-8 w-8 rounded-full bg-skeleton" />
					<div className="h-8 w-8 rounded-full bg-skeleton" />
				</div>
			</div>
			<div className="space-y-2.5">
				<div className="h-4 w-full rounded-full bg-skeleton" />
				<div className="h-4 w-11/12 rounded-full bg-skeleton" />
				<div className="h-4 w-4/5 rounded-full bg-skeleton" />
			</div>
			<div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
				<div className="h-44 rounded-[20px] bg-skeleton" />
				<div className="h-44 rounded-[20px] bg-skeleton" />
			</div>
			<div className="flex items-center gap-3 border-t border-md-outline-variant pt-4">
				<div className="h-10 w-10 rounded-full bg-skeleton" />
				<div className="space-y-2">
					<div className="h-4 w-32 rounded-full bg-skeleton" />
					<div className="h-3 w-24 rounded-full bg-skeleton" />
				</div>
			</div>
		</div>
	);
}

export function Post() {
	const { t, i18n } = useTranslation();
	const dateLocale =
		i18n.language === "ar" ? "ar-DZ" : i18n.language === "fr" ? "fr-FR" : "en-US";
	const { id } = useParams();
	const navigate = useNavigate();
	const [form, setForm] = useState(false);
	const [activePhotoIndex, setActivePhotoIndex] = useState(null);
	const [isDeleting, setIsDeleting] = useState(false);
	const deletingRef = useRef(false);
	const user_id = window.localStorage.getItem("user_id");

	const { post, isLoading, error, reload } = usePost(id);

	const handleDelete = async () => {
		if (!post?.id || deletingRef.current) return;

		const confirmed = await confirmAction({
			title: t("areYouSure"),
			text: t("deletePostConfirmText"),
			confirmText: t("yesDeleteIt"),
			cancelText: t("cancel"),
		});
		if (!confirmed) return;

		deletingRef.current = true;
		setIsDeleting(true);
		try {
			await deletePost(post.id);
			notifySuccess(t("postDeletedSuccess"));
			navigate("/news");
		} catch (err) {
			notifyError(extractApiErrors(err).message);
		} finally {
			deletingRef.current = false;
			setIsDeleting(false);
		}
	};

	const photos = Array.isArray(post?.photos) ? post.photos : [];
	const activePhoto =
		activePhotoIndex !== null ? photos[activePhotoIndex] ?? null : null;
	const imgUrl = post?.user?.profile_picture?.url
		? getFileUrl(post.user.profile_picture.url)
		: null;
	const isOwner = Boolean(user_id) && Boolean(post) && String(user_id) === String(post.user_id);
	const authorName = post?.user?.firstname || t("administration");

	return (
		<div className="space-y-6">
			<Dialog
				open={Boolean(form && post)}
				onClose={() => setForm(false)}
				size="md"
				title={t("editCampusPost")}
				closeLabel={t("close")}
			>
				{post ? (
					<PostForm
						action="edit"
						data={post}
						hide={() => setForm(false)}
						onSuccess={reload}
					/>
				) : null}
			</Dialog>

			<Dialog
				open={Boolean(activePhoto)}
				onClose={() => setActivePhotoIndex(null)}
				size="xl"
				tone="dark"
				title={post?.title || t("postPhoto")}
				closeLabel={t("close")}
				subtitle={
					activePhotoIndex !== null && photos.length > 1
						? t("photoCounter", {
								current: activePhotoIndex + 1,
								total: photos.length,
							})
						: undefined
				}
				footer={
					photos.length > 1 && activePhotoIndex !== null ? (
						<div className="flex w-full items-center justify-between gap-2">
							<ActionButton
								type="button"
								variant="ghost"
								size="sm"
								data-label="lightbox-previous-btn"
								className="!border-[#353945] !bg-[#262932] !text-slate-100 hover:!border-slate-500 hover:!bg-[#2d313d] hover:!text-white"
								disabled={activePhotoIndex <= 0}
								onClick={() => setActivePhotoIndex((idx) => Math.max(0, (idx ?? 0) - 1))}
							>
								<ChevronLeft className="h-4 w-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
								<span>{t("previous")}</span>
							</ActionButton>
							<span className="font-mono-num text-xs text-slate-300">
								{activePhotoIndex + 1} / {photos.length}
							</span>
							<ActionButton
								type="button"
								variant="ghost"
								size="sm"
								data-label="lightbox-next-btn"
								className="!border-[#353945] !bg-[#262932] !text-slate-100 hover:!border-slate-500 hover:!bg-[#2d313d] hover:!text-white"
								disabled={activePhotoIndex >= photos.length - 1}
								onClick={() =>
									setActivePhotoIndex((idx) => Math.min(photos.length - 1, (idx ?? 0) + 1))
								}
							>
								<span>{t("next")}</span>
								<ChevronRight className="h-4 w-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
							</ActionButton>
						</div>
					) : null
				}
			>
				{activePhoto ? (
					<div className="flex w-full items-center justify-center">
						<img
							src={getFileUrl(activePhoto.url)}
							alt={
								post?.title ||
								t("postPhotoNumber", { index: (activePhotoIndex ?? 0) + 1 })
							}
							className="max-h-[70vh] w-auto max-w-full rounded-[24px] object-contain"
						/>
					</div>
				) : null}
			</Dialog>

			<div className="flex flex-wrap items-center justify-between gap-3">
				<ActionButton
					type="button"
					variant="secondary"
					size="sm"
					data-label="back-to-news-btn"
					onClick={() => navigate("/news")}
				>
					<ArrowLeft className="h-3.5 w-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
					<span>{t("backToNews")}</span>
				</ActionButton>
			</div>

			<SafeBoundary title={t("unableToDisplayPostDetails")} onReset={reload}>
				{isLoading ? (
					<PostDetailSkeleton />
				) : error ? (
					<div className="space-y-3 rounded-[24px] border border-danger/30 bg-danger/5 p-5">
						<FormErrorBanner message={error} className="border-0 bg-transparent p-0" />
						<ActionButton type="button" variant="secondary" size="sm" onClick={reload}>
							{t("commonRetry")}
						</ActionButton>
					</div>
				) : !post ? (
					<EmptyState
						title={t("postNotFound")}
						description={t("postNotFoundSub")}
						actionLabel={t("backToNews")}
						onAction={() => navigate("/news")}
					/>
				) : (
					<article className="w-full space-y-6 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5 text-foreground sm:p-6">
						<div className="flex items-start justify-between gap-4">
							<div className="min-w-0 flex-1 space-y-1.5">
								<h1 className="font-display text-xl font-semibold tracking-tight text-foreground break-words sm:text-2xl">
									{post.title}
								</h1>
								{post.updated_at ? (
									<div className="flex items-center gap-1.5 font-mono-num text-xs text-muted">
										<Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
										<span>{formatDateTime(post.updated_at, dateLocale)}</span>
									</div>
								) : null}
							</div>

							{isOwner ? (
								<div className="flex shrink-0 items-center gap-1.5">
									<IconButton
										tone="neutral"
										size="md"
										data-label="post-edit-btn"
										aria-label={t("editPost")}
										onClick={() => setForm(true)}
									>
										<Pencil className="h-4 w-4" aria-hidden="true" />
									</IconButton>
									<IconButton
										tone="danger"
										size="md"
										data-label="post-delete-btn"
										aria-label={t("deletePost")}
										loading={isDeleting}
										disabled={isDeleting}
										onClick={handleDelete}
									>
										<Trash2 className="h-4 w-4" aria-hidden="true" />
									</IconButton>
								</div>
							) : null}
						</div>

						{post.content ? (
							<div className="max-w-prose text-sm leading-relaxed text-foreground whitespace-pre-line break-words">
								{post.content}
							</div>
						) : null}

						{photos.length > 0 ? (
							<div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
								{photos.map((photo, index) => (
									<button
										key={photo.id ?? index}
										type="button"
										data-label={`post-photo-${index}`}
										onClick={() => setActivePhotoIndex(index)}
										aria-label={t("viewPhotoCounter", {
											current: index + 1,
											total: photos.length,
										})}
										className="group overflow-hidden rounded-[20px] border border-md-outline-variant bg-md-surface-low text-start transition-colors hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
									>
										<img
											className="h-44 w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
											src={getFileUrl(photo.url)}
											alt={
												post.title || t("postPhotoNumber", { index: index + 1 })
											}
										/>
									</button>
								))}
							</div>
						) : null}

						<div className="flex flex-wrap items-center justify-between gap-3 border-t border-md-outline-variant pt-4">
							<div className="flex items-center gap-3">
								{imgUrl ? (
									<img
										className="h-10 w-10 shrink-0 rounded-full border border-md-outline-variant object-cover"
										src={imgUrl}
										alt={authorName}
									/>
								) : (
									<span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-md-outline-variant bg-md-surface-container text-muted leading-none">
										<User className="h-4 w-4" aria-hidden="true" />
									</span>
								)}
								<div className="min-w-0">
									<div className="truncate text-sm font-semibold text-foreground">
										{authorName}
									</div>
									<div className="text-xs text-muted">{t("author")}</div>
								</div>
							</div>
						</div>
					</article>
				)}
			</SafeBoundary>
		</div>
	);
}
