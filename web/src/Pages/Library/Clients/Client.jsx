import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router-dom";
import QRCode from "react-qr-code";
import ReactToPrint from "@/Components/ReactToPrint";
import UserPrint from "@/Management/Users/Users/UserPrint.jsx";
import { Orders } from "../Orders/Orders.jsx";
import { toast } from "react-toastify";
import { fetchClient } from "@/services/clients.js";

export function Client() {
	const { id } = useParams();
	const [client, setClient] = useState({});
	const ClientRef = useRef();
	const BASE = import.meta.env.VITE_API_URL;

	useEffect(() => {
		fetchClient(id).then(setClient).catch(() => {});
	}, [id]);

	return (
		<>
			<div className="hidden">
				<div className="flex flex-col w-full gap-4" ref={ClientRef}>
					<UserPrint user={client} />
				</div>
			</div>
			<div className="flex md:flex-row border flex-col-reverse p-4 bg-white shadow-lg rounded-lg hover:bg-slate-100 justify-between gap-4 w-full">
				<div className="flex flex-row gap-4">
					<div className="relative w-32 aspect-square">
						<img
							className="w-full aspect-square rounded-lg shadow object-cover cursor-pointer"
							src={`${BASE}/files?url=${client?.profile_picture?.url}`}
						/>
					</div>
					<div className="flex flex-col font-light text-slate-500">
						<h6 className="text-slate-900 font-medium font-mono capitalize">
							{client.name}
							<ReactToPrint
								trigger={() => (
									<button className="ml-4 border px-2 placeholder-slate-300 text-slate-600 bg-white rounded-lg shadow hover:bg-slate-100 w-fit ease-linear transition-all duration-150">
										<i className="fa-solid fa-print" />
									</button>
								)}
								onAfterPrint={() => {
									toast.success("Printing completed successfully", {
										position: "top-center", autoClose: 3000, hideProgressBar: true,
										closeOnClick: true, pauseOnHover: true, draggable: true, theme: "light",
									});
								}}
								content={() => ClientRef}
							/>
						</h6>
						<p>{client.email} / {client.phone_number}</p>
						<p className="capitalize">Client</p>
					</div>
				</div>
				<div className="md:w-32 aspect-square w-full">
					{client.id ? <QRCode value={String(client.id)} style={{ height: "100%", width: "100%" }} /> : null}
				</div>
			</div>
			{client?.client?.orders && <Orders data={client?.client?.orders} />}
		</>
	);
}
