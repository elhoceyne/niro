import { useEffect, useState } from "react";
import { SelectOption } from "@/Components/Dropdowns/SelectOption";
import { Loading } from "@/Components/Loaders/Loading";
import { useTeacherMutation } from "@/hooks/useTeachers.js";

const subjects = [
	{ id: "arabic", label: "Arabic" },
	{ id: "french", label: "French" },
	{ id: "english", label: "English" },
	{ id: "mathematics", label: "Mathematics" },
	{ id: "islamic_education", label: "Islamic Education" },
	{ id: "civic_education", label: "Civic Education" },
	{ id: "history", label: "History" },
	{ id: "geography", label: "Geography" },
	{ id: "science", label: "Science" },
	{ id: "physics", label: "Physics" },
	{ id: "chemistry", label: "Chemistry" },
	{ id: "biology", label: "Biology" },
	{ id: "geology", label: "Geology" },
	{ id: "arts", label: "Arts" },
	{ id: "music", label: "Music" },
	{ id: "physical_education", label: "Physical Education" },
	{ id: "technology", label: "Technology" },
	{ id: "computer_science", label: "Computer Science" },
	{ id: "berber_languages", label: "Berber Languages" },
	{ id: "spanish", label: "Spanish" },
	{ id: "italian", label: "Italian" },
	{ id: "german", label: "German" },
	{ id: "philosophy", label: "Philosophy" },
	{ id: "sociology", label: "Sociology" },
	{ id: "economics", label: "Economics" },
	{ id: "psychology", label: "Psychology" },
	{ id: "electrotechnology", label: "Electrotechnology" },
	{ id: "mechanics", label: "Mechanics" },
	{ id: "public_works", label: "Public Works" },
	{ id: "construction", label: "Construction" },
	{ id: "accounting", label: "Accounting" },
	{ id: "agriculture", label: "Agriculture" },
	{ id: "tourism", label: "Tourism" },
	{ id: "health", label: "Health" },
	{ id: "administration", label: "Administration" },
];

