import { useEffect, useState } from "react";
import imageCompression from "browser-image-compression";
import moment from "moment";
import Loading from "@/Components/Loaders/Loading.jsx";
import { useProductMutation } from "@/hooks/useProducts.js";
import { fetchFileBlob } from "@/services/products.js";

export function Form({ action, data, hide }) {
	const [loadingImages, setLoadingImages] = useState(false);
	const [name, setName] = useState("");
	const [description, setDescription] = useState("");
	const [purchase_price, setPurchasePrice] = useState("");
	const [price, setPrice] = useState("");
	const [qte, setQte] = useState("");
	const [purchase_date, setPurchaseDate] = useState("");
	const [level, setLevel] = useState("");
	const [tags, setTags] = useState("");
	const [uploaded_images, setUploadedImages] = useState([]);

	const { dispatch, isPending } = useProductMutation(action, data, hide);

	const compressImage = async (file) => {
		const compressed = await imageCompression(file, { maxSizeMB: 1, maxWidthOrHeight: 1920 }).catch(() => null);
		if (compressed) setUploadedImages((prev) => [...prev, compressed]);
	};

	const convertUrlToFile = async (fileUrl, filename) => {
		try {
			const blob = await fetchFileBlob(fileUrl);
			return new File([blob], filename, { type: blob.type });
		} catch {
			return null;
		}
	};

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
			const initImages = async () => {
				const files = await Promise.all(
					(data.pictures ?? []).map((photo) => convertUrlToFile(photo.url, `image-${photo.id}.png`))
				);
				setUploadedImages(files.filter(Boolean));
			};
			initImages();
		} else {
			setPurchaseDate(moment().format("YYYY-MM-DD"));
		}
	}, []);

	const handleFileUpload = async (e) => {
		e.preventDefault();
		setLoadingImages(true);
		for (const file of Array.from(e.target.files)) {
			await compressImage(file);
		}
		setLoadingImages(false);
	};

	const handleRemoveImage = (e, index) => {
		e.preventDefault();
		setUploadedImages((prev) => prev.filter((_, i) => i !== index));
	};

	const handleSave = () => {
		dispatch({ name, description, purchase_price, price, qte, purchase_date, tags, level, pictures: uploaded_images });
	};

	return (
		<div className="flex-auto w-full p-4">
			<form>
				<div className="w-full grid grid-cols-2 gap-4">
					<div className="w-full col-span-2">
						<label className="block uppercase text-slate-600 font-bold">Name</label>
						<input type="text"
							className="p-2 placeholder-slate-300 text-slate-600 bg-white rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
							placeholder="Name" onChange={(e) => setName(e.target.value)} value={name} />
					</div>
					<div className="w-full">
						<label className="block uppercase text-slate-600 font-bold">Purchase price</label>
						<input type="number" onWheel={(e) => e.target.blur()}
							className="p-2 placeholder-slate-300 text-slate-600 bg-white rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
							placeholder="Purchase price" onChange={(e) => setPurchasePrice(e.target.value)} value={purchase_price} />
					</div>
					<div className="w-full">
						<label className="block uppercase text-slate-600 font-bold">Purchase Date</label>
						<input type="date"
							className="p-2 placeholder-slate-300 text-slate-600 bg-white rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
							onChange={(e) => setPurchaseDate(e.target.value)} value={purchase_date} />
					</div>
					<div className="w-full">
						<label className="block uppercase text-slate-600 font-bold">Price</label>
						<input type="number" onWheel={(e) => e.target.blur()}
							className="p-2 placeholder-slate-300 text-slate-600 bg-white rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
							placeholder="Price" onChange={(e) => setPrice(e.target.value)} value={price} />
					</div>
					<div className="w-full">
						<label className="block uppercase text-slate-600 font-bold">Quantity</label>
						<input type="number" onWheel={(e) => e.target.blur()}
							className="p-2 placeholder-slate-300 text-slate-600 bg-white rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
							placeholder="Quantity" onChange={(e) => setQte(e.target.value)} value={qte} />
					</div>
					<div className="w-full">
						<label className="block uppercase text-slate-600 font-bold">Level</label>
						<input type="text"
							className="p-2 placeholder-slate-300 text-slate-600 bg-white rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
							placeholder="Level" onChange={(e) => setLevel(e.target.value)} value={level} />
					</div>
					<div className="w-full">
						<label className="block uppercase text-slate-600 font-bold">Categories</label>
						<input type="text"
							className="p-2 placeholder-slate-300 text-slate-600 bg-white rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
							placeholder="Categories separated by -" onChange={(e) => setTags(e.target.value)} value={tags} />
					</div>
					<div className="w-full col-span-2">
						<label className="block uppercase text-slate-600 font-bold">Description</label>
						<textarea
							className="p-2 placeholder-slate-300 text-slate-600 bg-white rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150 h-20"
							placeholder="Description" onChange={(e) => setDescription(e.target.value)} value={description} />
					</div>
				</div>
				<div className="my-2">
					<label className="block uppercase text-slate-600 font-bold">Upload Photos</label>
					<div className="flex flex-row gap-4 w-full overflow-auto">
						<div>
							<label className="text-slate-500">
								<div className="w-[200px] h-[120px] rounded-lg border-dashed border-2 border-slate-200 text-slate-500 flex justify-center items-center hover:cursor-pointer hover:border-blue-500 transition-all duration-200 ease-in-out hover:text-blue-500 hover:border-solid">
									{loadingImages ? (
										<><Loading width="20px" height="20px" color="black" weight="2px" /> Uploading Image</>
									) : (
										<><i className="fa-solid fa-add" /> Add Image</>
									)}
								</div>
								<input type="file" multiple accept="image/*" onChange={handleFileUpload} className="hidden" />
							</label>
						</div>
						{uploaded_images.map((image, index) => (
							<div key={index} className="relative min-w-fit">
								<img src={URL.createObjectURL(image)} className="w-[200px] h-[120px] object-cover rounded-lg" alt={`uploaded-image-${index}`} />
								<button
									className="absolute top-0 right-0 rounded-full bg-black/50 text-white w-8 h-8 hover:text-red-600 transition-all duration-200"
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
						className="py-2 px-4 w-full text-white bg-sky-600 active:bg-sky-700 font-bold uppercase rounded-lg shadow hover:shadow-md outline-none focus:outline-none ease-linear transition-all duration-150"
						type="button" disabled={isPending || loadingImages} onClick={handleSave}>
						{isPending && !loadingImages ? <Loading width="20px" height="20px" color="white" weight="2px" /> : "Save"}
					</button>
				</div>
			</form>
		</div>
	);
}
