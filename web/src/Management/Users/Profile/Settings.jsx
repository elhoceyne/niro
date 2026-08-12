import { useState } from "react";
import QRCode from "react-qr-code";
import { Loading } from "@/Components/Loaders/Loading";
import { useProfile, useChangePassword } from "@/hooks/useProfile.js";
import { useUpdateProfile, useChangePhoto } from "@/hooks/useUsers.js";

export function Settings() {
	const { user, reload } = useProfile();
	const { dispatch: updateDispatch, isPending: updatingProfile } = useUpdateProfile(reload);
	const { dispatch: photoDispatch, isPending: changingPhoto } = useChangePhoto(reload);
	const { dispatch: passwordDispatch, isPending: changingPassword } = useChangePassword(reload);

	const [name, setName] = useState("");
	const [phone_numbers, setPhoneNumbers] = useState("");
	const [gender, setGender] = useState("male");
	const [old_password, setOldPassword] = useState("");
	const [password, setPassword] = useState("");
	const [password_confirmation, setPasswordConfirmation] = useState("");

	return (
		<div className="flex flex-col w-full gap-4 ">
			<div className="flex md:flex-row flex-col-reverse items-center p-4 bg-canvas shadow-lg rounded-lg gap-4 w-full justify-between">
				<div className="flex flex-row gap-4">
					<div className="relative">
						<img className="w-32 aspect-square rounded-lg shadow object-cover cursor-pointer" src={window.localStorage.getItem("profile_picture_url")}></img>
						<div className="w-32 aspect-square rounded-lg bg-black/60 z-10 absolute top-0 flex items-center justify-center">
							{changingPhoto ? <Loading width="40px" height={"40px"} color="white" weight={"4px"}></Loading> : <i className="fa-solid fa-camera text-foreground"></i>}
						</div>
						<input
							type="file"
							accept="image/*"
							onChange={(event) => {
								photoDispatch(event.target.files[0]);
							}}
							disabled={changingPhoto}
							className=" opacity-0 w-32 aspect-square absolute top-0 cursor-pointer z-20"
						/>
					</div>

					<div className="flex flex-col font-light text-foreground ">
						<h5 className=" text-foreground font-medium font-mono capitalize ">{user.firstname}</h5>
						<h6>
							{user.email} / {user.phone_numbers}
						</h6>
						<h6 className="capitalize">{user.role}</h6>
					</div>
				</div>

				<div className="md:w-32 w-full aspect-square ">{user.id ? <QRCode value={user.id} style={{ height: "100%", width: "100%" }} /> : ""}</div>
			</div>
			<div className="p-4 flex flex-col bg-canvas shadow-lg rounded-lg">
				<h4 className=" font-semibold text-foreground">General information</h4>
				<form action="#">
					<div className="flex flex-col gap-6">
						<div className="w-full my-2">
							<label htmlFor="Name" className="block font-medium text-foreground hover:text-muted">
								Name
							</label>
							<input
								type="text"
								name="Name"
								id="Name"
								className="shadow-sm my-2 p-2 bg-canvas  border-accent text-foreground sm: rounded-lg focus:ring-primary-500 focus:border-primary-500 w-full .5 dark:bg-secondary-hover border-accent dark:placeholder-placeholder text-foreground dark:focus:ring-primary-500 dark:focus:border-primary-500"
								placeholder="Name"
								required
								value={name}
								onChange={(event) => { setName(event.target.value); }}
							/>
						</div>
						<div className="w-full my-2">
							<label htmlFor="gender" className=" block font-medium text-foreground hover:text-muted">
								Gender
							</label>
							<select
								className="shadow-sm my-2 p-2 bg-canvas  border-accent text-foreground sm: rounded-lg focus:ring-primary-500 focus:border-primary-500 w-full .5 dark:bg-secondary-hover border-accent dark:placeholder-placeholder text-foreground dark:focus:ring-primary-500 dark:focus:border-primary-500"
								value={gender}
								onChange={(event) => { setGender(event.target.value); }}
							>
								<option value="male">Male</option>
								<option value="female">Female</option>
							</select>
						</div>
						<div className="w-full my-2">
							<label htmlFor="phone_number" className="block font-medium text-foreground hover:text-muted">
								Phone Number
							</label>
							<input
								type="number"
								onWheel={(event) => event.target.blur()}
								name="phone_number"
								id="phone_number"
								className=" my-2 p-2 shadow-sm bg-canvas  border-accent text-foreground sm: rounded-lg focus:ring-primary-500 focus:border-primary-500 w-full .5 dark:bg-secondary-hover border-accent dark:placeholder-placeholder text-foreground dark:focus:ring-primary-500 dark:focus:border-primary-500"
								placeholder="Phone number"
								required
								value={phone_numbers}
								onChange={(event) => { setPhoneNumbers(event.target.value); }}
							/>
						</div>
						<div className="flex w-full items-center justify-center">
							<button
								onClick={(event) => { event.preventDefault(); updateDispatch({ name, phone_numbers, gender }); }}
								disabled={updatingProfile}
								className="px-4 py-2 font-medium text-center text-foreground bg-canvas  border-accent rounded-lg hover:bg-surface focus:ring-4 focus:ring-primary-300 dark:bg-text dark:text-placeholder border-accent dark:hover:text-foreground dark:hover:bg-secondary-hover"
							>
								{updatingProfile ? <Loading width="20px" height={"20px"} color="black" weight={"2px"}></Loading> : ""}
								Submit
							</button>
						</div>
					</div>
				</form>
			</div>
			<div className="p-4 flex flex-col bg-canvas shadow-lg rounded-lg">
				<h4 className=" font-semibold text-foreground">Password information</h4>
				<form>
					<div className="flex flex-col gap-6">
						<div className="w-full my-2">
							<label htmlFor="old_password" className="block font-medium text-foreground hover:text-muted">
								Current password
							</label>
							<input
								type="text"
								name="old_password"
								id="old_password"
								className="shadow-sm my-2 p-2 bg-canvas  border-accent text-foreground sm: rounded-lg focus:ring-primary-500 focus:border-primary-500 w-full .5 dark:bg-secondary-hover border-accent dark:placeholder-placeholder text-foreground dark:focus:ring-primary-500 dark:focus:border-primary-500"
								placeholder="••••••••"
								required
								value={old_password}
								onChange={(event) => { setOldPassword(event.target.value); }}
							/>
						</div>
						<div className="w-full my-2">
							<label htmlFor="password" className="block font-medium text-foreground hover:text-muted">
								New password
							</label>
							<input
								data-popover-target="popover-password"
								data-popover-placement="bottom"
								type="password"
								id="password"
								className="bg-canvas my-2 p-2  border-accent text-foreground rounded-lg focus:ring-primary focus:border-primary w-full .5 dark:bg-secondary-hover border-accent dark:placeholder-placeholder text-foreground dark:focus:ring-primary dark:focus:border-primary"
								placeholder="••••••••"
								required
								value={password}
								onChange={(event) => { setPassword(event.target.value); }}
							/>
						</div>
						<div className="w-full my-2">
							<label htmlFor="password_confirmation" className="block font-medium text-foreground hover:text-muted">
								Confirm password
							</label>
							<input
								type="text"
								name="password_confirmation"
								id="password_confirmation"
								className="shadow-sm my-2 p-2 bg-canvas  border-accent text-foreground sm: rounded-lg focus:ring-primary-500 focus:border-primary-500 w-full .5 dark:bg-secondary-hover border-accent dark:placeholder-placeholder text-foreground dark:focus:ring-primary-500 dark:focus:border-primary-500"
								placeholder="••••••••"
								required
								value={password_confirmation}
								onChange={(event) => { setPasswordConfirmation(event.target.value); }}
							/>
						</div>
						<div className="flex w-full items-center justify-center">
							<button
								onClick={(event) => { event.preventDefault(); passwordDispatch({ old_password, password, password_confirmation }); }}
								disabled={changingPassword}
								className="py-2 px-4 font-medium text-center text-foreground bg-canvas  border-accent rounded-lg hover:bg-surface focus:ring-4 focus:ring-primary-300 dark:bg-text dark:text-placeholder border-accent dark:hover:text-foreground dark:hover:bg-secondary-hover"
							>
								{changingPassword ? <Loading width="20px" height={"20px"} color="black" weight={"2px"}></Loading> : ""}
								Submit
							</button>
						</div>
					</div>
				</form>
			</div>
		</div>
	);
}
