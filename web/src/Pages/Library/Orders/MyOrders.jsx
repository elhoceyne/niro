import React, { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "@/config/axios.js";

export default function MyOrders() {
	const token = localStorage.getItem("token");

	const url = import.meta.env.VITE_API_URL_SCHOOL;

	const navigate = useNavigate();

	const [orders, setOrders] = useState([]);
	const [order, setOrder] = useState([]);

	const getOrders = async () => {
		axios({
			method: "get",
			url: url + "/clients/orders",
			headers: {
				Authorization: "Bearer " + token,
				Accept: "Application/json",
			},
		})
			.then((response) => {
				setOrders(response.data);
			})
			.catch(() => {});
	};

	const print = () => {};

	useEffect(() => {
		getOrders();
	}, []);

	return (
		<>
			<div className="break-words w-full shadow-lg overflow-auto border-0">
				<div className="w-full">
					<table className=" w-full border-collapse ">
						<thead className="sticky top-0 whitespace-nowrap">
							<tr>
								<th className={" align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500 "}>Client name</th>
								<th className={" align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500 "}>Phone number</th>
								<th className={" align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500 "}>Total</th>
								<th className={" align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500 "}>Status</th>
								<th className={" align-middle uppercase font-semibold text-left bg-slate-50 text-slate-500 "}>Date</th>

								<th className={" uppercase font-semibold flex justify-around transition-all duration-150 hover:bg-sky-900 text-white bg-blue-500"}>Actions</th>
							</tr>
						</thead>
						<tbody>
							{orders.map((order, id) => {
								return (
									<tr key={id} className="bg-white hover:bg-slate-100">
										<th className={" whitespace-nowrap border border-slate-200 text-left align-middle"}>
											<span className={"font-bold "}>{order.client.user.firstname}</span>
										</th>
										<td className={" whitespace-nowrap border border-slate-200 text-left align-middle"}>{order.client.user.phone_num}</td>
										<td className={" whitespace-nowrap border border-slate-200 text-left align-middle"}>{order.total}</td>
										<td className={" whitespace-nowrap border border-slate-200 text-left align-middle"}>{order.status}</td>
										<td className={" whitespace-nowrap border border-slate-200 text-left align-middle"}>{order.created_at}</td>

										<td className={" whitespace-nowrap border border-slate-200 text-left items-center flex justify-evenly gap-2"}>
											<Link
												role={"button"}
												onClick={(event) => {
													event.preventDefault();
													print();
												}}
												className="hover:text-sky-500 transition duration-150 ease-in-out bg-white rounded-lg shadow-md hover:shadow-lg w-8 h-8 text-center"
											>
												<i className="fa-solid fa-printer"></i>
											</Link>
										</td>
									</tr>
								);
							})}
						</tbody>
					</table>
				</div>
			</div>
		</>
	);
}
