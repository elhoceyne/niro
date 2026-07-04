import { useUserReceipts } from "@/hooks/useUsers.js";

export function MyReceipts() {
	const receipts = useUserReceipts();

	return (
		<>
			<div className="flex flex-col w-full gap-4 ">
				<div className="p-4 flex flex-col bg-canvas shadow-lg rounded-lg bg-surface-xl">
					<h3 className=" font-semibold text-foreground">Receipts</h3>
					<div className="break-words w-full shadow-lg overflow-auto border-0">
						<div className="w-full">
							<table className=" w-full border-collapse ">
								<thead className="sticky top-0 whitespace-nowrap">
									<tr>
										<th className={" align-middle uppercase font-semibold text-left bg-surface text-foreground "}>Amount</th>
										<th className={" align-middle uppercase font-semibold text-left bg-surface text-foreground "}>date</th>
										<th className={" align-middle uppercase font-semibold text-left bg-surface text-foreground "}>Type</th>
									</tr>
								</thead>
								<tbody>
									{receipts?.map((receipt, id) => (
										<tr key={id} className=" bg-canvas bg-surface ">
											<th className={" whitespace-nowrap  border-accent text-left align-middle"}>
												<span className={"font-bold "}>{receipt.total}.00 DA</span>
											</th>
											<th className={" whitespace-nowrap  border-accent text-left align-middle"}>
												<span className={"font-bold "}>{receipt.created_at}</span>
											</th>
											<td className={" whitespace-nowrap  border-accent text-left align-middle"}>{receipt.type}</td>
										</tr>
									))}
								</tbody>
							</table>
						</div>
					</div>
				</div>
			</div>
		</>
	);
}
