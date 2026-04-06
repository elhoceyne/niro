import { useNavigate } from "react-router-dom";
import { Link } from "react-router-dom";
import moment from "moment/moment";
import { postsAtom, usePosts, useDeletePost } from "@/hooks/usePosts.js";
import { useAtom } from "jotai";

const BASE = import.meta.env.VITE_API_URL;
const user_id = window.localStorage.getItem("user_id");

export function Post() {
	const navigate = useNavigate();

	usePosts();
	const [posts] = useAtom(postsAtom);
	const { optimisticPosts, deletePost } = useDeletePost();

	return (
		<>
			{optimisticPosts.map((post, id) => {
				const imgUrl = `${BASE}/files?url=${post.user.profile_picture.url}`;

				return (
					<div key={id} className={" flex flex-col break-words w-full shadow-lg rounded-lg bg-white "}>
						<div className="flex flex-row justify-between">
							<div
								onClick={(event) => { event.preventDefault(); navigate("/posts/" + post.id); }}
								className=" font-bold font-mono cursor-pointer"
							>
								{post.title}
							</div>
							<div>
								{user_id == post.user_id && (
									<>
										<Link
											className="bg-blue-500 text-white active:bg-indigo-600 font-bold uppercase rounded-lg outline-none focus:outline-none ease-linear transition-all duration-150 hover:text-slate-700"
											role={"button"}
											onClick={(event) => { event.preventDefault(); }}
										>
											<i className="fa-solid fa-edit"></i>
										</Link>
										<Link
											className="bg-blue-500 text-white active:bg-indigo-600 font-bold uppercase rounded-lg outline-none focus:outline-none ease-linear transition-all duration-150 hover:text-red-600"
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
						<div className="w-full flex flex-row overflow-auto ">
							{post.photos.map((photo, index) => (
								<div key={index} className="relative min-w-fit ">
									<img className="w-[200px] h-[120px] object-cover rounded-lg shadow-lg" src={`${BASE}/files?url=${photo.url}`}></img>
								</div>
							))}
						</div>
						<hr className=" w-full" />
						<div className="mt-5 flex flex-row ">
							<img className=" w-12 h-12 rounded-full " src={imgUrl}></img>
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
