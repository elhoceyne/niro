import moment from "moment";
import { ActionButton, FormErrorBanner, SafeBoundary, TableSkeleton } from "@/Components/Resilience";
import { useUserReceiptsQuery } from "@/hooks/useUsers.js";

export function MyReceipts() {
	const { receipts, isLoading, error, reload } = useUserReceiptsQuery();

	return (
		<SafeBoundary>
			<div className="flex w-full flex-col gap-4">
				<div className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 shadow-sm">
					<h3 className="font-semibold text-foreground">Receipts</h3>
					{error ? (
						<div className="flex flex-col gap-3 rounded-xl border border-danger/30 bg-danger/5 p-3 sm:flex-row sm:items-center sm:justify-between">
							<FormErrorBanner message={error} className="flex-1 border-0 bg-transparent p-0" />
							<ActionButton type="button" variant="secondary" onClick={reload} className="shrink-0">
								Retry
							</ActionButton>
						</div>
					) : null}

					{isLoading ? (
						<TableSkeleton rows={5} columns={3} />
					) : (
						<div className="w-full overflow-auto rounded-lg border border-border">
							<table className="w-full border-collapse">
								<thead className="sticky top-0 whitespace-nowrap bg-surface-elevated">
									<tr>
										<th className="px-3 py-2.5 text-start text-xs font-semibold uppercase text-foreground">
											Amount
										</th>
										<th className="px-3 py-2.5 text-start text-xs font-semibold uppercase text-foreground">
											Date
										</th>
										<th className="px-3 py-2.5 text-start text-xs font-semibold uppercase text-foreground">
											Type
										</th>
									</tr>
								</thead>
								<tbody className="divide-y divide-border">
									{receipts.length === 0 ? (
										<tr>
											<td colSpan={3} className="px-4 py-6 text-center text-sm text-muted">
												No receipts found.
											</td>
										</tr>
									) : (
										receipts.map((receipt, idx) => (
											<tr key={receipt.id ?? idx} className="bg-surface hover:bg-surface-elevated">
												<td className="whitespace-nowrap px-3 py-2.5 text-start align-middle font-bold text-foreground">
													{receipt.total}.00 DA
												</td>
												<td className="whitespace-nowrap px-3 py-2.5 text-start align-middle text-sm text-foreground">
													{receipt.created_at && moment(receipt.created_at).isValid()
														? moment(receipt.created_at).format("DD MMMM, YYYY HH:mm")
														: receipt.created_at || "—"}
												</td>
												<td className="whitespace-nowrap px-3 py-2.5 text-start align-middle text-sm capitalize text-muted">
													{receipt.type}
												</td>
											</tr>
										))
									)}
								</tbody>
							</table>
						</div>
					)}
				</div>
			</div>
		</SafeBoundary>
	);
}
