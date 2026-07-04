import { useRef, useState } from "react";
import Barcode from "react-barcode";
import moment from "moment";
import { ReactToPrint } from "@/Components/ReactToPrint";
import { toast } from "react-toastify";
import group from "@/assets/img/Numidia Education Group Logo/png/black.png";
import school from "@/assets/img/Numidia School Logo/png/black.png";
import { addWallet } from "@/services/notifications.js";

export function NumidiaReceipt({ user, option, hide }) {
	const [amount, setAmount] = useState(500);
	const ReceiptRef = useRef();

	const handleTransaction = () => {
		addWallet({
			amount: option === "withdraw" ? -amount : amount,
			date: moment().format("YYYY-MM-DD"),
			user,
			type: option,
		}).catch(() => { });
	};

	return (
		<>
			<div className="flex flex-wrap p-4">
				<div className="w-full ">
					<div className=" w-full ">
						<label className="block uppercase text-foreground font-bold " htmlFor="grid-password">
							Amount
						</label>
						<input
							type="number"
							onWheel={(event) => event.target.blur()}
							className="my-2 p-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
							placeholder="Amount"
							onChange={(event) => { setAmount(event.target.value); }}
							value={amount}
						/>
					</div>
				</div>
			</div>
			<div className=" p-4">
				<div className="flex overflow-auto justify-center items-center">
					<div className="border border-black flex flex-col bg-canvas w-full p-2" ref={ReceiptRef}>
						<div className="flex flex-row justify-between items-center">
							<img className="w-24 h-24" src={group}></img>
							<div className="flex flex-col items-center">
								<p className=" font-bold ">{option} Receipt</p>
								<span className="">{moment().format("MMMM Do YYYY, h:mm")}</span>
							</div>
							<img className="w-24 h-24" src={school}></img>
						</div>
						<div className="flex flex-row items-center gap-4">
							<label>User</label>
							<span>{user.firstname}</span>
						</div>
						<div className="flex flex-row items-center gap-4">
							<label>Type</label>
							<span>{option}</span>
						</div>
						<hr className=" "></hr>
						<div className="flex flex-row items-center gap-4 font-bold ">
							<label>Total:</label>
							<span>{amount}.00 DA</span>
						</div>
						<div className="flex flex-row justify-center items-center">
							<Barcode fontSize={18} text={import.meta.env.VITE_URL} height={30} width={1} value={import.meta.env.VITE_URL} />
						</div>
					</div>
				</div>
				<div className="flex justify-center flex-row gap-4 my-4">
					<ReactToPrint
						trigger={() => (
							<button
								className="px-4 py-2 text-foreground bg-primary bg-primary font-bold uppercase rounded-lg shadow hover:shadow-md outline-none focus:outline-none ease-linear transition-all duration-150"
								type="button"
							>
								{option}
							</button>
						)}
						onAfterPrint={() => {
							handleTransaction();
							hide();
							toast.success("New " + option + " receipt", {
								position: "top-center",
								autoClose: 3000,
								hideProgressBar: true,
								closeOnClick: true,
								pauseOnHover: true,
								draggable: true,
								progress: undefined,
								theme: "light",
							});
						}}
						content={() => ReceiptRef}
					/>
				</div>
			</div>
		</>
	);
}
