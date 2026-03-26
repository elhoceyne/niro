import { useEffect } from "react";
import Barcode from "react-barcode";
import moment from "moment";
import { departmentAtom } from "@/atoms.js";
import { useAtom } from "jotai";
import group from "@/assets/img/Numidia Education Group Logo/png/black.png";
import school from "@/assets/img/Numidia School Logo/png/black.png";
import profession from "@/assets/img/Numidia professional instiute Logo/png/black.png";
import academy from "@/assets/img/Numidia Academy Logo/png/black.png";

export default function CheckoutReceipt({ receipt }) {
	const [department, setDepartment] = useAtom(departmentAtom);
	useEffect(() => {}, []);
	return (
		<>
			<div className="border border-black flex flex-col bg-white w-full p-2 ">
				<div className="flex flex-row justify-between items-center">
					<img className="w-24 h-24" src={group}></img>
					<div className="flex flex-col items-center">
						<p className=" font-bold ">Checkouts Receipt</p>
						<span className="">{moment().format("MMMM Do YYYY, h:mm")}</span>
					</div>

					{department === "school" ? (
						<img className="w-24 h-24" src={school}></img>
					) : department === "profession" ? (
						<img className="w-24 h-24" src={profession}></img>
					) : department === "academy" ? (
						<img className="w-24 h-24" src={academy}></img>
					) : (
						""
					)}
				</div>

				<div className="flex flex-row items-center gap-4">
					<label>Student</label>
					<span>{receipt.user?.firstname}</span>
				</div>
				{receipt.services?.map((service) => {
					return (
						<div className="flex p-2 flex-row items-center justify-between">
							<span className=" w-2/3">{service.text}</span>
							<label className=" whitespace-nowrap">{service.price}.00 DA</label>
						</div>
					);
				})}
				<hr className=" "></hr>
				<div className="flex flex-row items-center justify-end font-bold gap-4">
					<label>Total:</label>
					<span>{receipt.total}.00 DA</span>
				</div>

				<div className="flex flex-row justify-center items-center">
					<Barcode fontSize={18} text={import.meta.env.VITE_URL} height={30} width={1} value={import.meta.env.VITE_URL} />
				</div>
			</div>
		</>
	);
}
