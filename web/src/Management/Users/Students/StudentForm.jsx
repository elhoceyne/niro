import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { SelectOption } from "@/Components/Dropdowns/SelectOption";
import { Loading } from "@/Components/Loaders/Loading";
import { fetchLevels } from "@/services/levels.js";
import { useStudentMutation } from "@/hooks/useStudents.js";

export function StudentForm({ action, hide, data }) {
	const method = action === "add" ? "post" : "put";
	const [email, setEmail] = useState("");
	const [birthplace, setBirthplace] = useState("");
	const [address, setAddress] = useState("");
	const [birthdate, setBirthdate] = useState("");
	const [firstname, setFirstName] = useState("");
	const [lastname, setLastName] = useState("");
	const [gender, setGender] = useState("male");
	const [phoneNumbers, setPhoneNumbers] = useState([""]);
	const [level_id, setLevelId] = useState("");
	const [levels, setLevels] = useState([]);
	const [levelPage, setLevelPage] = useState(1);
	const [levelLastPage, setLevelLastPage] = useState(1);
	const [levelSearch, setLevelSearch] = useState("");

	const { dispatch, isPending } = useStudentMutation(action, data, (userId) => {
		toast.success(`Student ${action}ed`, {
			position: "top-center", autoClose: 3000, hideProgressBar: true,
			closeOnClick: true, pauseOnHover: true, draggable: true, theme: "light",
		});
		hide(userId);
	});

	function generateEmail(event) {
		event.preventDefault();
		var formattedName = lastname.toLowerCase().replace(/\s/g, "") + firstname.toLowerCase().replace(/\s/g, "");
		var randomNumber = Math.floor(Math.random() * 9000) + 1000;
		var email = formattedName + randomNumber + "@numidia.com";
		setEmail(email);
	}

	useEffect(() => {
		if (data) {
			setFirstName(data.user.firstname);
			setLastName(data.user.lastname);
			setBirthplace(data.user.birthplace);
			setAddress(data.user.address ?? "");
			setBirthdate(data.user.birthdate);
			setGender(data.user.gender);
			setPhoneNumbers(data.user.phone_numbers?.length ? data.user.phone_numbers : data.user.phone_number ? [data.user.phone_number] : [""]);
			setEmail(data.user.email);
			setLevelId(data.level_id);
		}
	}, []);

	const updatePhoneNumber = (index, value) => {
		setPhoneNumbers((prev) => prev.map((item, itemIndex) => (itemIndex === index ? value : item)));
	};

	const addPhoneNumber = () => {
		setPhoneNumbers((prev) => [...prev, ""]);
	};

	const removePhoneNumber = (index) => {
		setPhoneNumbers((prev) => (prev.length === 1 ? prev : prev.filter((_, itemIndex) => itemIndex !== index)));
	};

	useEffect(() => {
		fetchLevels({ page: levelPage, search: levelSearch }).then((res) => {
			const mapped = (res?.data ?? []).map((item) => ({
				...item,
				label: `${item.education ? item.education + " " : ""}${item.year ? item.year + " " : ""}${item.specialty ? item.specialty : ""}`,
			}));
			setLevels(mapped);
			setLevelLastPage(res?.last_page ?? 1);
		}).catch(() => { });
	}, [levelPage, levelSearch]);

	return (
		<div className="p-4 ">
			<form>
				<div className="grid grid-cols-2 gap-4">
					<div className="flex-1  ">
						<label className="block uppercase text-foreground font-bold " htmlFor="grid-password">
							Last Name
						</label>
						<input
							type="text"
							className="my-2 p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
							placeholder="Last Name"
							onChange={(event) => {
								setLastName(event.target.value);
							}}
							value={lastname}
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
							onChange={(event) => {
								setFirstName(event.target.value);
							}}
							value={firstname}
						/>
					</div>
					<div className=" flex-1 ">
						<label className="block uppercase text-foreground font-bold " htmlFor="grid-password">
							Birthplace
						</label>
						<input
							type="text"
							className="my-2 p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
							placeholder="birthplace"
							onChange={(event) => {
								setBirthplace(event.target.value);
							}}
							value={birthplace}
						/>
					</div>
					<div className=" flex-1 ">
						<label className="block uppercase text-foreground font-bold " htmlFor="grid-password">
							Address
						</label>
						<input
							type="text"
							className="my-2 p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
							placeholder="address"
							onChange={(event) => {
								setAddress(event.target.value);
							}}
							value={address}
						/>
					</div>
					<div className=" flex-1 ">
						<label className="block uppercase text-foreground font-bold " htmlFor="grid-password">
							Birthdate
						</label>
						<input
							type="text"
							className="my-2 p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
							placeholder="birthdate"
							onChange={(event) => {
								setBirthdate(event.target.value);
							}}
							value={birthdate}
						/>
					</div>
					<div className="flex-1">
						<label className="block uppercase text-foreground font-bold " htmlFor="grid-password">
							Gender
						</label>
						<select
							className="my-2 p-2 placeholder-primaryGray-300 text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
							default="male"
							onChange={(event) => {
								setGender(event.target.value);
							}}
						>
							<option value="male">Male</option>
							<option value="female">Female</option>
						</select>
					</div>
					<div className="flex-1">
						<label className="block uppercase text-foreground font-bold " htmlFor="grid-password">
							Email address
						</label>
						<div className="flex my-2 gap-4">
							<input
								type="email"
								className=" p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
								placeholder="Email"
								onChange={(event) => {
									setEmail(event.target.value);
								}}
								value={email}
							/>
							<button className="bg-canvas rounded-lg shadow p-2 flex items-center justify-center" onClick={generateEmail}>
								<i className="fa-solid fa-gear"></i>{" "}
							</button>
						</div>
					</div>
					<div className="flex-1">
						<label className="block uppercase text-foreground font-bold " htmlFor="grid-password">
							Phone Numbers
						</label>
						{phoneNumbers.map((phoneNumber, index) => (
							<div className="flex my-2 gap-2" key={index}>
								<input
									type="text"
									className="p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
									placeholder="Phone Number"
									value={phoneNumber}
									onChange={(event) => updatePhoneNumber(index, event.target.value)}
								/>
								<button
									type="button"
									className="bg-canvas rounded-lg shadow px-3"
									onClick={() => removePhoneNumber(index)}
									disabled={phoneNumbers.length === 1}
								>
									<i className="fa-solid fa-minus"></i>
								</button>
							</div>
						))}
						<button type="button" className="bg-canvas rounded-lg shadow px-3 py-2" onClick={addPhoneNumber}>
							<i className="fa-solid fa-plus mr-2"></i>
							Add Phone
						</button>
					</div>

					<div className="flex-1">
						<label className="block uppercase text-foreground font-bold " htmlFor="grid-password">
							Levels
						</label>
						<div className="my-2">
							<SelectOption
								onChange={(option) => {
									setLevelId(option.id);
								}}
								data={levels}
								page={levelPage}
								setPage={setLevelPage}
								withPagination={true}
								lastPage={levelLastPage}
								setSearch={setLevelSearch}
							/>
						</div>
					</div>
				</div>
				<div className="flex justify-center w-full my-4">
					<button
						className="w-full px-4 py-2 text-foreground bg-primary bg-primary font-bold uppercase rounded-lg shadow hover:shadow-md outline-none focus:outline-none ease-linear transition-all duration-150"
						type="button"
						onClick={(event) => {
							event.preventDefault();
							dispatch({ email, firstname, lastname, address, birthplace, birthdate, phone_number: phoneNumbers.filter((number) => number.trim() !== ""), level_id, gender });
						}}
						disabled={isPending}
					>
						{isPending ? <Loading width="20px" height={"20px"} color="white" weight={"2px"}></Loading> : ""}
						Save
					</button>
				</div>
			</form>
		</div>
	);
}
