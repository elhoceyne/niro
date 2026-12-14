import { useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import moment from "moment/moment";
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

function PostDetailSkeleton() {
	return (
		<div
			className="animate-pulse space-y-6 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5 sm:p-6"
			role="status"
			aria-label="Loading post"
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
			title: "Are you sure?",
			text: "Do you really want to delete this post? This action cannot be undone!",
			confirmText: "Yes, delete it!",
		});
		if (!confirmed) return;

		deletingRef.current = true;
		setIsDeleting(true);
		try {
			await deletePost(post.id);
			notifySuccess("Post deleted successfully.");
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
	const authorName = post?.user?.firstname || "Administration";

	return (
		<div className="space-y-6">
			<Dialog
				open={Boolean(form && post)}
				onClose={() => setForm(false)}
				size="md"
				title="Edit campus post"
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
				title={post?.title || "Post photo"}
				subtitle={
					activePhotoIndex !== null && photos.length > 1
						? `Photo ${activePhotoIndex + 1} of ${photos.length}`
						: undefined
				}
				footer={
					photos.length > 1 && activePhotoIndex !== null ? (
						<div className="flex w-full items-center justify-between gap-2">
							<ActionButton
								type="button"
								variant="ghost"
								size="sm"
								className="!border-[#353945] !bg-[#262932] !text-slate-100 hover:!border-slate-500 hover:!bg-[#2d313d] hover:!text-white"
								disabled={activePhotoIndex <= 0}
								onClick={() => setActivePhotoIndex((idx) => Math.max(0, (idx ?? 0) - 1))}
							>
								<ChevronLeft className="h-4 w-4 shrink-0 rtl:rotate-180" aria-hidden="true" />
								<span>Previous</span>
							</ActionButton>
							<span className="font-mono-num text-xs text-slate-300">
								{activePhotoIndex + 1} / {photos.length}
							</span>
							<ActionButton
								type="button"
								variant="ghost"
								size="sm"
								className="!border-[#353945] !bg-[#262932] !text-slate-100 hover:!border-slate-500 hover:!bg-[#2d313d] hover:!text-white"
								disabled={activePhotoIndex >= photos.length - 1}
								onClick={() =>
									setActivePhotoIndex((idx) => Math.min(photos.length - 1, (idx ?? 0) + 1))
								}
							>
								<span>Next</span>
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
							alt={post?.title || `Post photo ${(activePhotoIndex ?? 0) + 1}`}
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
					onClick={() => navigate("/news")}
				>
					<ArrowLeft className="h-3.5 w-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
					<span>Back to news</span>
				</ActionButton>
			</div>

			<SafeBoundary title="Unable to display post details" onReset={reload}>
				{isLoading ? (
					<PostDetailSkeleton />
				) : error ? (
					<div className="space-y-3 rounded-[24px] border border-danger/30 bg-danger/5 p-5">
						<FormErrorBanner message={error} className="border-0 bg-transparent p-0" />
						<ActionButton type="button" variant="secondary" size="sm" onClick={reload}>
							Retry
						</ActionButton>
					</div>
				) : !post ? (
					<EmptyState
						title="Post not found"
						description="This post may have been removed or the link is no longer valid."
						actionLabel="Back to news"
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
										<span>{moment(post.updated_at).format("YYYY-MM-DD HH:mm")}</span>
									</div>
								) : null}
							</div>

							{isOwner ? (
								<div className="flex shrink-0 items-center gap-1.5">
									<IconButton
										tone="neutral"
										size="md"
										aria-label="Edit post"
										title="Edit post"
										onClick={() => setForm(true)}
									>
										<Pencil className="h-4 w-4" aria-hidden="true" />
									</IconButton>
									<IconButton
										tone="danger"
										size="md"
										aria-label="Delete post"
										title="Delete post"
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
										onClick={() => setActivePhotoIndex(index)}
										aria-label={`View photo ${index + 1} of ${photos.length}`}
										className="group overflow-hidden rounded-[20px] border border-md-outline-variant bg-md-surface-low text-start transition-colors hover:border-primary/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
									>
										<img
											className="h-44 w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
											src={getFileUrl(photo.url)}
											alt={post.title || `Post photo ${index + 1}`}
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
									<div className="text-xs text-muted">Author</div>
								</div>
							</div>
						</div>
					</article>
				)}
			</SafeBoundary>
		</div>
	);
}
