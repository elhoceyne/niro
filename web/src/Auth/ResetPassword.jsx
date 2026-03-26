import React, { useEffect, useRef, useState } from "react";
import axios from "@/config/axios.js";
import Swal from "sweetalert2";
import { Link, useNavigate } from "react-router-dom";
import FooterSmallDark from "@/Components/Footers/FooterSmallDark.jsx";
import ReactCodeInput from "react-code-input";
import Loading from "@/Components/Loaders/Loading.jsx";
import authLogo from "@/assets/img/auth-logo.png";

export default function ResetPassword() {
	const url = import.meta.env.VITE_API_URL_AUTH;
	const [email, setEmail] = useState("");
	const [code, setCode] = useState("");
	const [password, setPassword] = useState("");
	const [password_confirmation, setPasswordConfirmation] = useState("");
	const [action, setActionButton] = useState("Send Now");
	const [loading, setLoading] = useState(false);

	let navigate = useNavigate();

	const reset = () => {
		setLoading(true);
		axios({
			// Endpoint to send files
			url: url + "/password/reset",
			method: "POST",
			data: {
				email,
				password,
				password_confirmation,
				code,
			},
			headers: {
				Accept: "Application/json",
			},
		})
			// Handle the response from backend here
			.then((response) => {
				Swal.fire({
					title: "Password restored success",
					text: "go to login",
					icon: "success",

					iconColor: "#3dc00c",
				}).then(async () => {
					navigate("/login");
				});
			})
			.catch(() => {})
			.finally(() => {
				setLoading(false);
			});
	};

	useEffect(() => {}, []);

	return (
		<div className="flex flex-col bg-linear-to-r min-h-screen from-[rgb(1,42,74)] to-sky-600 w-full h-fit justify-between">
			<div className="flex content-center  justify-center z-50 w-full m-auto p-8">
				<div className="w-full lg:w-1/3 my-24 ">
					<div className="relative flex flex-col break-words w-full  shadow-lg rounded-3xl bg-slate-200 p-6 ">
						<Link to="/" className="absolute w-24 h-24 left-1/2 -translate-x-1/2 -translate-y-2/3 rounded-full bg-white z-50 shadow-lg ">
							<img className="object-contain w-full h-full" src={authLogo} />
						</Link>

						<div className="flex-auto mt-12">
							<div className="text-center ">
								<h6 className="  font-bold">Password Restore Process</h6>
							</div>
							<div className="text-slate-600 text-center ">
								<small>
									Check Your email, we had sent you a code enter it then enter your new password. for more information
									<Link className="text-blue-600 underline" to="/contact.us">
										contact us
									</Link>
									.
								</small>
							</div>
							<form>
								<div className="relative w-full my-2">
									<label className="block uppercase text-slate-600  font-bold " htmlFor="grid-password">
										Code
									</label>

									<div className="flex justify-center my-2">
										<ReactCodeInput
											type="text"
											value={code}
											className="!flex justify-between flex-row"
											fields={6}
											inputStyle={{
												width: "14%",
												height: "40px",
												fontSize: "30px",
												textAlign: "center",
												padding: "5px",
												borderRadius: "10px",
												boxShadow: "0px 1px 3px 0.5px rgba(0,0,0,0.2)",
											}}
											onChange={(pinCode) => {
												setCode(pinCode);
											}}
										/>
									</div>
								</div>
								<div className="relative w-full my-2">
									<label className="block uppercase text-slate-600  font-bold " htmlFor="grid-password">
										Email
									</label>
									<input
										type="email"
										className="my-2 p-3  placeholder-blueGray-300 text-blueGray-600 bg-white rounded-lg  shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
										placeholder="Email"
										onChange={(event) => {
											setEmail(event.target.value);
										}}
									/>
								</div>
								<div className="flex flex-row gap-2 my-2">
									<div className="relative w-1/2 ">
										<label className="block uppercase text-slate-600  font-bold " htmlFor="grid-password">
											Password
										</label>
										<input
											type="password"
											className="my-2 p-3 placeholder-blueGray-300 text-blueGray-600 bg-white rounded-lg  shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
											placeholder="Password"
											onChange={(event) => {
												setPassword(event.target.value);
											}}
										/>
									</div>
									<div className="relative w-1/2">
										<label className="block uppercase text-slate-600  font-bold " htmlFor="grid-password">
											Password Confirm
										</label>
										<input
											type="password"
											className="my-2 p-3  placeholder-blueGray-300 text-blueGray-600 bg-white rounded-lg  shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
											placeholder="Password Confirmation"
											onChange={(event) => {
												setPasswordConfirmation(event.target.value);
											}}
										/>
									</div>
								</div>

								<div className="text-center my-4 ">
									<button
										className="bg-[rgb(10,58,92)] text-white active:bg-slate-600 py-2 font-bold capitalize   rounded-lg shadow hover:shadow-lg outline-none focus:outline-none   w-full ease-linear transition-all duration-150"
										type="button"
										onClick={() => reset()}
										disabled={loading}
									>
										{loading ? <Loading width="20px" height={"20px"} color="white" weight={"2px"}></Loading> : ""}

										{action}
									</button>
								</div>
							</form>
						</div>
						<div className="flex flex-wrap   relative">
							<div className="w-1/2 text-left">
								<Link to="/login" className="text-slate-700">
									<small>Go back to login</small>
								</Link>
							</div>
							<div className="w-1/2 text-right">
								<Link to="/forgot.password" className="text-slate-700">
									<small>resend code</small>
								</Link>
							</div>
						</div>
					</div>
				</div>
			</div>
			<FooterSmallDark />
		</div>
	);
}
