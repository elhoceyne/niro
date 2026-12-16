import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import imageCompression from "browser-image-compression";
import moment from "moment";
import { Building2, GraduationCap, Plus, User, X } from "lucide-react";
import { z } from "zod";
import { SelectOption } from "@/Components/Dropdowns/SelectOption";
import {
	ActionButton,
	FieldError,
	FormErrorBanner,
	InlineSpinner,
} from "@/Components/Resilience";
import { IconButton } from "@/Components/UI/Primitives";
import { useProductMutation } from "@/hooks/useProducts.js";
import { useTeachers } from "@/hooks/useTeachers.js";
import { getFileUrl } from "@/services/files.js";
import { formatCurrency } from "@/utils/i18nDynamic.js";
import { validateSchema } from "@/utils/validation.js";

function buildProductSchema(t) {
	return z.object({
		name: z
			.string({ error: t("valFieldRequired", { field: t("colName") }) })
			.trim()
			.min(1, t("valFieldRequired", { field: t("colName") })),
		price: z.coerce
			.number({ error: t("valMustBeNumber", { field: t("price") }) })
			.refine(
				(n) => Number.isFinite(n) && n > 0,
				t("valMustBeGreaterThanZero", { field: t("price") })
			),
		qte: z.coerce
			.number({ error: t("valMustBeNumber", { field: t("quantity") }) })
			.refine(
				(n) => Number.isFinite(n) && n >= 0,
				t("valCannotBeNegative", { field: t("quantity") })
			),
		purchase_price: z
			.union([
				z.literal(""),
				z.coerce
					.number({ error: t("valMustBeNumber", { field: t("purchasePrice") }) })
					.refine(
						(n) => Number.isFinite(n) && n >= 0,
						t("valCannotBeNegative", { field: t("purchasePrice") })
					),
			])
			.optional(),
	});
}

