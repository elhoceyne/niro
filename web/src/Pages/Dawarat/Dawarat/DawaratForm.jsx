import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import imageCompression from "browser-image-compression";
import { ProgramEditing } from "../Sessions/ProgramEditing";
import { SelectOption } from "@/Components/Dropdowns/SelectOption";
import { useDawaratMutation } from "@/hooks/useDawarat.js";
import { fetchLevels } from "@/services/levels.js";
import { fetchAmphitheaters } from "@/services/amphitheaters.js";
import { fetchTeachers } from "@/services/teachers.js";
import { getFileUrl } from "@/services/files.js";
import { ActionButton, FieldError, FormErrorBanner, InlineSpinner } from "@/Components/Resilience";
import { IconButton, StatusBadge } from "@/Components/UI/Primitives";
import { validateSchema } from "@/utils/validation.js";

function buildDawaratSchema(t) {
	const req = (field) =>
		z
			.string({ error: t("valFieldRequired", { field }) })
			.trim()
			.min(1, t("valFieldRequired", { field }));
	const idField = (field) =>
		z
			.union([z.string(), z.number()], { required_error: t("valFieldRequired", { field }) })
			.transform((val) => String(val ?? "").trim())
			.refine((val) => val.length > 0, t("valFieldRequired", { field }));
	const nonNegNum = (field) =>
		z.coerce
			.number({ error: t("valMustBeNumber", { field }) })
			.refine((n) => Number.isFinite(n) && n >= 0, t("valCannotBeNegative", { field }));
	const nonNegInt = (field) =>
		z.coerce
			.number({ error: t("valMustBeNumber", { field }) })
			.int(t("valFieldMustBeWholeNumber", { field }))
			.min(0, t("valCannotBeNegative", { field }));

	return z.object({
		name: req(t("colName")),
		annex: req(t("annex")),
		level_id: idField(t("level")),
		teacher_id: idField(t("roleTeacher")),
		module: req(t("module")),
		nb_session: nonNegInt(t("fixedSessionsCount")),
		capacity: nonNegInt(t("memberCapacity")),
		price_per_month: nonNegInt(t("workshopTicketPrice")),
		teacher_cut_type: z.enum(["percentage", "fixed"]).default("percentage"),
		percentage: nonNegNum(t("percentage")).refine(
			(n) => n <= 100,
			t("valPercentageMax100")
		),
		teacher_fixed_cut: nonNegNum(t("fixedTeacherCut")),
	});
}

