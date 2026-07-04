import { useEffect, useState } from "react";
import { fetchMyOrders } from "@/services/orders.js";

export function MyOrders() {
	const [orders, setOrders] = useState([]);

	useEffect(() => {
		fetchMyOrders().then(setOrders).catch(() => { });
	}, []);

	return (
		<div className="w-full shadow-lg overflow-auto border-0">
			<div className="w-full">
				<table className="w-full border-collapse">
					<thead className="sticky top-0 whitespace-nowrap">
						<tr>
							<th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">Client name</th>
							<th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">Phone number</th>
							<th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">Total</th>
							<th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">Status</th>
							<th className="align-middle uppercase font-semibold text-left bg-surface text-foreground">Date</th>
							<th className="uppercase font-semibold flex justify-around transition-all duration-150 bg-primary text-foreground bg-primary">Actions</th>
						</tr>
					</thead>
					<tbody>
						{orders.map((o, idx) => (
							<tr key={idx} className="bg-canvas bg-surface">
								<th className="whitespace-nowrap  border-accent text-left align-middle">
									<span className="font-bold">{o.client?.user?.firstname}</span>
								</th>
								<td className="whitespace-nowrap  border-accent text-left align-middle">{o.client?.user?.phone_num}</td>
								<td className="whitespace-nowrap  border-accent text-left align-middle">{o.total}</td>
								<td className="whitespace-nowrap  border-accent text-left align-middle">{o.status}</td>
								<td className="whitespace-nowrap  border-accent text-left align-middle">{o.created_at}</td>
								<td className="whitespace-nowrap  border-accent text-left items-center flex justify-evenly gap-2">
									<button className="hover:text-foreground transition duration-150 ease-in-out bg-canvas rounded-lg shadow-md hover:shadow-lg w-8 h-8 text-center">
										<i className="fa-solid fa-printer" />
									</button>
								</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>
		</div>
	);
}