export function TeacherForm({ action, data, hide }) {
	const [email, setEmail] = useState("");
	const [firstName, setFirstName] = useState("");
	const [lastName, setLastName] = useState("");
	const [name, setName] = useState("");
	const [address, setAddress] = useState("");
	const [gender, setGender] = useState("male");
	const [phone_numbers, setPhoneNumbers] = useState("");
	const [module, setModule] = useState("");
	const [module_list, setModuleList] = useState([]);
	const [level, setLevel] = useState("");
	const [level_list, setLevelList] = useState([]);
	const [percentage, setPercentage] = useState(0.0);

	const { dispatch, isPending } = useTeacherMutation(action, data, hide);

	useEffect(() => {
		if (data?.user) {
			setName(data.user.firstname);
			setAddress(data.user.address ?? "");
			setGender(data.user.gender);
			setPhoneNumbers(data.user.phone_numbers);
			setEmail(data.user.email);
			setPercentage(data.percentage);
			setModuleList(data.modules?.split("|") ?? []);
			setLevelList(data.levels?.split("|") ?? []);
		}
	}, []);

	const generateEmail = (e) => {
		e.preventDefault();
		const formatted = lastName.toLowerCase().replace(/\s/g, "") + firstName.toLowerCase().replace(/\s/g, "");
		const rand = Math.floor(Math.random() * 9000) + 1000;
		setEmail(`${formatted}${rand}@numidia.com`);
	};

	const handleSave = () => {
		dispatch({
			role: "teacher",
			email,
			name: action === "edit" ? name : lastName + " " + firstName,
			address,
			phone_numbers,
			gender,
			modules: module_list,
			levels: level_list,
			percentage,
		});
	};

	return (
		<div className="p-4">
			<form>
				<div className="flex flex-wrap gap-4">
					{action === "edit" ? (
						<div className="w-full">
							<label className="block uppercase text-foreground font-bold">Name</label>
							<input
								type="text"
								className="my-2 p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
								placeholder="Name"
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
						<label className="block uppercase text-foreground font-bold">Address</label>
						<input
							type="text"
							className="my-2 p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
							placeholder="Address"
							onChange={(e) => setAddress(e.target.value)}
							value={address}
						/>
					</div>
					<div className="w-full">
						<label className="block uppercase text-foreground font-bold">Gender</label>
						<select
							className="my-2 p-2 text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
							onChange={(e) => setGender(e.target.value)}
							value={gender}
						>
							<option value="male">Male</option>
							<option value="female">Female</option>
						</select>
					</div>
					<div className="w-full">
						<label className="block uppercase text-foreground font-bold">Phone Number</label>
						<input
							type="number"
							onWheel={(e) => e.target.blur()}
							className="my-2 p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
							placeholder="Phone Number"
							onChange={(e) => setPhoneNumbers(e.target.value)}
							value={phone_numbers}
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
						<label className="block uppercase text-foreground font-bold">Percentage</label>
						<input
							type="number"
							onWheel={(e) => e.target.blur()}
							className="my-2 p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
							placeholder="Percentage"
							onChange={(e) => setPercentage(e.target.value)}
							value={percentage}
						/>
					</div>
					<div className="w-full">
						<label className="block uppercase text-foreground font-bold">Levels</label>
						<div className="w-full flex flex-row gap-4 my-2">
							<select
								className="p-2 text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
								onChange={(e) => setLevel(e.target.value)}
								value={level}
							>
								<option value="">Select Education</option>
								<option value="preschool">Preschool</option>
								<option value="primary school">Primary School</option>
								<option value="middle school">Middle School</option>
								<option value="high school">High School</option>
								<option value="higher education">Higher Education</option>
							</select>
							<button
								onClick={(e) => {
									e.preventDefault();
									if (level.trim()) { setLevelList((prev) => [...prev, level]); setLevel(""); }
								}}
								className="p-2 text-foreground bg-canvas rounded-lg shadow w-fit ease-linear transition-all duration-150"
							>
								<i className="fa-solid fa-add" />
							</button>
						</div>
						<ul className="flex flex-row gap-2 w-full flex-wrap">
							{level_list.map((item, index) => (
								<li key={index} className="p-2 flex flex-row items-center gap-2 bg-canvas shadow rounded-lg">
									{item}
									<button
										onClick={(e) => { e.preventDefault(); setLevelList((prev) => prev.filter((_, i) => i !== index)); }}
										className="text-center text-foreground bg-surface rounded-full aspect-square w-8"
									>
										<i className="fa-solid fa-close" />
									</button>
								</li>
							))}
						</ul>
					</div>
					<div className="w-full">
						<label className="block uppercase text-foreground font-bold">Module</label>
						<div className="w-full flex flex-row gap-4 my-2">
							<SelectOption onChange={(option) => setModule(option.id)} data={subjects} />
							<button
								onClick={(e) => {
									e.preventDefault();
									if (module.trim()) { setModuleList((prev) => [...prev, module]); setModule(""); }
								}}
								className="p-2 text-foreground bg-canvas rounded-lg shadow w-fit ease-linear transition-all duration-150"
							>
								<i className="fa-solid fa-add" />
							</button>
						</div>
						<ul className="flex flex-row gap-2 w-full flex-wrap">
							{module_list.map((item, index) => (
								<li key={index} className="p-2 flex flex-row items-center gap-2 bg-canvas shadow rounded-lg">
									{item}
									<button
										onClick={(e) => { e.preventDefault(); setModuleList((prev) => prev.filter((_, i) => i !== index)); }}
										className="text-center text-foreground bg-surface rounded-full aspect-square w-8"
									>
										<i className="fa-solid fa-close" />
									</button>
								</li>
							))}
						</ul>
					</div>
				</div>
				<div className="flex justify-center my-4 w-full">
					<button
						className="text-foreground px-4 w-full py-2 bg-primary font-bold uppercase rounded-lg shadow hover:shadow-md outline-none focus:outline-none ease-linear transition-all duration-150"
						type="button"
						onClick={handleSave}
						disabled={isPending}
					>
						{isPending ? <Loading width="20px" height="20px" color="white" weight="2px" /> : ""}
						Save
					</button>
				</div>
			</form>
		</div>
	);
}
