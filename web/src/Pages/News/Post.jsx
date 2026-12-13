import { useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import moment from "moment/moment";
import { FormModal } from "@/Components/Dropdowns/FormModal";
import { ActionButton, DetailSkeleton, FormErrorBanner, SafeBoundary } from "@/Components/Resilience";
import { extractApiErrors } from "@/config/axios.js";
import { usePost } from "@/hooks/usePosts.js";
import { getFileUrl } from "@/services/files.js";
import { deletePost } from "@/services/posts.js";
import { confirmAction, notifyError, notifySuccess } from "@/utils/feedback.js";
import { PostForm } from "./PostForm";

export function Post() {
	const { id } = useParams();
	const navigate = useNavigate();
	const [form, setForm] = useState(false);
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

	const imgUrl = post?.user?.profile_picture?.url
		? getFileUrl(post.user.profile_picture.url)
		: null;

	return (
		<>
			{form && post && (
				<FormModal hide={() => setForm(false)} title="Post Form">
					<PostForm
						action="edit"
						data={post}
						hide={() => setForm(false)}
						onSuccess={reload}
					/>
				</FormModal>
			)}
			<SafeBoundary title="Unable to display post details" onReset={reload}>
				{isLoading ? (
					<DetailSkeleton />
				) : error ? (
					<div className="space-y-3 rounded-xl border border-danger/30 bg-danger/5 p-4">
						<FormErrorBanner message={error} className="border-0 bg-transparent p-0" />
						<ActionButton type="button" variant="secondary" onClick={reload}>
							Retry
						</ActionButton>
					</div>
				) : !post ? (
					<div className="rounded-xl border border-border bg-surface p-6 text-center text-sm text-muted">
						Post not found.
					</div>
				) : (
					<div className="flex flex-col gap-4 break-words w-full rounded-xl border border-border bg-surface p-5 text-foreground shadow-sm">
						<div className="flex flex-row justify-between gap-4">
							<h4 className="font-bold font-mono text-foreground">{post.title}</h4>
							<div className="flex gap-2">
								{user_id == post.user_id && (
									<>
										<button
											type="button"
											aria-label="Edit post"
											className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface-elevated text-foreground transition-colors hover:bg-accent"
											onClick={() => setForm(true)}
										>
											<i className="fa-solid fa-edit" />
										</button>
										<button
											type="button"
											aria-label="Delete post"
											disabled={isDeleting}
											className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface-elevated text-danger transition-colors hover:bg-danger/10 disabled:opacity-50"
											onClick={handleDelete}
										>
											<i className="fa-solid fa-trash" />
										</button>
									</>
								)}
							</div>
						</div>
						<div className="text-sm leading-relaxed text-foreground whitespace-pre-line">{post.content}</div>
						<div className="w-full flex flex-row overflow-auto gap-4">
							{(post.photos ?? []).map((photo, index) => (
								<div key={photo.id ?? index} className="relative min-w-fit">
									<img
										className="w-[200px] h-[120px] object-cover rounded-lg border border-border shadow-sm"
										src={getFileUrl(photo.url)}
										alt={post.title || `Post photo ${index + 1}`}
									/>
								</div>
							))}
						</div>
						<hr className="w-full border-border" />
						<div className="mt-2 flex flex-row gap-4 items-center">
							{imgUrl && (
								<img
									className="w-12 h-12 rounded-full border border-border object-cover"
									src={imgUrl}
									alt={post.user?.firstname || "Author"}
								/>
							)}
							<div>
								<div className="font-bold text-foreground">{post.user?.firstname}</div>
								<div className="text-xs text-muted">{moment(post.updated_at).format("Do-MM-YYYY LT")}</div>
							</div>
						</div>
					</div>
				)}
			</SafeBoundary>
		</>
	);
}
