import { useActionState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Swal from "sweetalert2";
import { FooterSmallDark } from "@/Components/Footers/FooterSmallDark";
import logo from "@/assets/img/auth-logo.png";
import { sendContact } from "@/services/contacts.js";

export function ContactUs() {
	const navigate = useNavigate();

	const [state, dispatch, isPending] = useActionState(async (prev, formData) => {
		try {
			await sendContact({
				email: formData.get("email"),
				name: formData.get("firstname") + " " + formData.get("lastname"),
				message: formData.get("message"),
				phone_number: formData.get("phone_number"),
			});
			await Swal.fire({
				title: "You message sent successfully",
				text: "will check on you ASAP",
				icon: "success",
				iconColor: "#3dc00c",
			});
			navigate("/");
			return { success: true };
		} catch {
			return { error: true };
		}
	}, null);

	return (
		<div className="flex flex-col bg-linear-to-r min-h-screen from-[rgb(1,42,74)] to-primary-hover w-full h-fit justify-between">
			<div className="flex content-center  justify-center z-50 w-full p-8 m-auto">
				<div className="w-full lg:w-1/3  my-24">
					<div className="relative flex flex-col break-words w-full  shadow-lg rounded-3xl bg-accent p-6 ">
						<Link to="/" className="absolute w-24 h-24 left-1/2 -translate-x-1/2 -translate-y-2/3 rounded-full bg-canvas z-50 shadow-lg ">
							<img className="object-contain w-full h-full" src={logo} />
						</Link>

						<div className="flex-auto mt-12">
							<form action={dispatch}>
								<div className="transition-all">
									<div className="relative w-full flex flex-row gap-2 my-2">
										<div className=" w-1/2 ">
											<label className="block capitalize text-infoGray-600  font-bold ">First Name</label>
											<input
												name="firstname"
												type="text"
												className="my-2 p-3   placeholder-primaryGray-300 text-foreground bg-canvas rounded-lg  shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
												placeholder="firstname"
											/>
										</div>
										<div className=" w-1/2">
											<label className="block capitalize text-infoGray-600  font-bold ">Family Name</label>
											<input
												name="lastname"
												type="text"
												className="p-3 my-2   placeholder-primaryGray-300 text-foreground bg-canvas rounded-lg  shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
												placeholder="Lastname"
											/>
										</div>
									</div>
									<div className="relative w-full flex flex-col gap-2 my-2">
										<label className="block capitalize text-infoGray-600  font-bold ">Phone Number</label>
										<input
											name="phone_number"
											type="number"
											onWheel={(event) => event.target.blur()}
											className="my-2 p-3  placeholder-primaryGray-300 text-foreground bg-canvas rounded-lg  shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
											placeholder="Phone Number"
										/>
									</div>
									<div className="relative w-full flex flex-col gap-2 my-2">
										<label className="block capitalize text-infoGray-600  font-bold ">Email</label>
										<input
											name="email"
											type="email"
											className="my-2 p-3  placeholder-primaryGray-300 text-foreground bg-canvas rounded-lg  shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
											placeholder="Email"
										/>
									</div>
									<div className="relative w-full flex flex-col gap-2 my-2">
										<label className="block capitalize text-infoGray-600  font-bold ">Message</label>
										<textarea
											name="message"
											className="p-3 my-2   placeholder-primaryGray-300 text-foreground bg-canvas rounded-lg  shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
											placeholder="Message"
										/>
									</div>
									<div className="text-center  my-4 ">
										<button
											className="bg-[rgb(10,58,92)] flex items-center justify-center w-full text-foreground active:bg-secondary-hover  font-bold capitalize py-2 gap-2  rounded-lg shadow hover:shadow-lg outline-none focus:outline-none  ease-linear transition-all duration-150"
											type="submit"
											disabled={isPending}
										>
											Send
										</button>
									</div>
								</div>
							</form>
						</div>
					</div>
				</div>
			</div>
			<FooterSmallDark />
		</div>
	);
}
