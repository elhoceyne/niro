import { useEffect, useState } from "react";
import { ProgramEditing } from "../Sessions/ProgramEditing";
import { SelectOption } from "@/Components/Dropdowns/SelectOption";
import { Loading } from "@/Components/Loaders/Loading";
import imageCompression from "browser-image-compression";
import { useDawaratMutation } from "@/hooks/useDawarat.js";
import { fetchLevels } from "@/services/levels.js";
import { fetchAmphitheaters } from "@/services/amphitheaters.js";
import { fetchTeachers } from "@/services/teachers.js";

const BASE = import.meta.env.VITE_API_URL;

export function DawaratForm({ action, data, hide }) {
	const [uploaded_images, setUploadedImages] = useState([]);
	const [formData, setFormData] = useState({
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

	const { dispatch, isPending } = useDawaratMutation(action, data, (result) => {
		setSteps("2");
		setDawarat(result);
	});

	const handleInputChange = (field, value) => {
		setFormData((prev) => ({ ...prev, [field]: value }));
	};

	const compressImage = async (file) => {
		const compressed = await imageCompression(file, { maxSizeMB: 1, maxWidthOrHeight: 1920 }).catch(() => null);
		if (compressed) setUploadedImages((prev) => [...prev, compressed]);
	};

	const handleFileUpload = async (event) => {
		event.preventDefault();
		setLoadingImages(true);
		const files = event.target.files;
		for (let i = 0; i < files.length; i++) {
			await compressImage(files[i]);
		}
		setLoadingImages(false);
	};

	const handleRemoveImage = (event, index) => {
		event.preventDefault();
		setUploadedImages((prev) => prev.filter((_, i) => i !== index));
	};

	const convertUrlToFile = async (fileUrl, filename) => {
		try {
			const res = await fetch(`${BASE}/files?url=${fileUrl}`);
			const blob = await res.blob();
			return new File([blob], filename, { type: blob.type });
		} catch {
			return null;
		}
	};

	useEffect(() => {
		fetchLevels({ page: levelPage }).then((res) => {
			setLevels((res.data ?? []).map((item) => ({
				...item,
				label: `${item.education || ""} ${item.year || ""} ${item.specialty || ""}`.trim(),
			})));
			setLastLevelPage(res.last_page ?? 1);
		}).catch(() => { });
		fetchAmphitheaters({ page: amphiPage }).then((res) => {
			setAmphitheaters((res.data ?? []).map((item) => ({
				...item,
				label: `${item.name || ""}: ${item.location || ""}`.trim(),
			})));
			setLastAmphiPage(res.last_page ?? 1);
		}).catch(() => { });
	}, [amphiPage, levelPage]);

	useEffect(() => {
		if (formData.level?.id) {
			fetchTeachers({ level: formData.level, page: teacherPage }).then((res) => {
				setTeachers((res.data ?? []).map((item) => ({ ...item, label: item.user.firstname })));
				setLastTeacherPage(res.last_page ?? 1);
			}).catch(() => { });
		}
	}, [formData.level, teacherPage]);

	useEffect(() => {
		if (action === "edit") {
			setDawarat(data);
			setFormData({
				annex: data.annex ?? "",
				module: data.module ?? "",
				modules: [],
				type: data.type ?? "dawarat",
				capacity: data.capacity ?? "",
				nb_session: data.nb_session ?? "",
				teacher_id: data.teacher_id ?? "",
				amphi: data.amphi ?? null,
				level: data.level ?? {},
				price_per_month: data.price_per_month ?? "",
				percentage: data.percentage ?? 0,
			});
			const initImages = async () => {
				const files = await Promise.all(
					(data.photos ?? []).map((photo) => convertUrlToFile(photo.url, `image-${photo.id}.png`))
				);
				setUploadedImages(files.filter(Boolean));
			};
			initImages();
		}
	}, []);

	return (
		<>
			{steps === "1" ? (
				<form className="p-4 w-full">
					<div className="grid grid-cols-2 w-full gap-4">
						<div className="w-full col-span-2">
							<label className="block uppercase text-foreground font-bold">Amphitheaters</label>
							<div className="my-2">
								<SelectOption
									onChange={(option) => handleInputChange("amphi", option)}
									data={amphitheaters}
									page={amphiPage}
									setPage={setAmphiPage}
									withPagination={true}
									lastPage={lastAmphiPage}
								/>
							</div>
						</div>
						<div className="flex-1">
							<label className="block uppercase text-foreground font-bold">Levels</label>
							<div className="my-2">
								<SelectOption
									onChange={(option) => handleInputChange("level", option)}
									data={levels}
									page={levelPage}
									setPage={setLevelPage}
									withPagination={true}
									lastPage={lastLevelPage}
								/>
							</div>
						</div>
						<div className="flex-1">
							<label className="block uppercase text-foreground font-bold">Teachers</label>
							<div className="my-2">
								<SelectOption
									onChange={(option) => {
										handleInputChange("teacher_id", option.id);
										handleInputChange("percentage", option.percentage);
										handleInputChange("modules", option.modules?.split("|").map((m) => ({ id: m, label: m })));
									}}
									data={teachers}
									page={teacherPage}
									setPage={setTeacherPage}
									withPagination={true}
									lastPage={lastTeacherPage}
								/>
							</div>
						</div>
						<div className="flex-1">
							<label className="block uppercase text-foreground font-bold">Module</label>
							<div className="my-2">
								<SelectOption onChange={(option) => handleInputChange("module", option.id)} data={formData.modules} />
							</div>
						</div>
						<div className="flex-1">
							<label className="block uppercase text-foreground font-bold mb-2">Percentage</label>
							<input
								type="number"
								onWheel={(e) => e.target.blur()}
								className="w-full p-2 text-foreground placeholder-placeholder bg-canvas rounded-lg shadow focus:outline-none focus:ring"
								onChange={(e) => handleInputChange("percentage", e.target.value)}
								value={formData.percentage}
								placeholder="Enter percentage for this group"
							/>
						</div>
					</div>
					<div className="flex flex-row gap-2 w-full my-2">
						<div className="flex-1">
							<label className="block uppercase text-foreground font-bold">Number of Sessions</label>
							<input
								type="number"
								onWheel={(e) => e.target.blur()}
								className="my-2 p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
								onChange={(e) => handleInputChange("nb_session", e.target.value)}
								value={formData.nb_session}
								placeholder="Enter the number of sessions per 1 month"
							/>
						</div>
						<div className="flex-1">
							<label className="block uppercase text-foreground font-bold">Capacity</label>
							<input
								type="number"
								onWheel={(e) => e.target.blur()}
								className="my-2 p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
								onChange={(e) => handleInputChange("capacity", e.target.value)}
								value={formData.capacity}
								placeholder="Enter the maximum capacity of the dawarat"
							/>
						</div>
						<div className="flex-1">
							<label className="block uppercase text-foreground font-bold">Price of Dawarat</label>
							<input
								type="number"
								onWheel={(e) => e.target.blur()}
								className="my-2 p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
								onChange={(e) => handleInputChange("price_per_month", e.target.value)}
								value={formData.price_per_month}
								placeholder="Enter Dawarat's price per 1 month"
							/>
						</div>
					</div>
					<div className="my-2">
						<label className="block uppercase text-foreground font-bold">Upload Photos</label>
						<div className="flex flex-row w-full overflow-auto gap-4">
							<div>
								<label className="text-foreground">
									<div className="w-[200px] h-[120px] rounded-lg border-dashed border-2 border-accent text-foreground flex justify-center items-center hover:cursor-pointer hover:border-primary transition-all duration-200 ease-in-out hover:text-foreground hover:border-solid">
										{loadingImages ? (
											<><Loading width="20px" height="20px" color="black" weight="2px" />Uploading Image</>
										) : (
											<><i className="fa-solid fa-add" />Add Image</>
										)}
									</div>
									<input type="file" multiple accept="image/*" onChange={handleFileUpload} className="hidden" />
								</label>
							</div>
							{uploaded_images.map((image, index) => (
								<div key={index} className="relative min-w-fit">
									<img src={URL.createObjectURL(image)} className="w-[200px] h-[120px] object-cover rounded-lg" alt={`uploaded-image-${index}`} />
									<button
										className="absolute top-0 right-0 rounded-full bg-black/50 text-foreground w-8! h-8 text-danger transition-all duration-200"
										onClick={(e) => handleRemoveImage(e, index)}
									>
										<i className="fa-solid fa-close" />
									</button>
								</div>
							))}
						</div>
					</div>
					<div className="flex justify-center w-full my-4">
						<button
							className="text-foreground w-full px-4 py-2 bg-primary bg-primary font-bold uppercase rounded-lg shadow hover:shadow-md outline-none focus:outline-none ease-linear transition-all duration-150"
							type="button"
							onClick={() => dispatch({
								capacity: formData.capacity,
								module: formData.module,
								teacher_id: formData.teacher_id,
								level_id: formData.level?.id,
								amphi_id: formData.amphi?.id,
								price_per_month: formData.price_per_month,
								nb_session: formData.nb_session,
								type: formData.type,
								annex: formData.annex,
								percentage: formData.percentage,
								uploaded_images,
							})}
							disabled={isPending || loadingImages}
						>
							{isPending && !loadingImages ? <Loading width="20px" height="20px" color="white" weight="2px" /> : ""}
							Next
						</button>
					</div>
				</form>
			) : (
				<div className="w-full p-4">
					<div className="flex justify-center w-full my-4">
						<button
							className="w-full px-4 py-2 text-foreground bg-primary bg-primary font-bold uppercase rounded-lg shadow hover:shadow-md outline-none focus:outline-none ease-linear transition-all duration-150"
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
