import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { PostForm } from "./PostForm.jsx";
import moment from "moment/moment";
import FormModal from "@/Components/Dropdowns/FormModal.jsx";
import { postsAtom, usePosts, useDeletePost } from "@/hooks/usePosts.js";
import { useAtom } from "jotai";

const BASE = import.meta.env.VITE_API_URL;
const user_id = window.localStorage.getItem("user_id");

export function Posts() {
	const navigate = useNavigate();
	const [form, setForm] = useState(false);
	const [post, setPost] = useState({});
	const [method, setMethod] = useState("add");

	usePosts();
	const [posts] = useAtom(postsAtom);
	const { optimisticPosts, deletePost } = useDeletePost();

	const showForm = (action, data) => { setMethod(action); setPost(data); setForm(true); };
	const hide = () => setForm(false);

	return (
		<>
			{form && (
				<FormModal hide={hide} title={"Level Form"}>
					<PostForm action={method} data={post} hide={hide}></PostForm>
				</FormModal>
			)}
			<div className="flex flex-row justify-between items-center ">
				<h4 className=" font-bold">Latest News</h4>
				<Link
					className="bg-blue-500 px-4 py-2 text-white flex w-fit items-center gap-2 justify-center rounded-lg hover:bg-sky-900 ease-linear transition-all duration-150"
					role={"button"}
					onClick={(event) => { event.preventDefault(); showForm("add"); }}
				>
					<i className="fa-solid fa-plus"></i>
					<span>Create new post</span>
				</Link>
			</div>
			{optimisticPosts.map((post, id) => {
				const imgUrl = post.user?.profile_picture?.url ? `${BASE}/files?url=${post.user.profile_picture.url}` : null;

				return (
					<div key={id} className={" flex flex-col gap-4 w-full shadow-lg rounded-lg bg-white p-4 my-4"}>
						<div className="flex flex-row justify-between gap-4">
							<div
								onClick={(event) => { event.preventDefault(); navigate("/posts/" + post.id); }}
								className=" font-bold font-mono cursor-pointer"
							>
								{post.title}
							</div>
							<div className="flex gap-4 flex-row">
								{user_id == post.user_id && (
									<>
										<Link
											className="bg-blue-500 p-2 text-white active:bg-indigo-600 font-bold uppercase rounded-lg outline-none focus:outline-none ease-linear transition-all duration-150 hover:text-slate-700"
											role={"button"}
											onClick={(event) => { event.preventDefault(); showForm("edit", post); }}
										>
											<i className="fa-solid fa-edit"></i>
										</Link>
										<Link
											className="bg-blue-500 p-2 text-white active:bg-indigo-600 font-bold uppercase rounded-lg outline-none focus:outline-none ease-linear transition-all duration-150 hover:text-red-600"
											role={"button"}
											onClick={(event) => { event.preventDefault(); deletePost(post.id); }}
										>
											<i className="fa-solid fa-trash"></i>
										</Link>
									</>
								)}
							</div>
						</div>
						<div>{post.content}</div>
						<div className="w-full flex flex-row overflow-auto gap-4 p-4">
							{post.photos.map((photo, index) => (
								<div key={index} className="relative min-w-fit ">
									<img className="w-[200px] h-[120px] object-cover rounded-lg shadow-lg" src={`${BASE}/files?url=${photo.url}`}></img>
								</div>
							))}
						</div>
						<hr className=" w-full" />
						<div className="mt-5 flex flex-row gap-4 items-end">
							{imgUrl && <img className=" w-20 h-20 rounded-full " src={imgUrl}></img>}
							<div>
								<div className="font-bold">{post.user.firstname}</div>
								<div>{moment(post.updated_at).format("Do-MM-YYYY LT")}</div>
							</div>
						</div>
					</div>
				);
			})}
		</>
	);
}