export function Form({ action, data, hide, onSuccess }) {
	const { t } = useTranslation();
	const productSchema = useMemo(() => buildProductSchema(t), [t]);
	const [loadingImages, setLoadingImages] = useState(false);
	const [name, setName] = useState("");
	const [description, setDescription] = useState("");
	const [purchase_price, setPurchasePrice] = useState("");
	const [price, setPrice] = useState("");
	const [qte, setQte] = useState("");
	const [purchase_date, setPurchaseDate] = useState("");
	const [level, setLevel] = useState("");
	const [tags, setTags] = useState("");
	const [ownershipType, setOwnershipType] = useState("school");
	const [authorTeacherId, setAuthorTeacherId] = useState("");
	const [authorName, setAuthorName] = useState("");
	const [authorCutType, setAuthorCutType] = useState("percentage");
	const [authorCutValue, setAuthorCutValue] = useState("");
	const [existingPhotos, setExistingPhotos] = useState([]);
	const [newImages, setNewImages] = useState([]);
	const [clientErrors, setClientErrors] = useState({});
	const [clientBanner, setClientBanner] = useState("");
	const newImagesRef = useRef([]);
	const formId = useId();
	const { teachers } = useTeachers({ perPage: 100 });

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
			setOwnershipType(data.ownership_type || "school");
			setAuthorTeacherId(data.author_teacher_id ?? "");
			setAuthorName(data.author_name ?? "");
			setAuthorCutType(data.author_cut_type || "percentage");
			setAuthorCutValue(
				data.author_cut_value !== null && data.author_cut_value !== undefined
					? String(data.author_cut_value)
					: ""
			);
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
			setOwnershipType("school");
			setAuthorTeacherId("");
			setAuthorName("");
			setAuthorCutType("percentage");
			setAuthorCutValue("");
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
		const extraErrors = {};
		if (ownershipType === "teacher" && !authorTeacherId) {
			extraErrors.author_teacher_id = t("valFieldRequired", {
				field: t("authorTeacherLabel", { defaultValue: "Teacher author" }),
			});
		}
		if (ownershipType === "author" && !authorName.trim()) {
			extraErrors.author_name = t("valFieldRequired", {
				field: t("externalAuthorName", { defaultValue: "Author name" }),
			});
		}
		if (ownershipType !== "school") {
			const cutNum = Number(authorCutValue);
			if (authorCutValue === "" || !Number.isFinite(cutNum)) {
				extraErrors.author_cut_value = t("valMustBeNumber", {
					field: t("authorCutValueLabel", { defaultValue: "Author cut" }),
				});
			} else if (cutNum < 0) {
				extraErrors.author_cut_value = t("valCannotBeNegative", {
					field: t("authorCutValueLabel", { defaultValue: "Author cut" }),
				});
			} else if (authorCutType === "percentage" && cutNum > 100) {
				extraErrors.author_cut_value = t("valPercentageMax100");
			}
		}

		if (!validation.success || Object.keys(extraErrors).length > 0) {
			setClientErrors({
				...(validation.success ? {} : validation.fieldErrors),
				...extraErrors,
			});
			setClientBanner(
				validation.success
					? Object.values(extraErrors)[0] || t("checkHighlightedFields", { defaultValue: "Please check the highlighted fields." })
					: validation.message
			);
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
		formData.append("ownership_type", ownershipType);
		if (ownershipType === "teacher") {
			formData.append("author_teacher_id", authorTeacherId);
			formData.append("author_cut_type", authorCutType);
			formData.append("author_cut_value", String(authorCutValue));
		} else if (ownershipType === "author") {
			formData.append("author_name", authorName.trim());
			formData.append("author_cut_type", authorCutType);
			formData.append("author_cut_value", String(authorCutValue));
		}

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

	const baseInputCls =
		"w-full rounded-xl border bg-md-surface-lowest px-3.5 py-2.5 text-sm text-foreground placeholder:text-placeholder transition-colors focus:outline-none focus:ring-2";
	const getInputCls = (hasError) =>
		`${baseInputCls} ${
			hasError
				? "border-danger focus:border-danger focus:ring-danger/20"
				: "border-md-outline-variant focus:border-primary focus:ring-primary/20"
		}`;
	const labelCls = "mb-1.5 block text-xs font-medium text-foreground";

	return (
		<div className="w-full">
			<form onSubmit={handleSave} noValidate className="space-y-5">
				<FormErrorBanner message={bannerError} />
				<div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-2">
					<div className="sm:col-span-2">
						<label htmlFor={`${formId}-name`} className={labelCls}>
							{t("colName")}
						</label>
						<input
							id={`${formId}-name`}
							data-label="product-name"
							type="text"
							aria-invalid={fieldErrors.name ? "true" : undefined}
							className={getInputCls(fieldErrors.name)}
							placeholder={t("colName")}
							onChange={(e) => {
								setName(e.target.value);
								clearFieldError("name");
							}}
							value={name}
						/>
						<FieldError error={fieldErrors.name} />
					</div>
					<div>
						<label htmlFor={`${formId}-purchase-price`} className={labelCls}>
							{t("purchasePrice")}
						</label>
						<input
							id={`${formId}-purchase-price`}
							data-label="product-purchase-price"
							type="number"
							min={0}
							aria-invalid={fieldErrors.purchase_price ? "true" : undefined}
							onWheel={(e) => e.target.blur()}
							className={getInputCls(fieldErrors.purchase_price)}
							placeholder={t("purchasePrice")}
							onChange={(e) => {
								setPurchasePrice(e.target.value);
								clearFieldError("purchase_price");
							}}
							value={purchase_price}
						/>
						<FieldError error={fieldErrors.purchase_price} />
					</div>
					<div>
						<label htmlFor={`${formId}-purchase-date`} className={labelCls}>
							{t("purchaseDate")}
						</label>
						<input
							id={`${formId}-purchase-date`}
							data-label="product-purchase-date"
							type="date"
							aria-invalid={fieldErrors.purchase_date ? "true" : undefined}
							className={getInputCls(fieldErrors.purchase_date)}
							onChange={(e) => setPurchaseDate(e.target.value)}
							value={purchase_date}
						/>
						<FieldError error={fieldErrors.purchase_date} />
					</div>
					<div>
						<label htmlFor={`${formId}-price`} className={labelCls}>
							{t("price")}
						</label>
						<input
							id={`${formId}-price`}
							data-label="product-price"
							type="number"
							min={0}
							aria-invalid={fieldErrors.price ? "true" : undefined}
							onWheel={(e) => e.target.blur()}
							className={getInputCls(fieldErrors.price)}
							placeholder={t("price")}
							onChange={(e) => {
								setPrice(e.target.value);
								clearFieldError("price");
							}}
							value={price}
						/>
						<FieldError error={fieldErrors.price} />
					</div>
					<div>
						<label htmlFor={`${formId}-qte`} className={labelCls}>
							{t("quantity")}
						</label>
						<input
							id={`${formId}-qte`}
							data-label="product-qte"
							type="number"
							min={0}
							aria-invalid={fieldErrors.qte ? "true" : undefined}
							onWheel={(e) => e.target.blur()}
							className={getInputCls(fieldErrors.qte)}
							placeholder={t("quantity")}
							onChange={(e) => {
								setQte(e.target.value);
								clearFieldError("qte");
							}}
							value={qte}
						/>
						<FieldError error={fieldErrors.qte} />
					</div>
					<div>
						<label htmlFor={`${formId}-level`} className={labelCls}>
							{t("level")}
						</label>
						<input
							id={`${formId}-level`}
							type="text"
							className={getInputCls(false)}
							placeholder={t("level")}
							onChange={(e) => setLevel(e.target.value)}
							value={level}
						/>
					</div>
					<div>
						<label htmlFor={`${formId}-tags`} className={labelCls}>
							{t("categories")}
						</label>
						<input
							id={`${formId}-tags`}
							type="text"
							className={getInputCls(false)}
							placeholder={t("categoriesPlaceholder")}
							onChange={(e) => setTags(e.target.value)}
							value={tags}
						/>
					</div>
					<div className="sm:col-span-2">
						<label htmlFor={`${formId}-description`} className={labelCls}>
							{t("description")}
						</label>
						<textarea
							id={`${formId}-description`}
							data-label="product-description"
							className={`${getInputCls(false)} h-24 resize-y`}
							placeholder={t("description")}
							onChange={(e) => setDescription(e.target.value)}
							value={description}
						/>
					</div>
					<div className="sm:col-span-2 rounded-[20px] border border-md-outline-variant bg-md-surface-low p-4 space-y-4">
						<div className="space-y-1">
							<span className="block text-xs font-semibold text-foreground">
								{t("productOwnership", { defaultValue: "Product Ownership & Author Royalty" })}
							</span>
							<p className="text-xs text-muted">
								{t("productOwnershipHint", {
									defaultValue: "Choose whether this item belongs to the school or earns an author royalty per paid sale.",
								})}
							</p>
						</div>

						<div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
							{[
								{
									id: "school",
									label: t("ownershipSchoolOwned", { defaultValue: "School-Owned" }),
									icon: Building2,
									dataLabel: "ownership-school",
								},
								{
									id: "teacher",
									label: t("ownershipSchoolTeacher", { defaultValue: "School Teacher Author" }),
									icon: GraduationCap,
									dataLabel: "ownership-teacher",
								},
								{
									id: "author",
									label: t("ownershipExternalAuthor", { defaultValue: "External Author" }),
									icon: User,
									dataLabel: "ownership-author",
								},
							].map((opt) => {
								const Icon = opt.icon;
								const active = ownershipType === opt.id;
								return (
									<button
										key={opt.id}
										type="button"
										data-label={opt.dataLabel}
										aria-pressed={active}
										onClick={() => {
											setOwnershipType(opt.id);
											clearFieldError("author_teacher_id");
											clearFieldError("author_name");
											clearFieldError("author_cut_value");
										}}
										className={`inline-flex items-center justify-center gap-2 rounded-full border px-3.5 py-2 text-xs font-medium leading-none transition-[border-radius,background-color,border-color,color] active:rounded-xl ${
											active
												? "border-primary/40 bg-md-secondary-container text-md-on-secondary-container"
												: "border-md-outline-variant bg-md-surface-lowest text-muted hover:bg-md-surface-high hover:text-foreground"
										}`}
									>
										<Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
										<span>{opt.label}</span>
									</button>
								);
							})}
						</div>

						{ownershipType === "teacher" ? (
							<div>
								<label className={labelCls}>
									{t("authorTeacherLabel", { defaultValue: "Teacher Author" })}
								</label>
								<SelectOption
									dataLabel="product-author-teacher"
									placeholder={t("selectAuthorTeacher", { defaultValue: "Select teacher author..." })}
									value={authorTeacherId}
									onChange={(option) => {
										setAuthorTeacherId(option?.id ?? "");
										clearFieldError("author_teacher_id");
									}}
									data={teachers}
								/>
								<FieldError error={fieldErrors.author_teacher_id} />
							</div>
						) : null}

						{ownershipType === "author" ? (
							<div>
								<label htmlFor={`${formId}-author-name`} className={labelCls}>
									{t("externalAuthorName", { defaultValue: "External Author Name" })}
								</label>
								<input
									id={`${formId}-author-name`}
									data-label="product-author-name"
									type="text"
									aria-invalid={fieldErrors.author_name ? "true" : undefined}
									className={getInputCls(fieldErrors.author_name)}
									placeholder={t("externalAuthorPlaceholder", { defaultValue: "Enter author full name" })}
									value={authorName}
									onChange={(e) => {
										setAuthorName(e.target.value);
										clearFieldError("author_name");
									}}
								/>
								<FieldError error={fieldErrors.author_name} />
							</div>
						) : null}

						{ownershipType !== "school" ? (
							<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
								<div>
									<span className={labelCls}>
										{t("authorCutTypeLabel", { defaultValue: "Author Cut Mode" })}
									</span>
									<div className="grid grid-cols-2 gap-2">
										<button
											type="button"
											data-label="author-cut-type-percentage"
											aria-pressed={authorCutType === "percentage"}
											onClick={() => {
												setAuthorCutType("percentage");
												clearFieldError("author_cut_value");
											}}
											className={`inline-flex items-center justify-center rounded-full border px-3 py-2 text-xs font-medium leading-none transition-[border-radius,background-color] active:rounded-xl ${
												authorCutType === "percentage"
													? "border-primary/40 bg-md-primary-container text-md-on-primary-container"
													: "border-md-outline-variant bg-md-surface-lowest text-muted hover:text-foreground"
											}`}
										>
											{t("cutTypePercentage", { defaultValue: "Percentage % per sale" })}
										</button>
										<button
											type="button"
											data-label="author-cut-type-fixed"
											aria-pressed={authorCutType === "fixed"}
											onClick={() => {
												setAuthorCutType("fixed");
												clearFieldError("author_cut_value");
											}}
											className={`inline-flex items-center justify-center rounded-full border px-3 py-2 text-xs font-medium leading-none transition-[border-radius,background-color] active:rounded-xl ${
												authorCutType === "fixed"
													? "border-primary/40 bg-md-primary-container text-md-on-primary-container"
													: "border-md-outline-variant bg-md-surface-lowest text-muted hover:text-foreground"
											}`}
										>
											{t("cutTypeFixed", { defaultValue: "Fixed per unit" })}
										</button>
									</div>
								</div>
								<div>
									<label htmlFor={`${formId}-author-cut-value`} className={labelCls}>
										{authorCutType === "percentage"
											? t("authorCutPercentageValue", { defaultValue: "Royalty Percentage (%)" })
											: t("authorCutFixedValue", { defaultValue: "Royalty Amount per Unit (DZD)" })}
									</label>
									<div className="relative">
										<input
											id={`${formId}-author-cut-value`}
											data-label="product-author-cut-value"
											type="number"
											min={0}
											max={authorCutType === "percentage" ? 100 : undefined}
											step="0.01"
											aria-invalid={fieldErrors.author_cut_value ? "true" : undefined}
											onWheel={(e) => e.target.blur()}
											className={`${getInputCls(fieldErrors.author_cut_value)} pe-14`}
											placeholder={authorCutType === "percentage" ? "20" : "250"}
											value={authorCutValue}
											onChange={(e) => {
												setAuthorCutValue(e.target.value);
												clearFieldError("author_cut_value");
											}}
										/>
										<span className="pointer-events-none absolute inset-y-0 end-3.5 flex items-center text-xs font-semibold text-muted">
											{authorCutType === "percentage" ? "%" : "DZD"}
										</span>
									</div>
									<FieldError error={fieldErrors.author_cut_value} />
									{Number(price) > 0 && authorCutValue !== "" && Number.isFinite(Number(authorCutValue)) ? (
										<p className="mt-1.5 text-xs text-muted">
											{t("estimatedRoyaltyPerUnit", {
												defaultValue: "Estimated royalty per unit: {{amount}}",
												amount: formatCurrency(
													authorCutType === "fixed"
														? Number(authorCutValue)
														: (Number(price) * Number(authorCutValue)) / 100,
													"DZD"
												),
											})}
										</p>
									) : null}
								</div>
							</div>
						) : null}
					</div>
				</div>
				<div>
					<span className={labelCls}>{t("uploadPhotos")}</span>
					<div className="flex w-full flex-row gap-3 overflow-x-auto pb-1">
						<div className="shrink-0">
							<label
								htmlFor={`${formId}-photos`}
								className="flex h-[120px] w-[180px] cursor-pointer flex-col items-center justify-center gap-2 rounded-[20px] border-2 border-dashed border-md-outline-variant bg-md-surface-low px-3 text-center text-xs font-medium text-foreground transition-colors focus-within:border-primary focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-primary hover:border-primary hover:bg-md-surface-container"
							>
								{loadingImages ? (
									<>
										<InlineSpinner className="h-5 w-5 text-primary" label={t("uploadingImages")} />
										<span>{t("uploadingImagesEllipsis")}</span>
									</>
								) : (
									<>
										<span className="inline-flex h-8 w-8 items-center justify-center rounded-2xl bg-md-primary-container text-md-on-primary-container leading-none">
											<Plus className="h-4 w-4" aria-hidden="true" />
										</span>
										<span>{t("addImage")}</span>
									</>
								)}
								<input
									id={`${formId}-photos`}
									type="file"
									multiple
									accept="image/*"
									disabled={loadingImages}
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
									alt={t("existingProductPhotoAlt", { id: photo.id })}
								/>
								<IconButton
									tone="danger"
									size="sm"
									aria-label={t("removeImage")}
									title={t("removeImage")}
									className="absolute top-1.5 end-1.5 bg-md-surface-lowest/95"
									onClick={(e) => handleRemoveExisting(e, photo.id)}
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
									alt={t("uploadedImageAlt", { index: index + 1 })}
								/>
								<IconButton
									tone="danger"
									size="sm"
									aria-label={t("removeImage")}
									title={t("removeImage")}
									className="absolute top-1.5 end-1.5 bg-md-surface-lowest/95"
									onClick={(e) => handleRemoveNew(e, index)}
								>
									<X className="h-3.5 w-3.5" aria-hidden="true" />
								</IconButton>
							</div>
						))}
					</div>
					<FieldError error={fieldErrors.pictures} />
				</div>
				<div className="pt-1">
					<ActionButton
						type="submit"
						dataLabel="product-save"
						variant="primary"
						size="lg"
						loading={isPending}
						disabled={loadingImages}
						loadingText={t("saving")}
						className="w-full"
					>
						{t("save")}
					</ActionButton>
				</div>
			</form>
		</div>
	);
}
