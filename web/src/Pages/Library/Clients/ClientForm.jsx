import { useEffect, useState } from "react";
import { Loading } from "@/Components/Loaders/Loading";
import { useClientMutation } from "@/hooks/useClients.js";

export function ClientForm({ action, data, hide }) {
	const [name, setName] = useState("");
	const [firstName, setFirstName] = useState("");
	const [lastName, setLastName] = useState("");
	const [email, setEmail] = useState("");
	const [gender, setGender] = useState("male");
	const [phone_numbers, setPhones] = useState("");
	const [city, setCity] = useState("");
	const [wilaya, setWilaya] = useState("");

	const { dispatch, isPending } = useClientMutation(action, data, hide);

	useEffect(() => {
		if (action === "edit" && data) {
			setName(data.name ?? "");
			setGender(data.gender ?? "male");
			setPhones(data.phone_numbers ?? "");
			setEmail(data.email ?? "");
			setWilaya(data.address?.wilaya ?? "");
			setCity(data.address?.city ?? "");
		}
	}, []);

	const generateEmail = (e) => {
		e.preventDefault();
		const formatted = lastName.toLowerCase().replace(/\s/g, "") + firstName.toLowerCase().replace(/\s/g, "");
		const rand = Math.floor(Math.random() * 9000) + 1000;
		setEmail(formatted + rand + "@numidia.com");
	};

	const handleSave = () => {
		dispatch({
			email,
			name: action === "add" ? lastName + " " + firstName : name,
			phone_numbers,
			gender,
			city,
			wilaya,
		});
	};

	return (
		<form className="w-fit">
			<div className="w-full flex flex-row flex-wrap gap-4 justify-center">
				{action === "edit" ? (
					<div className="w-full">
						<label className="block uppercase text-foreground font-bold">Name</label>
						<input
							type="text"
							className="my-2 p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
							placeholder="Full Name"
							onChange={(e) => setName(e.target.value)}
							value={name}
						/>
					</div>
				) : (
					<>
						<div className="flex-1">
							<label className="block uppercase text-foreground font-bold">Last Name</label>
							<input
								type="text"
								className="my-2 p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
								placeholder="Last Name"
								onChange={(e) => setLastName(e.target.value)}
								value={lastName}
							/>
						</div>
						<div className="flex-1">
							<label className="block uppercase text-foreground font-bold">First Name</label>
							<input
								type="text"
								className="my-2 p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
								placeholder="First Name"
								onChange={(e) => setFirstName(e.target.value)}
								value={firstName}
							/>
						</div>
					</>
				)}
				<div className="w-full">
					<label className="block uppercase text-foreground font-bold">Phone Number</label>
					<input
						type="number"
						onWheel={(e) => e.target.blur()}
						className="my-2 p-3 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
						placeholder="Phone number"
						onChange={(e) => setPhones(e.target.value)}
					/>
				</div>
				<div className="w-full">
					<label className="block uppercase text-foreground font-bold">Email address</label>
					<div className="flex my-2 gap-4">
						<input
							type="email"
							className="p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
							placeholder="Email"
							onChange={(e) => setEmail(e.target.value)}
							value={email}
						/>
						<button className="bg-canvas rounded-lg shadow p-2 flex items-center justify-center" onClick={generateEmail}>
							<i className="fa-solid fa-gear" />
						</button>
					</div>
				</div>
				<div className="w-full">
					<label className="block uppercase text-foreground font-bold">Gender</label>
					<select
						className="my-2 p-3 text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
						onChange={(e) => setGender(e.target.value)}
						value={gender}
					>
						<option value="">Select gender</option>
						<option value="male">Male</option>
						<option value="female">Female</option>
					</select>
				</div>
				<div className="w-full">
					<label className="block uppercase text-foreground font-bold">Wilaya</label>
					<input
						type="text"
						className="my-2 p-3 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
						placeholder="Wilaya"
						onChange={(e) => setWilaya(e.target.value)}
						value={wilaya}
					/>
				</div>
				<div className="w-full">
					<label className="block uppercase text-foreground font-bold">City</label>
					<input
						type="text"
						className="my-2 p-3 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
						placeholder="City"
						onChange={(e) => setCity(e.target.value)}
						value={city}
					/>
				</div>
				<div className="flex justify-center w-full my-4">
					<button
						className="px-4 py-2 whitespace-nowrap w-full text-foreground bg-primary bg-primary font-bold uppercase rounded-lg shadow hover:shadow-md outline-none focus:outline-none ease-linear transition-all duration-150"
						type="button"
						onClick={handleSave}
						disabled={isPending}
					>
						{isPending ? <Loading width="20px" height="20px" color="white" weight="2px" /> : "Register now"}
					</button>
				</div>
			</div>
		</form>
	);
}
