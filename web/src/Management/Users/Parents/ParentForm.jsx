import { useEffect, useState } from "react";
import { Loading } from "@/Components/Loaders/Loading";
import { useParentMutation } from "@/hooks/useParents.js";

export function ParentForm({ action, data, hide }) {
	const [email, setEmail] = useState("");
	const [firstName, setFirstName] = useState("");
	const [lastName, setLastName] = useState("");
	const [birthdate, setBirthdate] = useState("");
	const [birthplace, setBirthplace] = useState("");
	const [address, setAddress] = useState("");
	const [gender, setGender] = useState("male");
	const [phone_numbers, setPhoneNumbers] = useState("");

	const { dispatch, isPending } = useParentMutation(action, data, hide);

	function generateEmail(event) {
		event.preventDefault();
		var formattedName = lastName.toLowerCase().replace(/\s/g, "") + firstName.toLowerCase().replace(/\s/g, "");
		var randomNumber = Math.floor(Math.random() * 9000) + 1000;
		setEmail(formattedName + randomNumber + "@numidia.com");
	}

	useEffect(() => {
		if (action === "edit") {
			setEmail(data.user?.email ?? "");
			setFirstName(data.user?.firstname ?? "");
			setLastName(data.user?.lastname ?? "");
			setBirthdate(data.user?.birthdate ?? "");
			setBirthplace(data.user?.birthplace ?? "");
			setAddress(data.user?.address ?? "");
			setPhoneNumbers(data.user?.phone_numbers ?? "");
			setGender(data.user?.gender ?? "male");
		}
	}, []);

	return (
		<form>
			<div className="flex flex-wrap gap-4">
				<div className="flex-1  ">
					<label className="block uppercase text-foreground font-bold " htmlFor="grid-password">
						Last Name
					</label>
					<input
						type="text"
						className="my-2 p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
						placeholder="Last Name"
						onChange={(event) => setLastName(event.target.value)}
						value={lastName}
					/>
				</div>
				<div className=" flex-1 ">
					<label className="block uppercase text-foreground font-bold " htmlFor="grid-password">
						First Name
					</label>
					<input
						type="text"
						className="my-2 p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
						placeholder="First Name"
						onChange={(event) => setFirstName(event.target.value)}
						value={firstName}
					/>
				</div>
				<div className="flex-1  ">
					<label className="block uppercase text-foreground font-bold " htmlFor="grid-password">
						Birthdate
					</label>
					<input
						type="date"
						className="my-2 p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
						onChange={(event) => setBirthdate(event.target.value)}
						value={birthdate}
					/>
				</div>
				<div className="flex-1  ">
					<label className="block uppercase text-foreground font-bold " htmlFor="grid-password">
						Birthplace
					</label>
					<input
						type="text"
						className="my-2 p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
						placeholder="Birthplace"
						onChange={(event) => setBirthplace(event.target.value)}
						value={birthplace}
					/>
				</div>
				<div className="flex-1  ">
					<label className="block uppercase text-foreground font-bold " htmlFor="grid-password">
						Address
					</label>
					<input
						type="text"
						className="my-2 p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
						placeholder="Address"
						onChange={(event) => setAddress(event.target.value)}
						value={address}
					/>
				</div>

				<div className=" w-full">
					<label className="block uppercase text-foreground font-bold " htmlFor="grid-password">
						Gender
					</label>
					<select
						className="my-2 p-2 placeholder-primaryGray-300 text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
						default="male"
						onChange={(event) => setGender(event.target.value)}
					>
						<option value="male">Male</option>
						<option value="female">Female</option>
					</select>
				</div>
				<div className=" w-full">
					<label className="block uppercase text-foreground font-bold " htmlFor="grid-password">
						Phone Number
					</label>
					<input
						type="number"
						className="my-2 p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
						placeholder="Phone Number"
						onChange={(event) => setPhoneNumber(event.target.value)}
						onWheel={(event) => event.target.blur()}
					/>
				</div>

				<div className=" w-full">
					<label className="block uppercase text-foreground font-bold " htmlFor="grid-password">
						Email address
					</label>
					<div className="flex my-2 gap-4">
						<input
							type="email"
							className=" p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
							placeholder="Email"
							onChange={(event) => setEmail(event.target.value)}
							value={email}
						/>
						<button className="bg-canvas rounded-lg shadow p-2 flex items-center justify-center" onClick={generateEmail}>
							<i className="fa-solid fa-gear"></i>{" "}
						</button>
					</div>
				</div>
			</div>
			<div className="flex justify-center w-full my-4">
				<button
					className=" text-foreground w-full py-2 px-4 bg-primary bg-primary font-bold uppercase rounded-lg shadow hover:shadow-md outline-none focus:outline-none ease-linear transition-all duration-150"
					type="button"
					onClick={() => dispatch({ email, firstname: firstName, lastname: lastName, address, birthdate, birthplace, phone_numbers, gender })}
					disabled={isPending}
				>
					{isPending ? <Loading width="20px" height={"20px"} color="white" weight={"2px"}></Loading> : ""}
					Save
				</button>
			</div>
		</form>
	);
}
