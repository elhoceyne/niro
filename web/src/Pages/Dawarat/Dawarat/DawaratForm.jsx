import { useEffect, useRef, useState } from "react";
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
import { nonNegativeNumberSchema, requiredString, validateSchema } from "@/utils/validation.js";

const idSchema = (label) =>
	z
		.union([z.string(), z.number()], { required_error: `${label} is required` })
		.transform((val) => String(val ?? "").trim())
		.refine((val) => val.length > 0, `${label} is required`);

const dawaratSchema = z.object({
	name: requiredString("Name"),
	annex: requiredString("Annex"),
	level_id: idSchema("Level"),
	teacher_id: idSchema("Teacher"),
	module: requiredString("Module"),
	nb_session: nonNegativeNumberSchema("Number of sessions"),
	capacity: nonNegativeNumberSchema("Capacity"),
	price_per_month: nonNegativeNumberSchema("Price"),
	percentage: nonNegativeNumberSchema("Percentage").refine(
		(n) => n <= 100,
		"Percentage cannot exceed 100"
	),
});

export function DawaratForm({ action, data, hide }) {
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
		fetchLevels({ page: levelPage })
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
	}, [levelPage]);

	useEffect(() => {
		let cancelled = false;
		fetchAmphitheaters({ page: amphiPage })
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
	}, [amphiPage]);

	useEffect(() => {
		if (!formData.level?.id) {
			setTeachers([]);
			return;
		}
		let cancelled = false;
		fetchTeachers({ level: formData.level, page: teacherPage })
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
	}, [formData.level, teacherPage]);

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
		const validation = validateSchema(dawaratSchema, {
			name: formData.name,
			annex: formData.annex,
			level_id: formData.level?.id ?? "",
			teacher_id: formData.teacher_id ?? "",
			module: formData.module ?? "",
			nb_session: formData.nb_session,
			capacity: formData.capacity,
			price_per_month: formData.price_per_month,
			percentage: formData.percentage,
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
			percentage: validation.data.percentage,
			uploaded_images: newImages.map((item) => item.file),
		};

		if (action === "edit") {
			payload.keep_photo_ids = existingPhotos.map((p) => String(p.id));
		}

		await dispatch(payload);
	};

	return (
		<>
			{steps === "1" ? (
				<form onSubmit={handleSubmit} noValidate className="p-4 w-full">
					<FormErrorBanner message={bannerError} className="mb-3" />

					<div className="grid grid-cols-2 w-full gap-4">
						<div>
							<label className="block uppercase text-foreground font-bold mb-2" htmlFor="dawarat-name">
								Name
							</label>
							<input
								id="dawarat-name"
								type="text"
								className="w-full p-2 text-foreground placeholder-placeholder bg-canvas rounded-lg shadow focus:outline-none focus:ring"
								onChange={(e) => handleInputChange("name", e.target.value)}
								value={formData.name}
								placeholder="Dawarat name"
							/>
							<FieldError error={fieldErrors.name} />
						</div>

						<div>
							<label className="block uppercase text-foreground font-bold mb-2" htmlFor="dawarat-annex">
								Annex
							</label>
							<input
								id="dawarat-annex"
								list="dawaratAnnexOptions"
								className="w-full p-2 text-foreground placeholder-placeholder bg-canvas rounded-lg shadow focus:outline-none focus:ring"
								onChange={(e) => handleInputChange("annex", e.target.value)}
								value={formData.annex}
								placeholder="Select or type an annex"
							/>
							<datalist id="dawaratAnnexOptions">
								<option value="city center">Annex City Center</option>
								<option value="street 500">Annex Street 500</option>
							</datalist>
							<FieldError error={fieldErrors.annex} />
						</div>

						<div className="w-full col-span-2">
							<label className="block uppercase text-foreground font-bold">Amphitheaters</label>
							<div className="my-2">
								<SelectOption
									value={formData.amphi}
									onChange={(option) => handleInputChange("amphi", option?.id ? option : null)}
									data={amphitheaters}
									page={amphiPage}
									setPage={setAmphiPage}
									withPagination={true}
									lastPage={lastAmphiPage}
								/>
							</div>
							<FieldError error={fieldErrors.amphi_id} />
						</div>

						<div className="flex-1">
							<label className="block uppercase text-foreground font-bold">Levels</label>
							<div className="my-2">
								<SelectOption
									value={formData.level}
									onChange={(option) => {
										handleInputChange("level", option || {});
										clearFieldError("level_id");
									}}
									data={levels}
									page={levelPage}
									setPage={setLevelPage}
									withPagination={true}
									lastPage={lastLevelPage}
								/>
							</div>
							<FieldError error={fieldErrors.level_id} />
						</div>

						<div className="flex-1">
							<label className="block uppercase text-foreground font-bold">Teachers</label>
							<div className="my-2">
								<SelectOption
									value={formData.teacher_id}
									onChange={(option) => {
										handleInputChange("teacher_id", option?.id ?? "");
										if (option?.percentage !== undefined) {
											handleInputChange("percentage", option.percentage);
										}
										handleInputChange(
											"modules",
											option?.modules
												? option.modules
														.split("|")
														.filter(Boolean)
														.map((m) => ({ id: m, label: m }))
												: []
										);
									}}
									data={teachers}
									page={teacherPage}
									setPage={setTeacherPage}
									withPagination={true}
									lastPage={lastTeacherPage}
								/>
							</div>
							<FieldError error={fieldErrors.teacher_id} />
						</div>

						<div className="flex-1">
							<label className="block uppercase text-foreground font-bold">Module</label>
							<div className="my-2">
								<SelectOption
									value={formData.module}
									onChange={(option) => handleInputChange("module", option?.id ?? "")}
									data={formData.modules}
								/>
							</div>
							<FieldError error={fieldErrors.module} />
						</div>

						<div className="flex-1">
							<label className="block uppercase text-foreground font-bold mb-2" htmlFor="dawarat-percentage">
								Percentage
							</label>
							<input
								id="dawarat-percentage"
								type="number"
								min="0"
								max="100"
								onWheel={(e) => e.target.blur()}
								className="w-full p-2 text-foreground placeholder-placeholder bg-canvas rounded-lg shadow focus:outline-none focus:ring"
								onChange={(e) => handleInputChange("percentage", e.target.value)}
								value={formData.percentage}
								placeholder="Enter percentage for this group"
							/>
							<FieldError error={fieldErrors.percentage} />
						</div>
					</div>

					<div className="flex flex-row gap-2 w-full my-2">
						<div className="flex-1">
							<label className="block uppercase text-foreground font-bold" htmlFor="dawarat-sessions">
								Number of Sessions
							</label>
							<input
								id="dawarat-sessions"
								type="number"
								min="0"
								onWheel={(e) => e.target.blur()}
								className="my-2 p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
								onChange={(e) => handleInputChange("nb_session", e.target.value)}
								value={formData.nb_session}
								placeholder="Enter the number of sessions per 1 month"
							/>
							<FieldError error={fieldErrors.nb_session} />
						</div>

						<div className="flex-1">
							<label className="block uppercase text-foreground font-bold" htmlFor="dawarat-capacity">
								Capacity
							</label>
							<input
								id="dawarat-capacity"
								type="number"
								min="0"
								onWheel={(e) => e.target.blur()}
								className="my-2 p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
								onChange={(e) => handleInputChange("capacity", e.target.value)}
								value={formData.capacity}
								placeholder="Enter the maximum capacity of the dawarat"
							/>
							<FieldError error={fieldErrors.capacity} />
						</div>

						<div className="flex-1">
							<label className="block uppercase text-foreground font-bold" htmlFor="dawarat-price">
								Price of Dawarat
							</label>
							<input
								id="dawarat-price"
								type="number"
								min="0"
								onWheel={(e) => e.target.blur()}
								className="my-2 p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
								onChange={(e) => handleInputChange("price_per_month", e.target.value)}
								value={formData.price_per_month}
								placeholder="Enter Dawarat's price per 1 month"
							/>
							<FieldError error={fieldErrors.price_per_month} />
						</div>
					</div>

					<div className="my-2">
						<label className="block uppercase text-foreground font-bold">Upload Photos</label>
						<div className="flex flex-row w-full overflow-auto gap-4">
							<div>
								<label className="text-foreground">
									<div className="w-[200px] h-[120px] rounded-lg border-dashed border-2 border-accent text-foreground flex justify-center items-center gap-2 hover:cursor-pointer hover:border-primary transition-all duration-200 ease-in-out hover:text-foreground hover:border-solid">
										{loadingImages ? (
											<>
												<InlineSpinner className="h-4 w-4" />
												<span>Uploading Image</span>
											</>
										) : (
											<>
												<i className="fa-solid fa-add" />
												<span>Add Image</span>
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
										alt={`existing-photo-${photo.id}`}
									/>
									<button
										type="button"
										className="absolute top-0 right-0 rounded-full bg-black/50 text-foreground w-8 h-8 text-danger transition-all duration-200"
										onClick={(e) => handleRemoveExistingPhoto(e, photo.id)}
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
										onClick={(e) => handleRemoveNewImage(e, index)}
									>
										<i className="fa-solid fa-close" />
									</button>
								</div>
							))}
						</div>
					</div>

					<div className="flex justify-center w-full my-4">
						<ActionButton
							type="submit"
							loading={isPending}
							disabled={loadingImages}
							loadingText="Saving..."
							className="w-full py-2.5 font-bold uppercase"
						>
							Next
						</ActionButton>
					</div>
				</form>
			) : (
				<div className="w-full p-4">
					<div className="flex justify-center w-full my-4">
						<button
							className="w-full px-4 py-2 text-foreground bg-primary font-bold uppercase rounded-lg shadow hover:shadow-md outline-none focus:outline-none ease-linear transition-all duration-150"
							type="button"
							onClick={hide}
						>
							Save
						</button>
					</div>
					<ProgramEditing defaultGroup={dawarat} />
				</div>
			)}
		</>
	);
}
