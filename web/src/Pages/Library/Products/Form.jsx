import { useEffect, useRef, useState } from "react";
import imageCompression from "browser-image-compression";
import moment from "moment";
import { z } from "zod";
import { Loading } from "@/Components/Loaders/Loading";
import {
	ActionButton,
	FieldError,
	FormErrorBanner,
} from "@/Components/Resilience";
import { useProductMutation } from "@/hooks/useProducts.js";
import { getFileUrl } from "@/services/files.js";
import {
	nonNegativeNumberSchema,
	positiveNumberSchema,
	requiredString,
	validateSchema,
} from "@/utils/validation.js";

const productSchema = z.object({
	name: requiredString("Name"),
	price: positiveNumberSchema("Price"),
	qte: nonNegativeNumberSchema("Quantity"),
	purchase_price: z
		.union([z.literal(""), nonNegativeNumberSchema("Purchase price")])
		.optional(),
});

export function Form({ action, data, hide, onSuccess }) {
	const [loadingImages, setLoadingImages] = useState(false);
	const [name, setName] = useState("");
	const [description, setDescription] = useState("");
	const [purchase_price, setPurchasePrice] = useState("");
	const [price, setPrice] = useState("");
	const [qte, setQte] = useState("");
	const [purchase_date, setPurchaseDate] = useState("");
	const [level, setLevel] = useState("");
	const [tags, setTags] = useState("");
	const [existingPhotos, setExistingPhotos] = useState([]);
	const [newImages, setNewImages] = useState([]);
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
	} = useProductMutation(action, data, handleSuccess);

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
			setName(data.name ?? "");
			setPrice(data.price ?? "");
			setPurchasePrice(data.purchase_price ?? "");
			setQte(data.qte ?? "");
			setDescription(data.description ?? "");
			setPurchaseDate(data.purchase_date ?? "");
			setLevel(data.level ?? "");
			setTags(data.tags ?? "");
			setExistingPhotos(Array.isArray(data.pictures) ? data.pictures : []);
		} else {
			setName("");
			setPrice("");
			setPurchasePrice("");
			setQte("");
			setDescription("");
			setPurchaseDate(moment().format("YYYY-MM-DD"));
			setLevel("");
			setTags("");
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

	const handleFileUpload = async (e) => {
		e.preventDefault();
		const files = Array.from(e.target.files ?? []);
		if (files.length === 0) return;
		setLoadingImages(true);
		for (const file of files) {
			await compressImage(file);
		}
		setLoadingImages(false);
		e.target.value = "";
	};

	const handleRemoveExisting = (e, photoId) => {
		e.preventDefault();
		setExistingPhotos((prev) => prev.filter((p) => p.id !== photoId));
	};

	const handleRemoveNew = (e, index) => {
		e.preventDefault();
		setNewImages((prev) => {
			const target = prev[index];
			if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
			return prev.filter((_, i) => i !== index);
		});
	};

	const handleSave = async (e) => {
		e?.preventDefault();
		const validation = validateSchema(productSchema, {
			name,
			price,
			qte,
			purchase_price: purchase_price === "" ? "" : purchase_price,
		});
		if (!validation.success) {
			setClientErrors(validation.fieldErrors);
			setClientBanner(validation.message);
			return;
		}

		setClientErrors({});
		setClientBanner("");

		const formData = new FormData();
		formData.append("name", name.trim());
		formData.append("price", String(price));
		formData.append("qte", String(qte));
		formData.append("description", description ?? "");
		if (purchase_date) formData.append("purchase_date", purchase_date);
		if (purchase_price !== "" && purchase_price !== null && purchase_price !== undefined) {
			formData.append("purchase_price", String(purchase_price));
		}
		formData.append("tags", tags ?? "");
		formData.append("level", level ?? "");

		if (action === "edit") {
			for (const photo of existingPhotos) {
				formData.append("keep_photo_ids[]", photo.id);
			}
		}
		for (const item of newImages) {
			formData.append("pictures[]", item.file);
		}

		await dispatch(formData);
	};

	const hasClientErrors = Object.keys(clientErrors).length > 0;
	const fieldErrors = hasClientErrors ? clientErrors : serverFieldErrors ?? {};
	const bannerError = clientBanner || (!hasClientErrors ? serverError : "");

	return (
		<div className="flex-auto w-full p-4">
			<form onSubmit={handleSave} noValidate>
				<FormErrorBanner message={bannerError} className="mb-4" />
				<div className="w-full grid grid-cols-2 gap-4">
					<div className="w-full col-span-2">
						<label className="block uppercase text-foreground font-bold">Name</label>
						<input
							type="text"
							className="p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
							placeholder="Name"
							onChange={(e) => {
								setName(e.target.value);
								clearFieldError("name");
							}}
							value={name}
						/>
						<FieldError error={fieldErrors.name} />
					</div>
					<div className="w-full">
						<label className="block uppercase text-foreground font-bold">Purchase price</label>
						<input
							type="number"
							min={0}
							onWheel={(e) => e.target.blur()}
							className="p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
							placeholder="Purchase price"
							onChange={(e) => {
								setPurchasePrice(e.target.value);
								clearFieldError("purchase_price");
							}}
							value={purchase_price}
						/>
						<FieldError error={fieldErrors.purchase_price} />
					</div>
					<div className="w-full">
						<label className="block uppercase text-foreground font-bold">Purchase Date</label>
						<input
							type="date"
							className="p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
							onChange={(e) => setPurchaseDate(e.target.value)}
							value={purchase_date}
						/>
						<FieldError error={fieldErrors.purchase_date} />
					</div>
					<div className="w-full">
						<label className="block uppercase text-foreground font-bold">Price</label>
						<input
							type="number"
							min={0}
							onWheel={(e) => e.target.blur()}
							className="p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
							placeholder="Price"
							onChange={(e) => {
								setPrice(e.target.value);
								clearFieldError("price");
							}}
							value={price}
						/>
						<FieldError error={fieldErrors.price} />
					</div>
					<div className="w-full">
						<label className="block uppercase text-foreground font-bold">Quantity</label>
						<input
							type="number"
							min={0}
							onWheel={(e) => e.target.blur()}
							className="p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
							placeholder="Quantity"
							onChange={(e) => {
								setQte(e.target.value);
								clearFieldError("qte");
							}}
							value={qte}
						/>
						<FieldError error={fieldErrors.qte} />
					</div>
					<div className="w-full">
						<label className="block uppercase text-foreground font-bold">Level</label>
						<input
							type="text"
							className="p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
							placeholder="Level"
							onChange={(e) => setLevel(e.target.value)}
							value={level}
						/>
					</div>
					<div className="w-full">
						<label className="block uppercase text-foreground font-bold">Categories</label>
						<input
							type="text"
							className="p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
							placeholder="Categories separated by -"
							onChange={(e) => setTags(e.target.value)}
							value={tags}
						/>
					</div>
					<div className="w-full col-span-2">
						<label className="block uppercase text-foreground font-bold">Description</label>
						<textarea
							className="p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150 h-20"
							placeholder="Description"
							onChange={(e) => setDescription(e.target.value)}
							value={description}
						/>
					</div>
				</div>
				<div className="my-2">
					<label className="block uppercase text-foreground font-bold">Upload Photos</label>
					<div className="flex flex-row gap-4 w-full overflow-auto">
						<div>
							<label className="text-foreground">
								<div className="w-[200px] h-[120px] rounded-lg border-dashed border-2 border-accent text-foreground flex justify-center items-center hover:cursor-pointer hover:border-primary transition-all duration-200 ease-in-out hover:text-foreground hover:border-solid">
									{loadingImages ? (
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
									alt={`existing-product-${photo.id}`}
								/>
								<button
									type="button"
									className="absolute top-0 right-0 rounded-full bg-black/50 text-foreground w-8 h-8 text-danger transition-all duration-200"
									onClick={(e) => handleRemoveExisting(e, photo.id)}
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
									onClick={(e) => handleRemoveNew(e, index)}
								>
									<i className="fa-solid fa-close" />
								</button>
							</div>
						))}
					</div>
					<FieldError error={fieldErrors.pictures} />
				</div>
				<div className="flex justify-center w-full my-4">
					<ActionButton
						type="submit"
						loading={isPending}
						disabled={loadingImages}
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
