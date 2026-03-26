import React, { useEffect, useState } from "react";
import axios from "@/config/axios.js";
import Swal from "sweetalert2";
import { Link, useNavigate } from "react-router-dom";
import PostForm from "./PostForm.jsx";
import moment from "moment/moment";
import { toast } from "react-toastify";

// components

export default function Post() {
	const [posts, setPosts] = useState([]);
	const token = window.localStorage.getItem("token");
	const auth_api_url = import.meta.env.VITE_API_URL_AUTH;
	const user_id = window.localStorage.getItem("user_id");

	const navigate = useNavigate();

	const [form, setForm] = useState(false);
	const [post, setPost] = useState({});
	const [method, setMethod] = useState("add");

	const showForm = (action, data) => {
		setMethod(action);
		setPost(data);
		setForm(true);
	};
	const hide = () => {
		setForm(false);
	};
	const destroy = (id) => {
		axios({
			// Endpoint to send files
			url: auth_api_url + "/posts/" + id,
			method: "delete",
			headers: {
				Accept: "Application/json",
				Authorization: "Bearer " + token,
			},
		})
			// Handle the response from backend here
			.then((response) => {
				toast.success("Post deleted successful", {
					position: "top-center",
					autoClose: 3000,
					hideProgressBar: true,
					closeOnClick: true,
					pauseOnHover: true,
					draggable: true,
					progress: undefined,
					theme: "light",
				});
				getPosts();
			})
			.catch(() => {});
	};

	const getPosts = async () => {
		let options = {
			method: "get",
			url: auth_api_url + "/posts",
			headers: {
				Authorization: "Bearer " + token,
				Accept: "Application/json",
			},
		};
		axios(options)
			.then((response) => {
				setPosts(response.data);
			})
			.catch(() => {});
	};
	useEffect(() => {
		if (token) {
			getPosts();
		}
	}, []);
	return (
		<>
			{posts.map((post, id) => {
				const imgUrl = `${auth_api_url}/files?url=${post.user.profile_picture.url}`;

				return (
					<div className={" flex flex-col break-words w-full shadow-lg rounded-lg bg-white "}>
						<div className="flex flex-row justify-between">
							<div
								onClick={(event) => {
									event.preventDefault();
									navigate("/posts/" + post.id);
								}}
								className=" font-bold font-mono cursor-pointer"
							>
								{post.title}
							</div>
							<div>
								{user_id == post.user_id ? (
									<>
										<Link
											className="bg-blue-500 text-white active:bg-indigo-600 font-bold uppercase rounded-lg outline-none focus:outline-none ease-linear transition-all duration-150 hover:text-slate-700"
											role={"button"}
											onClick={(event) => {
												event.preventDefault();
												showForm("edit", post);
											}}
										>
											<i class="fa-solid fa-edit"></i>
										</Link>
										<Link
											className="bg-blue-500 text-white active:bg-indigo-600 font-bold uppercase rounded-lg outline-none focus:outline-none ease-linear transition-all duration-150 hover:text-red-600"
											role={"button"}
											onClick={(event) => {
												event.preventDefault();
												destroy(post.id);
											}}
										>
											<i class="fa-solid fa-trash"></i>
										</Link>
									</>
								) : (
									""
								)}
							</div>
						</div>
						<div>{post.content}</div>
						<div className="w-full flex flex-row overflow-auto ">
							{post.photos.map((photo, index) => {
								const imgUrl = `${auth_api_url}/files?url=${photo.url}`;

								return (
									<div key={index} className="relative min-w-fit ">
										<img className="w-[200px] h-[120px] object-cover rounded-lg shadow-lg" src={imgUrl}></img>
									</div>
								);
							})}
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
