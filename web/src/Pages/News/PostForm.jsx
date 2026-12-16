import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import imageCompression from "browser-image-compression";
import { Plus, X } from "lucide-react";
import { z } from "zod";
import {
	ActionButton,
	FieldError,
	FormErrorBanner,
	InlineSpinner,
} from "@/Components/Resilience";
import { IconButton } from "@/Components/UI/Primitives";
import { usePostMutation } from "@/hooks/usePosts.js";
import { getFileUrl } from "@/services/files.js";
import { validateSchema } from "@/utils/validation.js";

function buildPostFormSchema(t) {
	return z.object({
		title: z
			.string({ error: t("valFieldRequired", { field: t("title") }) })
			.trim()
			.min(1, t("valFieldRequired", { field: t("title") })),
		content: z
			.string({ error: t("valFieldRequired", { field: t("content") }) })
			.trim()
			.min(1, t("valFieldRequired", { field: t("content") })),
	});
}

export function PostForm({ action, data, hide, onSuccess }) {
	const { t } = useTranslation();
	const postFormSchema = useMemo(() => buildPostFormSchema(t), [t]);
	const [title, setTitle] = useState("");
	const [content, setContent] = useState("");
	const [existingPhotos, setExistingPhotos] = useState([]);
	const [newImages, setNewImages] = useState([]);
	const [imagesLoading, setImagesLoading] = useState(false);
	const [clientErrors, setClientErrors] = useState({});
	const [clientBanner, setClientBanner] = useState("");
	const newImagesRef = useRef([]);

	const handleSuccess = () => {
		onSuccess?.();
		hide?.();
	};

	const {
		dispatch,
		isPending,
		error: serverError,
		fieldErrors: serverFieldErrors,
	} = usePostMutation(action, data, handleSuccess);

	useEffect(() => {
		newImagesRef.current = newImages;
	}, [newImages]);

	useEffect(() => {
		return () => {
			for (const item of newImagesRef.current) {
				URL.revokeObjectURL(item.previewUrl);
			}
		};
	}, []);

	useEffect(() => {
		if (action === "edit" && data) {
			setTitle(data.title ?? "");
			setContent(data.content ?? "");
			setExistingPhotos(Array.isArray(data.photos) ? data.photos : []);
		} else {
			setTitle("");
			setContent("");
			setExistingPhotos([]);
		}
		setNewImages((prev) => {
			for (const item of prev) {
				URL.revokeObjectURL(item.previewUrl);
			}
			return [];
		});
		setClientErrors({});
		setClientBanner("");
	}, [action, data]);

	const clearFieldError = (field) => {
		setClientErrors((prev) => {
			if (!prev[field]) return prev;
			const next = { ...prev };
			delete next[field];
			return next;
		});
		if (clientBanner) setClientBanner("");
	};

	const compressImage = async (file) => {
		const compressed = await imageCompression(file, {
			maxSizeMB: 1,
			maxWidthOrHeight: 1920,
			useWebWorker: false,
		}).catch(() => file);
		if (compressed) {
			const previewUrl = URL.createObjectURL(compressed);
			setNewImages((prev) => [...prev, { file: compressed, previewUrl }]);
		}
	};

	const handleFileUpload = async (event) => {
		event.preventDefault();
		const files = Array.from(event.target.files ?? []);
		if (files.length === 0) return;
		setImagesLoading(true);
		for (const file of files) {
			await compressImage(file);
		}
		setImagesLoading(false);
		event.target.value = "";
	};

	const handleRemoveExisting = (event, photoId) => {
		event.preventDefault();
		setExistingPhotos((prev) => prev.filter((p) => p.id !== photoId));
	};

	const handleRemoveNew = (event, index) => {
		event.preventDefault();
		setNewImages((prev) => {
			const target = prev[index];
			if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
			return prev.filter((_, i) => i !== index);
		});
	};

	const handleSubmit = async (event) => {
		event.preventDefault();
		const validation = validateSchema(postFormSchema, { title, content });
		if (!validation.success) {
			setClientErrors(validation.fieldErrors);
			setClientBanner(validation.message);
			return;
		}

		setClientErrors({});
		setClientBanner("");

		const formData = new FormData();
		formData.append("title", title.trim());
		formData.append("content", content.trim());

		if (action === "edit") {
			if (existingPhotos.length > 0) {
				for (const photo of existingPhotos) {
					formData.append("keep_photo_ids[]", photo.id);
				}
			} else {
				formData.append("keep_photo_ids", "");
			}
		}

		for (const item of newImages) {
			formData.append("uploaded_images[]", item.file);
		}

		await dispatch(formData);
	};

	const hasClientErrors = Object.keys(clientErrors).length > 0;
	const fieldErrors = hasClientErrors ? clientErrors : serverFieldErrors ?? {};
	const bannerError = clientBanner || (!hasClientErrors ? serverError : "");

	const inputCls =
		"w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3.5 py-2.5 text-sm text-foreground placeholder:text-placeholder transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";
	const labelCls = "mb-1.5 block text-xs font-medium text-foreground";

	return (
		<div className="w-full">
			<form onSubmit={handleSubmit} noValidate className="space-y-4">
				<FormErrorBanner message={bannerError} />
				<div className="space-y-4">
					<div>
						<label className={labelCls} htmlFor="post-title">
							{t("title")}
						</label>
						<input
							id="post-title"
							type="text"
							data-label="post-title-input"
							aria-invalid={fieldErrors.title ? "true" : undefined}
							className={inputCls}
							placeholder={t("postTitlePlaceholder")}
							onChange={(event) => {
								setTitle(event.target.value);
								clearFieldError("title");
							}}
							value={title}
						/>
						<FieldError error={fieldErrors.title} />
					</div>
					<div>
						<label className={labelCls} htmlFor="post-content">
							{t("content")}
						</label>
						<textarea
							id="post-content"
							data-label="post-content-input"
							aria-invalid={fieldErrors.content ? "true" : undefined}
							className={`${inputCls} min-h-28 resize-y`}
							placeholder={t("postContentPlaceholder")}
							onChange={(event) => {
								setContent(event.target.value);
								clearFieldError("content");
							}}
							value={content}
						/>
						<FieldError error={fieldErrors.content} />
					</div>
				</div>
				<div>
					<label className={labelCls} htmlFor="post-photos">
						{t("photos")}
					</label>
					<div className="flex w-full flex-row gap-3 overflow-x-auto pb-1">
						<div className="shrink-0">
							<label
								htmlFor="post-photos"
								className="group block cursor-pointer text-foreground focus-within:outline-none"
							>
								<div className="flex h-[120px] w-[180px] items-center justify-center gap-2 rounded-[20px] border-2 border-dashed border-md-outline-variant bg-md-surface-low px-3 text-xs font-medium text-foreground transition-colors group-hover:border-primary group-hover:bg-md-surface-container group-focus-within:border-primary group-focus-within:outline-2 group-focus-within:outline-offset-2 group-focus-within:outline-primary">
									{imagesLoading ? (
										<>
											<InlineSpinner className="h-4 w-4 shrink-0 text-primary" label={t("processingImages")} />
											<span>{t("processingEllipsis")}</span>
										</>
									) : (
										<>
											<span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-md-primary-container text-md-on-primary-container leading-none">
												<Plus className="h-3.5 w-3.5" aria-hidden="true" />
											</span>
											<span>{t("addImages")}</span>
										</>
									)}
								</div>
								<input
									id="post-photos"
									type="file"
									multiple
									accept="image/*"
									data-label="post-photos-input"
									onChange={handleFileUpload}
									className="sr-only"
								/>
							</label>
						</div>
						{existingPhotos.map((photo) => (
							<div key={`existing-${photo.id}`} className="relative shrink-0">
								<img
									src={getFileUrl(photo.url)}
									className="h-[120px] w-[180px] rounded-[20px] border border-md-outline-variant object-cover"
									alt={t("existingPostPhotoAlt", { id: photo.id })}
								/>
								<IconButton
									tone="danger"
									size="sm"
									aria-label={t("removeImage")}
									className="absolute top-1.5 end-1.5 bg-md-surface-lowest/95"
									onClick={(event) => handleRemoveExisting(event, photo.id)}
								>
									<X className="h-3.5 w-3.5" aria-hidden="true" />
								</IconButton>
							</div>
						))}
						{newImages.map((item, index) => (
							<div key={`new-${index}`} className="relative shrink-0">
								<img
									src={item.previewUrl}
									className="h-[120px] w-[180px] rounded-[20px] border border-md-outline-variant object-cover"
									alt={t("selectedUploadAlt", { index: index + 1 })}
								/>
								<IconButton
									tone="danger"
									size="sm"
									aria-label={t("removeImage")}
									className="absolute top-1.5 end-1.5 bg-md-surface-lowest/95"
									onClick={(event) => handleRemoveNew(event, index)}
								>
									<X className="h-3.5 w-3.5" aria-hidden="true" />
								</IconButton>
							</div>
						))}
					</div>
					<FieldError error={fieldErrors.uploaded_images} />
				</div>
				<div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-md-outline-variant pt-4">
					{hide ? (
						<ActionButton
							type="button"
							variant="secondary"
							size="md"
							data-label="post-cancel-btn"
							disabled={isPending}
							onClick={hide}
						>
							{t("cancel")}
						</ActionButton>
					) : null}
					<ActionButton
						type="submit"
						variant="primary"
						size="md"
						data-label="post-submit-btn"
						loading={isPending}
						disabled={imagesLoading}
						loadingText={t("saving")}
					>
						{action === "edit" ? t("saveChanges") : t("publishPost")}
					</ActionButton>
				</div>
			</form>
		</div>
	);
}