export function DawaratForm({ action, data, hide }) {
	const { t } = useTranslation();
	const dawaratSchema = useMemo(() => buildDawaratSchema(t), [t]);
	const [existingPhotos, setExistingPhotos] = useState([]);
	const [newImages, setNewImages] = useState([]);
	const newImagesRef = useRef([]);
	newImagesRef.current = newImages;

	const [formData, setFormData] = useState({
		name: "",
		annex: "",
		module: "",
		modules: [],
		type: "dawarat",
		capacity: "",
		nb_session: "",
		teacher_id: "",
		amphi: null,
		level: {},
		price_per_month: "",
		percentage: 0,
		teacher_cut_type: "percentage",
		teacher_fixed_cut: "",
	});
	const [steps, setSteps] = useState("1");
	const [dawarat, setDawarat] = useState({});
	const [levels, setLevels] = useState([]);
	const [amphitheaters, setAmphitheaters] = useState([]);
	const [teachers, setTeachers] = useState([]);
	const [loadingImages, setLoadingImages] = useState(false);
	const [levelPage, setLevelPage] = useState(1);
	const [amphiPage, setAmphiPage] = useState(1);
	const [teacherPage, setTeacherPage] = useState(1);
	const [levelSearch, setLevelSearch] = useState("");
	const [amphiSearch, setAmphiSearch] = useState("");
	const [teacherSearch, setTeacherSearch] = useState("");
	const [lastAmphiPage, setLastAmphiPage] = useState(1);
	const [lastLevelPage, setLastLevelPage] = useState(1);
	const [lastTeacherPage, setLastTeacherPage] = useState(1);
	const [clientErrors, setClientErrors] = useState({});
	const [clientBanner, setClientBanner] = useState("");

	const {
		dispatch,
		isPending,
		error: serverError,
		fieldErrors: serverFieldErrors,
	} = useDawaratMutation(action, data, (result) => {
		setSteps("2");
		setDawarat(result?.id ? result : { ...(data ?? {}), ...(result ?? {}) });
	});

	const clearFieldError = (field) => {
		if (clientErrors[field]) {
			setClientErrors((prev) => {
				const next = { ...prev };
				delete next[field];
				return next;
			});
		}
		if (clientBanner) setClientBanner("");
	};

	const handleInputChange = (field, value) => {
		setFormData((prev) => ({ ...prev, [field]: value }));
		clearFieldError(field);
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
		setLoadingImages(true);
		try {
			for (const file of files) {
				await compressImage(file);
			}
		} finally {
			setLoadingImages(false);
			event.target.value = "";
		}
	};

	const handleRemoveExistingPhoto = (event, photoId) => {
		event.preventDefault();
		setExistingPhotos((prev) => prev.filter((p) => p.id !== photoId));
	};

	const handleRemoveNewImage = (event, index) => {
		event.preventDefault();
		setNewImages((prev) => {
			const target = prev[index];
			if (target?.previewUrl) {
				URL.revokeObjectURL(target.previewUrl);
			}
			return prev.filter((_, i) => i !== index);
		});
	};

	useEffect(() => {
		return () => {
			newImagesRef.current.forEach((item) => {
				if (item?.previewUrl) URL.revokeObjectURL(item.previewUrl);
			});
		};
	}, []);

	useEffect(() => {
		let cancelled = false;
		fetchLevels({ page: levelPage, search: levelSearch })
			.then((res) => {
				if (cancelled) return;
				setLevels(
					(res.data ?? []).map((item) => ({
						...item,
						label: `${item.education || ""} ${item.year || ""} ${item.specialty || ""}`.trim(),
					}))
				);
				setLastLevelPage(res.last_page ?? 1);
			})
			.catch(() => {});
		return () => {
			cancelled = true;
		};
	}, [levelPage, levelSearch]);

	useEffect(() => {
		let cancelled = false;
		fetchAmphitheaters({ page: amphiPage, search: amphiSearch })
			.then((res) => {
				if (cancelled) return;
				setAmphitheaters(
					(res.data ?? []).map((item) => ({
						...item,
						label: `${item.name || ""}: ${item.location || ""}`.trim(),
					}))
				);
				setLastAmphiPage(res.last_page ?? 1);
			})
			.catch(() => {});
		return () => {
			cancelled = true;
		};
	}, [amphiPage, amphiSearch]);

	const levelFilter =
		formData.level?.label ||
		[formData.level?.education, formData.level?.year, formData.level?.specialty]
			.filter(Boolean)
			.join(" ") ||
		formData.level?.id ||
		"";

	useEffect(() => {
		if (!formData.level?.id) {
			setTeachers([]);
			return;
		}
		let cancelled = false;
		fetchTeachers({ level: levelFilter, page: teacherPage, search: teacherSearch })
			.then((res) => {
				if (cancelled) return;
				setTeachers(
					(res.data ?? []).map((item) => ({
						...item,
						label: item.user?.firstname ?? "",
					}))
				);
				setLastTeacherPage(res.last_page ?? 1);
			})
			.catch(() => {});
		return () => {
			cancelled = true;
		};
	}, [formData.level?.id, levelFilter, teacherPage, teacherSearch]);

	useEffect(() => {
		if (action === "edit" && data) {
			setDawarat(data);
			const teacherModules = data.teacher?.modules
				? data.teacher.modules
						.split("|")
						.filter(Boolean)
						.map((m) => ({ id: m, label: m }))
				: data.module
					? [{ id: data.module, label: data.module }]
					: [];

			setFormData({
				name: data.name ?? "",
				annex: data.annex ?? "",
				module: data.module ?? "",
				modules: teacherModules,
				type: data.type ?? "dawarat",
				capacity: data.capacity ?? "",
				nb_session: data.nb_session ?? "",
				teacher_id: data.teacher_id ?? "",
				amphi: data.amphi ?? null,
				level: data.level ?? {},
				price_per_month: data.price_per_month ?? "",
				percentage: data.percentage ?? 0,
				teacher_cut_type: data.teacher_cut_type ?? "percentage",
				teacher_fixed_cut: data.teacher_fixed_cut ?? "",
			});
			setExistingPhotos(Array.isArray(data.photos) ? data.photos : []);
			setNewImages([]);
		}
	}, [action, data]);

	const hasClientErrors = Object.keys(clientErrors).length > 0;
	const fieldErrors = hasClientErrors ? clientErrors : serverFieldErrors ?? {};
	const bannerError = clientBanner || (!hasClientErrors ? serverError : "");

	const handleSubmit = async (event) => {
		event.preventDefault();
		const isFixedCut = formData.teacher_cut_type === "fixed";
		const validation = validateSchema(dawaratSchema, {
			name: formData.name,
			annex: formData.annex,
			level_id: formData.level?.id ?? "",
			teacher_id: formData.teacher_id ?? "",
			module: formData.module ?? "",
			nb_session: formData.nb_session,
			capacity: formData.capacity,
			price_per_month: formData.price_per_month,
			teacher_cut_type: formData.teacher_cut_type || "percentage",
			percentage: isFixedCut ? 0 : formData.percentage,
			teacher_fixed_cut: isFixedCut ? formData.teacher_fixed_cut || 0 : 0,
		});

		if (!validation.success) {
			setClientErrors(validation.fieldErrors);
			setClientBanner(validation.message);
			return;
		}

		setClientErrors({});
		setClientBanner("");

		const payload = {
			name: validation.data.name,
			annex: validation.data.annex,
			capacity: validation.data.capacity,
			module: validation.data.module,
			teacher_id: validation.data.teacher_id,
			level_id: validation.data.level_id,
			amphi_id: formData.amphi?.id || undefined,
			price_per_month: validation.data.price_per_month,
			nb_session: validation.data.nb_session,
			type: formData.type,
			teacher_cut_type: validation.data.teacher_cut_type,
			percentage: validation.data.percentage,
			...(validation.data.teacher_cut_type === "fixed"
				? { teacher_fixed_cut: validation.data.teacher_fixed_cut }
				: {}),
			uploaded_images: newImages.map((item) => item.file),
		};

		if (action === "edit") {
			payload.keep_photo_ids = existingPhotos.map((p) => String(p.id));
		}

		await dispatch(payload);
	};

	const editCap = Number(formData.capacity || data?.capacity || 0);
	const editTaken =
		data?.tickets_count != null
			? Number(data.tickets_count)
			: (data?.tickets?.filter((tk) => tk.status !== "canceled").length ?? 0);
	const editRemaining =
		data?.remaining_places != null
			? Number(data.remaining_places)
			: Math.max(0, editCap - editTaken);

	return (
		<>
			{steps === "1" ? (
				<form onSubmit={handleSubmit} noValidate className="w-full space-y-4">
					<FormErrorBanner message={bannerError} />

					<div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-md-outline-variant bg-md-surface-low px-4 py-3">
						<div className="min-w-0 space-y-1">
							<StatusBadge tone="primary">{t("oneTimeWorkshopEvent")}</StatusBadge>
							<p className="text-xs text-muted">{t("oneTimeWorkshopHint")}</p>
						</div>
						{action === "edit" && data?.id ? (
							<StatusBadge
								tone={editRemaining > 5 ? "success" : editRemaining > 0 ? "warning" : "danger"}
							>
								<span className="font-mono-num">
									{t("availablePlaces")}: {editRemaining} / {editCap}
								</span>
							</StatusBadge>
						) : null}
					</div>

					<div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-2">
						<div>
							<label className="mb-1.5 block text-xs font-medium text-foreground" htmlFor="dawarat-name">
								{t("colName")}
							</label>
							<input
								id="dawarat-name"
								data-label="dawarat-name-input"
								type="text"
								className="w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 py-2 text-sm text-foreground placeholder:text-placeholder transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
								onChange={(e) => handleInputChange("name", e.target.value)}
								value={formData.name}
								placeholder={t("dawaratNamePlaceholder")}
							/>
							<FieldError error={fieldErrors.name} />
						</div>

						<div>
							<label className="mb-1.5 block text-xs font-medium text-foreground" htmlFor="dawarat-annex">
								{t("annex")}
							</label>
							<input
								id="dawarat-annex"
								type="text"
								list="dawaratAnnexOptions"
								className="w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 py-2 text-sm text-foreground placeholder:text-placeholder transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
								onChange={(e) => handleInputChange("annex", e.target.value)}
								value={formData.annex}
								placeholder={t("annexPlaceholder")}
							/>
							<datalist id="dawaratAnnexOptions">
								<option value="city center">{t("annexCityCenter")}</option>
								<option value="street 500">{t("annexStreet500")}</option>
							</datalist>
							<FieldError error={fieldErrors.annex} />
						</div>

						<div className="w-full sm:col-span-2">
							<label className="mb-1.5 block text-xs font-medium text-foreground">{t("amphitheater")}</label>
							<SelectOption
								dataLabel="dawarat-amphi"
								placeholder={t("selectAmphitheater")}
								value={formData.amphi}
								onChange={(option) => handleInputChange("amphi", option?.id ? option : null)}
								data={amphitheaters}
								page={amphiPage}
								setPage={setAmphiPage}
								setSearch={(val) => {
									setAmphiPage(1);
									setAmphiSearch(val);
								}}
								withPagination={true}
								lastPage={lastAmphiPage}
							/>
							<FieldError error={fieldErrors.amphi_id} />
						</div>

						<div>
							<label className="mb-1.5 block text-xs font-medium text-foreground">{t("level")}</label>
							<SelectOption
								dataLabel="dawarat-level"
								placeholder={t("selectLevel")}
								value={formData.level}
								onChange={(option) => {
									setFormData((prev) => ({
										...prev,
										level: option || {},
										module: "",
									}));
									setTeacherPage(1);
									clearFieldError("level_id");
									clearFieldError("module");
								}}
								data={levels}
								page={levelPage}
								setPage={setLevelPage}
								setSearch={(val) => {
									setLevelPage(1);
									setLevelSearch(val);
								}}
								withPagination={true}
								lastPage={lastLevelPage}
							/>
							<FieldError error={fieldErrors.level_id} />
						</div>

						<div>
							<label className="mb-1.5 block text-xs font-medium text-foreground">{t("roleTeacher")}</label>
							<SelectOption
								dataLabel="dawarat-teacher"
								placeholder={t("selectTeacher")}
								value={formData.teacher_id}
								onChange={(option) => {
									const nextModules = option?.modules
										? option.modules
												.split("|")
												.filter(Boolean)
												.map((m) => ({ id: m, label: m }))
										: [];
									setFormData((prev) => ({
										...prev,
										teacher_id: option?.id ?? "",
										...(option?.percentage !== undefined ? { percentage: option.percentage } : {}),
										modules: nextModules,
										module: "",
									}));
									clearFieldError("teacher_id");
									clearFieldError("module");
								}}
								data={teachers}
								page={teacherPage}
								setPage={setTeacherPage}
								setSearch={(val) => {
									setTeacherPage(1);
									setTeacherSearch(val);
								}}
								withPagination={true}
								lastPage={lastTeacherPage}
							/>
							<FieldError error={fieldErrors.teacher_id} />
						</div>

						<div>
							<label className="mb-1.5 block text-xs font-medium text-foreground">{t("module")}</label>
							<SelectOption
								dataLabel="dawarat-module"
								placeholder={t("selectModule")}
								value={formData.module}
								onChange={(option) => handleInputChange("module", option?.id ?? "")}
								data={formData.modules}
							/>
							<FieldError error={fieldErrors.module} />
						</div>

						<div className="grid grid-cols-1 gap-3 sm:col-span-2 sm:grid-cols-2">
							<div>
								<label className="mb-1.5 block text-xs font-medium text-foreground" htmlFor="dawarat-cut-type">
									{t("teacherCutMode")}
								</label>
								<select
									id="dawarat-cut-type"
									data-label="dawarat-cut-type"
									className="w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 py-2 text-sm text-foreground transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
									value={formData.teacher_cut_type}
									onChange={(e) => handleInputChange("teacher_cut_type", e.target.value)}
								>
									<option value="percentage">{t("cutTypePercentage")}</option>
									<option value="fixed">{t("cutTypeFixed")}</option>
								</select>
								<FieldError error={fieldErrors.teacher_cut_type} />
							</div>

							{formData.teacher_cut_type === "fixed" ? (
								<div>
									<label className="mb-1.5 block text-xs font-medium text-foreground" htmlFor="dawarat-fixed-cut">
										{t("fixedTeacherCut")}
									</label>
									<input
										id="dawarat-fixed-cut"
										data-label="dawarat-fixed-cut"
										type="number"
										min="0"
										onWheel={(e) => e.target.blur()}
										className="font-mono-num w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 py-2 text-sm text-foreground placeholder:text-placeholder transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
										onChange={(e) => handleInputChange("teacher_fixed_cut", e.target.value)}
										value={formData.teacher_fixed_cut}
										placeholder={t("fixedTeacherCut")}
									/>
									<FieldError error={fieldErrors.teacher_fixed_cut} />
								</div>
							) : (
								<div>
									<label className="mb-1.5 block text-xs font-medium text-foreground" htmlFor="dawarat-percentage">
										{t("percentage")}
									</label>
									<input
										id="dawarat-percentage"
										data-label="dawarat-percentage"
										type="number"
										min="0"
										max="100"
										onWheel={(e) => e.target.blur()}
										className="font-mono-num w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 py-2 text-sm text-foreground placeholder:text-placeholder transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
										onChange={(e) => handleInputChange("percentage", e.target.value)}
										value={formData.percentage}
										placeholder={t("percentageGroupPlaceholder")}
									/>
									<FieldError error={fieldErrors.percentage} />
								</div>
							)}
						</div>
					</div>

					<div className="grid w-full grid-cols-1 gap-4 sm:grid-cols-3">
						<div>
							<label className="mb-1.5 block text-xs font-medium text-foreground" htmlFor="dawarat-sessions">
								{t("fixedSessionsCount")}
							</label>
							<input
								id="dawarat-sessions"
								data-label="dawarat-sessions-input"
								type="number"
								min="0"
								onWheel={(e) => e.target.blur()}
								className="font-mono-num w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 py-2 text-sm text-foreground placeholder:text-placeholder transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
								onChange={(e) => handleInputChange("nb_session", e.target.value)}
								value={formData.nb_session}
								placeholder={t("sessionsPerMonthPlaceholder")}
							/>
							<FieldError error={fieldErrors.nb_session} />
						</div>

						<div>
							<label className="mb-1.5 block text-xs font-medium text-foreground" htmlFor="dawarat-capacity">
								{t("memberCapacity")}
							</label>
							<input
								id="dawarat-capacity"
								data-label="dawarat-capacity-input"
								type="number"
								min="0"
								onWheel={(e) => e.target.blur()}
								className="font-mono-num w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 py-2 text-sm text-foreground placeholder:text-placeholder transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
								onChange={(e) => handleInputChange("capacity", e.target.value)}
								value={formData.capacity}
								placeholder={t("maxCapacityPlaceholder")}
							/>
							<FieldError error={fieldErrors.capacity} />
						</div>

						<div>
							<label className="mb-1.5 block text-xs font-medium text-foreground" htmlFor="dawarat-price">
								{t("workshopTicketPrice")}
							</label>
							<input
								id="dawarat-price"
								data-label="dawarat-price-input"
								type="number"
								min="0"
								onWheel={(e) => e.target.blur()}
								className="font-mono-num w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 py-2 text-sm text-foreground placeholder:text-placeholder transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
								onChange={(e) => handleInputChange("price_per_month", e.target.value)}
								value={formData.price_per_month}
								placeholder={t("pricePerMonth")}
							/>
							<FieldError error={fieldErrors.price_per_month} />
						</div>
					</div>

					<div>
						<label className="mb-1.5 block text-xs font-medium text-foreground">{t("uploadPhotos")}</label>
						<div className="flex w-full flex-row gap-4 overflow-x-auto pb-1">
							<div className="shrink-0">
								<label className="block cursor-pointer text-foreground">
									<div className="flex h-[120px] w-[200px] items-center justify-center gap-2 rounded-[20px] border-2 border-dashed border-md-outline-variant bg-md-surface-low text-xs font-medium text-muted transition-colors hover:border-primary hover:bg-md-surface-container hover:text-foreground">
										{loadingImages ? (
											<>
												<InlineSpinner className="h-4 w-4" />
												<span>{t("uploadingImage")}</span>
											</>
										) : (
											<>
												<i className="fa-solid fa-plus" aria-hidden="true" />
												<span>{t("addImage")}</span>
											</>
										)}
									</div>
									<input type="file" multiple accept="image/*" onChange={handleFileUpload} className="hidden" />
								</label>
							</div>
							{existingPhotos.map((photo) => (
								<div key={`existing-${photo.id}`} className="relative shrink-0">
									<img
										src={getFileUrl(photo.url)}
										className="h-[120px] w-[200px] rounded-[20px] border border-md-outline-variant object-cover"
										alt={t("existingPhotoAlt", { id: photo.id })}
									/>
									<IconButton
										tone="danger"
										size="sm"
										aria-label={t("removeExistingPhoto")}
										className="absolute top-1.5 end-1.5 rounded-full bg-md-surface-lowest/95"
										onClick={(e) => handleRemoveExistingPhoto(e, photo.id)}
									>
										<i className="fa-solid fa-xmark" aria-hidden="true" />
									</IconButton>
								</div>
							))}
							{newImages.map((item, index) => (
								<div key={`new-${index}`} className="relative shrink-0">
									<img
										src={item.previewUrl}
										className="h-[120px] w-[200px] rounded-[20px] border border-md-outline-variant object-cover"
										alt={t("uploadedImageAlt", { index: index + 1 })}
									/>
									<IconButton
										tone="danger"
										size="sm"
										aria-label={t("removeUploadedImage")}
										className="absolute top-1.5 end-1.5 rounded-full bg-md-surface-lowest/95"
										onClick={(e) => handleRemoveNewImage(e, index)}
									>
										<i className="fa-solid fa-xmark" aria-hidden="true" />
									</IconButton>
								</div>
							))}
						</div>
					</div>

					<div className="flex justify-end pt-2">
						<ActionButton
							type="submit"
							dataLabel="dawarat-next"
							variant="primary"
							size="md"
							loading={isPending}
							disabled={loadingImages}
							loadingText={t("saving")}
							className="w-full"
						>
							{t("next")}
						</ActionButton>
					</div>
				</form>
			) : (
				<div className="w-full space-y-4">
					<div className="flex flex-wrap items-center justify-between gap-3">
						<p className="text-xs text-muted">
							{t("configureDawaratSessionsHint")}
						</p>
						<ActionButton
							type="button"
							dataLabel="dawarat-save"
							variant="primary"
							size="md"
							onClick={hide}
						>
							<i className="fa-solid fa-check" aria-hidden="true" />
							<span>{t("save")}</span>
						</ActionButton>
					</div>
					<ProgramEditing defaultGroup={dawarat} />
				</div>
			)}
		</>
	);
}
