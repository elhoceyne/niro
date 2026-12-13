import { useState } from "react";
import { useNavigate } from "react-router-dom";
import moment from "moment/moment";
import { FormModal } from "@/Components/Dropdowns/FormModal";
import { CardGridSkeleton, SafeBoundary } from "@/Components/Resilience";
import { usePosts, useDeletePost } from "@/hooks/usePosts.js";
import { getFileUrl } from "@/services/files.js";
import { PostForm } from "./PostForm";

export function Posts() {
	const navigate = useNavigate();
	const [form, setForm] = useState(false);
	const [post, setPost] = useState({});
	const [method, setMethod] = useState("add");
	const user_id = window.localStorage.getItem("user_id");

	const { isLoading, reload } = usePosts();
	const { optimisticPosts, deletePost, deletingId } = useDeletePost();

	const showForm = (action, data = {}) => {
		setMethod(action);
		setPost(data);
		setForm(true);
	};
	const hide = () => setForm(false);

	return (
		<>
			{form && (
				<FormModal hide={hide} title="Post Form">
					<PostForm action={method} data={post} hide={hide} />
				</FormModal>
			)}
			<div className="flex flex-row justify-between items-center">
				<h4 className="font-bold">Latest News</h4>
				<button
					type="button"
					className="bg-primary px-4 py-2 text-foreground flex w-fit items-center gap-2 justify-center rounded-lg ease-linear transition-all duration-150"
					onClick={() => showForm("add", {})}
				>
					<i className="fa-solid fa-plus" />
					<span>Create new post</span>
				</button>
			</div>
			<SafeBoundary title="Unable to display news posts" onReset={reload}>
				{isLoading ? (
					<div className="my-4">
						<CardGridSkeleton count={6} />
					</div>
				) : (
					optimisticPosts.map((item) => {
						const imgUrl = item.user?.profile_picture?.url
							? getFileUrl(item.user.profile_picture.url)
							: null;

						return (
							<div key={item.id} className="flex flex-col gap-4 w-full shadow-lg rounded-lg bg-canvas p-4 my-4">
								<div className="flex flex-row justify-between gap-4">
									<div
										onClick={() => navigate("/posts/" + item.id)}
										className="font-bold font-mono cursor-pointer"
									>
										{item.title}
									</div>
									<div className="flex gap-4 flex-row">
										{user_id == item.user_id && (
											<>
												<button
													type="button"
													className="bg-primary p-2 text-foreground active:bg-secondary font-bold uppercase rounded-lg outline-none focus:outline-none ease-linear transition-all duration-150"
													onClick={() => showForm("edit", item)}
												>
													<i className="fa-solid fa-edit" />
												</button>
												<button
													type="button"
													disabled={deletingId === item.id}
													className="bg-primary p-2 text-danger active:bg-secondary font-bold uppercase rounded-lg outline-none focus:outline-none ease-linear transition-all duration-150 disabled:opacity-50"
													onClick={() => deletePost(item.id)}
												>
													<i className="fa-solid fa-trash" />
												</button>
											</>
										)}
									</div>
								</div>
								<div>{item.content}</div>
								<div className="w-full flex flex-row overflow-auto gap-4 p-4">
									{(item.photos ?? []).map((photo, index) => (
										<div key={photo.id ?? index} className="relative min-w-fit">
											<img
												className="w-[200px] h-[120px] object-cover rounded-lg shadow-lg"
												src={getFileUrl(photo.url)}
												alt={item.title || `Post photo ${index + 1}`}
											/>
										</div>
									))}
								</div>
								<hr className="w-full" />
								<div className="mt-5 flex flex-row gap-4 items-end">
									{imgUrl && (
										<img
											className="w-20 h-20 rounded-full object-cover"
											src={imgUrl}
											alt={item.user?.firstname || "Author"}
										/>
									)}
									<div>
										<div className="font-bold">{item.user?.firstname}</div>
										<div>{moment(item.updated_at).format("Do-MM-YYYY LT")}</div>
									</div>
								</div>
							</div>
						);
					})
				)}
			</SafeBoundary>
		</>
	);
}
