import group from "@/assets/img/Numidia Education Group Logo/png/black.png";
import school from "@/assets/img/Numidia School Logo/png/black.png";
import profession from "@/assets/img/Numidia professional instiute Logo/png/black.png";
import academy from "@/assets/img/Numidia Academy Logo/png/black.png";

export default function FeeInscriptionReceipt({ receipt }) {
	return (
		<>
			<div className="border border-black flex flex-col bg-white w-full p-2">
				<div className="flex flex-row justify-between items-center">
					<img className="w-32 h-32" src={group}></img>
					<div className="flex flex-col items-center">
						<p className=" font-bold ">Inscription Fee Receipt</p>
						<span className="">{moment().format("MMMM Do YYYY, h:mm")}</span>
					</div>

					{department === "school" ? (
						<img className="w-32 h-32" src={school}></img>
					) : department === "profession" ? (
						<img className="w-32 h-32" src={profession}></img>
					) : department === "academy" ? (
						<img className="w-32 h-32" src={academy}></img>
					) : (
						""
					)}
				</div>

				<div className="flex flex-row items-center gap-4">
					<label>Student</label>
					<span>{student.user.firstname}</span>
				</div>
				<div className="flex flex-row items-center gap-4">
					<label>Level</label>
					<span>
						{student.level.year} {student.level.education} {student.level.specialty}
					</span>
				</div>
				<hr className=" "></hr>
				<div className="flex flex-row items-center justify-end gap-4 font-bold ">
					<label>Total:</label>
					<span>{amount}.00 DA</span>
				</div>

				<div className="flex flex-row justify-center items-center">
					<Barcode fontSize={18} text={import.meta.env.VITE_URL} height={30} width={1} value={import.meta.env.VITE_URL} />
				</div>
			</div>
		</>
	);
}
