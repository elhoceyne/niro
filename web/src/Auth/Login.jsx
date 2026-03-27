import { useEffect, useState } from "react";
import axios from "@/config/axios.js";
import { useAtom } from "jotai";
import { urlAtom } from "@/atoms.js";
import { Link, useNavigate } from "react-router-dom";
import FooterSmallDark from "@/Components/Footers/FooterSmallDark.jsx";
import Loading from "@/Components/Loaders/Loading.jsx";
import { userAtom } from "@/Components/Atoms/AuthAtoms.jsx";
import authLogo from "@/assets/img/auth-logo.png";

export default function Login() {
	const [url,] = useAtom(urlAtom);
	const [_, setUser] = useAtom(userAtom);

	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [location, setLocation] = useState("unknown");
	const [userAgent, setUserAgent] = useState("");
	const [loading, setLoading] = useState(false);

	const token = window.localStorage.getItem("token");

	let navigate = useNavigate();

	const login = () => {
		let data = {
			email,
			password,
			location,
			userAgent,
		};
		axios({
			// Endpoint to send files
			url: url + "/login",
			method: "POST",
			headers: {
				Accept: "Application/json",
				"Access-Control-Allow-Origin": "*",
			},

			// Attaching the form data
			data: data,
		})
			// Handle the response from backend here
			.then((response) => {
				const imgUrl = `${auth_api_url}/files?url=${response?.data?.profile_picture?.url}`;

				window.localStorage.setItem("profile_picture_url", imgUrl);
				window.localStorage.setItem("token", response?.data?.token);
				window.localStorage.setItem("user_id", response?.data?.id);
				window.localStorage.setItem("role", response?.data?.role);
				window.localStorage.setItem("access_token_id", response?.data?.access_token_id);
				setUser(response.data);

				navigate("/dashboard");
			})
			.catch(() => {})
			.finally(() => {
				setLoading(false);
			});
	};

	useEffect(() => {
		var options;
		setUserAgent(navigator.userAgent);
		if ("geolocation" in navigator) {
			navigator.geolocation.getCurrentPosition(
				async (position) => {
					options = {
						method: "GET",
						url:
							"https://maps.googleapis.com/maps/api/geocode/json?latlng=" +
							position.coords.latitude +
							"," +
							position.coords.longitude +
							"&key=" +
							import.meta.env.VITE_GOOGLE_API_KEY_GEOLOCATION,
					};
					await fetch(options)
						.then((response) => {
							console.log(response);
						})
						.catch(() => {
							setLocation("unknown");
						});
				},

				() => {
					setLocation("unknown");
				}
			);
		} else {
			setLocation("unknown");
		}
	}, []);
	const auth_api_url = import.meta.env.VITE_API_URL;
	

	useEffect(() => {
		const verifyToken = () => {
		if (token) {
			fetch(auth_api_url + "/verify-token", {
				headers: {
					Accept: "Application/json",
					Authorization: `Bearer ${token}`,
				},
			})
				.then(() => {
					navigate("/dashboard");
				})
				.catch(() => {
					window.localStorage.clear();
					window.sessionStorage.clear();
				});
		}
	};
		verifyToken();
	}, [auth_api_url, navigate, token]);
	return (
		<>
			<div className="flex flex-col bg-linear-to-r min-h-screen from-[rgb(1,42,74)] to-sky-600 w-full h-fit justify-between">
				<div className="flex content-center  justify-center z-50 m-auto p-8 w-full ">
					<div className="w-full lg:w-1/2 xl:1/3 my-24">
						<div className="relative flex flex-col wrap-break-word w-full  shadow-lg rounded-3xl bg-slate-200 p-6">
							<Link to="/" className="absolute w-24 h-24 left-1/2 -translate-x-1/2 -translate-y-2/3 rounded-full bg-white z-50 shadow-lg ">
								<img className="object-contain w-full h-full" src={authLogo} />
							</Link>
							<div className="flex-auto mt-12">
								<div className="flex flex-row items-center justify-center gap-4">
									<Link to={"/login"} className="text-slate-900 bg-slate-300 rounded-full  px-6 py-2 bold font-semibold">
										Login
									</Link>
									<Link to={"/register"} className="text-slate-900 bg-white rounded-full px-6 py-2   bold hover:shadow-lg transition-all duration-300 ease-in-out font-semibold">
										Sign Up
									</Link>
								</div>
								<form>
									<div className="relative w-full my-2 ">
										<label className="block capitalize text-blueGray-600  font-bold " htmlFor="grid-password">
											Email
										</label>
										<input
											type="email"
											className="my-2 p-3   placeholder-blueGray-300 text-blueGray-600 bg-white rounded-lg  shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
											placeholder="Email"
											onChange={(event) => {
												setEmail(event.target.value);
											}}
										/>
									</div>

									<div className="relative w-full my-2 ">
										<label className="block capitalize text-blueGray-600 font-bold " htmlFor="grid-password">
											Password
										</label>
										<input
											type="password"
											className="my-2 p-3  placeholder-blueGray-300 text-slate-600 bg-white rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
											placeholder="Password"
											onChange={(event) => {
												setPassword(event.target.value);
											}}
										/>
										<div className="flex flex-wrap relative w-full">
											<Link to={"/forgot.password"} className="text-slate-600">
												<small>Forgot password?</small>
											</Link>
										</div>
									</div>

									<div className="text-center my-4">
										<button
											className="bg-[rgb(10,58,92)] text-white active:bg-slate-600  font-bold capitalize  py-2 rounded-lg shadow hover:shadow-lg outline-none focus:outline-none   w-full align-middle flex justify-center"
											type="submit"
											onClick={(event) => {
												event.preventDefault();
												setLoading(true);
												login();
											}}
											disabled={loading}
										>
											{loading ? <Loading width="20px" height={"20px"} color="white" weight={"2px"}></Loading> : ""}
											Sign In
										</button>
									</div>
								</form>


							</div>
						</div>
					</div>
				</div>
				<FooterSmallDark />
			</div>
		</>
	);
}
