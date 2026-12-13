import { useEffect, useRef, useState } from "react";
import imageCompression from "browser-image-compression";
import { z } from "zod";
import { Loading } from "@/Components/Loaders/Loading";
import {
	ActionButton,
	FieldError,
	FormErrorBanner,
} from "@/Components/Resilience";
import { usePostMutation } from "@/hooks/usePosts.js";
import { getFileUrl } from "@/services/files.js";
import { requiredString, validateSchema } from "@/utils/validation.js";

const postFormSchema = z.object({
	title: requiredString("Title"),
	content: requiredString("Content"),
});

export function PostForm({ action, data, hide, onSuccess }) {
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
		}).catch(() => null);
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

	return (
		<div className="flex-auto p-4">
			<form onSubmit={handleSubmit} noValidate>
				<FormErrorBanner message={bannerError} className="mb-4" />
				<div className="flex flex-wrap">
					<div className="w-full">
						<div className="w-full my-2">
							<label className="block uppercase text-foreground font-bold" htmlFor="post-title">
								Title
							</label>
							<input
								id="post-title"
								type="text"
								className="p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full my-2 ease-linear transition-all duration-150"
								placeholder="Title"
								onChange={(event) => {
									setTitle(event.target.value);
									clearFieldError("title");
								}}
								value={title}
							/>
							<FieldError error={fieldErrors.title} />
						</div>
					</div>
					<div className="w-full">
						<div className="w-full my-2">
							<label className="block uppercase text-foreground font-bold" htmlFor="post-content">
								Content
							</label>
							<textarea
								id="post-content"
								className="my-2 p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150 h-20"
								placeholder="Content"
								onChange={(event) => {
									setContent(event.target.value);
									clearFieldError("content");
								}}
								value={content}
							/>
							<FieldError error={fieldErrors.content} />
						</div>
					</div>
				</div>
				<div>
					<label className="block uppercase text-foreground font-bold">Upload Photos</label>
					<div className="flex flex-row w-full my-2 overflow-auto gap-4">
						<div>
							<label className="text-foreground">
								<div className="w-[200px] h-[120px] rounded-lg border-dashed border-2 border-accent text-foreground flex justify-center items-center hover:cursor-pointer hover:border-primary transition-all duration-200 ease-in-out hover:text-foreground hover:border-solid">
									{imagesLoading ? (
										<>
											<Loading width="20px" height="20px" color="black" weight="2px" /> Uploading Image
										</>
									) : (
										<>
											<i className="fa-solid fa-add" /> Add Image
										</>
									)}
								</div>
								<input type="file" multiple accept="image/*" onChange={handleFileUpload} className="hidden" />
							</label>
						</div>
						{existingPhotos.map((photo) => (
							<div key={`existing-${photo.id}`} className="relative min-w-fit">
								<img
									src={getFileUrl(photo.url)}
									className="w-[200px] h-[120px] object-cover rounded-lg"
									alt={`existing-post-${photo.id}`}
								/>
								<button
									type="button"
									className="absolute top-0 right-0 rounded-full bg-black/50 text-foreground w-8 h-8 text-danger transition-all duration-200"
									onClick={(event) => handleRemoveExisting(event, photo.id)}
								>
									<i className="fa-solid fa-close" />
								</button>
							</div>
						))}
						{newImages.map((item, index) => (
							<div key={`new-${index}`} className="relative min-w-fit">
								<img
									src={item.previewUrl}
									className="w-[200px] h-[120px] object-cover rounded-lg"
									alt={`uploaded-image-${index}`}
								/>
								<button
									type="button"
									className="absolute top-0 right-0 rounded-full bg-black/50 text-foreground w-8 h-8 text-danger transition-all duration-200"
									onClick={(event) => handleRemoveNew(event, index)}
								>
									<i className="fa-solid fa-close" />
								</button>
							</div>
						))}
					</div>
					<FieldError error={fieldErrors.uploaded_images} />
				</div>
				<div className="flex justify-center my-4 w-full">
					<ActionButton
						type="submit"
						loading={isPending}
						disabled={imagesLoading}
						loadingText="Saving..."
						className="w-full py-2.5 font-bold uppercase shadow hover:shadow-md"
					>
						Save
					</ActionButton>
				</div>
			</form>
		</div>
	);
}
