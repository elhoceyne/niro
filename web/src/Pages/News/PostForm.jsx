import { useEffect, useState } from "react";
import imageCompression from "browser-image-compression";
import Loading from "@/Components/Loaders/Loading.jsx";
import { usePostMutation } from "@/hooks/usePosts.js";

const BASE = import.meta.env.VITE_API_URL;

const convertUrlToFile = async (fileUrl, filename) => {
	try {
		const response = await fetch(`${BASE}/files?url=${fileUrl}`);
		const blob = await response.blob();
		return new File([blob], filename, { type: blob.type });
	} catch {
		return null;
	}
};

export function PostForm({ action, data, hide }) {
	const [title, setTitle] = useState("");
	const [content, setContent] = useState("");
	const [uploaded_images, setUploadedImages] = useState([]);
	const [imagesLoading, setImagesLoading] = useState(false);

	const { dispatch, isPending } = usePostMutation(action, data, hide);

	const compressImage = async (file) => {
		await imageCompression(file, { maxSizeMB: 1, maxWidthOrHeight: 1920 })
			.then((compressed) => { setUploadedImages((prev) => [...prev, compressed]); })
			.catch(() => {});
	};

	const handleFileUpload = async (event) => {
		event.preventDefault();
		setImagesLoading(true);
		const files = event.target.files;
		for (let i = 0; i < files.length; i++) {
			await compressImage(files[i]);
		}
		setImagesLoading(false);
	};

	const handleRemoveImage = (event, index) => {
		event.preventDefault();
		setUploadedImages((prev) => prev.filter((_, i) => i !== index));
	};

	useEffect(() => {
		if (action === "edit") {
			setTitle(data.title);
			setContent(data.content);
			Promise.all(
				data.photos.map((photo) => convertUrlToFile(photo.url, `image-${photo.id}.png`))
			).then((files) => setUploadedImages(files.filter(Boolean)));
		}
	}, []);

	return (
		<div className="flex-auto p-4">
			<form>
				<div className="flex flex-wrap">
					<div className="w-full ">
						<div className=" w-full my-2 ">
							<label className="block uppercase text-slate-600 font-bold " htmlFor="grid-password">
								Title
							</label>
							<input
								type="title"
								className=" p-2 placeholder-slate-300 text-slate-600 bg-white rounded-lg shadow focus:outline-none focus:ring w-full my-2 ease-linear transition-all duration-150"
								placeholder="Title"
								onChange={(event) => { setTitle(event.target.value); }}
								value={title}
							/>
						</div>
					</div>
					<div className="w-full ">
						<div className=" w-full my-2 ">
							<label className="block uppercase text-slate-600 font-bold " htmlFor="grid-password">
								Content
							</label>
							<textarea
								className="my-2 p-2 placeholder-slate-300 text-slate-600 bg-white rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150 h-20"
								placeholder="Content"
								onChange={(event) => { setContent(event.target.value); }}
								value={content}
							/>
						</div>
					</div>
				</div>
				<div className=" ">
					<label className="block uppercase text-slate-600 font-bold ">Upload Photos</label>
					<div className="flex flex-row w-full my-2 overflow-auto gap-4">
						<div>
							<label className="text-slate-500 ">
								<div className="w-[200px] h-[120px] rounded-lg border-dashed border-2 border-slate-200px text-slate-500 flex justify-center items-center hover:cursor-pointer hover:border-blue-500 transition-all duration-200 ease-in-out hover:text-blue-500 hover:border-solid">
									{imagesLoading ? (
										<><Loading width="20px" height={"20px"} color="black" weight={"2px"}></Loading>Uploading Image</>
									) : (
										<><i className="fa-solid fa-add "></i>Add Image</>
									)}
								</div>
								<input type="file" multiple accept="image/*" onChange={handleFileUpload} className="hidden" />
							</label>
						</div>
						{uploaded_images.map((image, index) => (
							<div key={index} className="relative min-w-fit ">
								<img src={URL.createObjectURL(image)} className="w-[200px] h-[120px] object-cover rounded-lg " alt={`uploaded-image-${index}`} />
								<button
									className="absolute top-0 right-0 rounded-full bg-black/50 text-white w-8! h-8 hover:text-red-600 transition-all duration-200"
									onClick={(event) => handleRemoveImage(event, index)}
								>
									<i className="fa-solid fa-close"></i>
								</button>
							</div>
						))}
					</div>
				</div>
				<div className="flex justify-center my-4 w-full">
					<button
						className="w-full py-2 px-4 text-white bg-sky-600 active:bg-sky-700 font-bold uppercase rounded-lg shadow hover:shadow-md outline-none focus:outline-none ease-linear transition-all duration-150"
						type="button"
						onClick={() => dispatch({ title, content, uploaded_images })}
						disabled={isPending || imagesLoading}
					>
						{isPending && !imagesLoading ? <Loading width="20px" height={"20px"} color="white" weight={"2px"}></Loading> : ""}
						Save
					</button>
				</div>
			</form>
		</div>
	);
}
