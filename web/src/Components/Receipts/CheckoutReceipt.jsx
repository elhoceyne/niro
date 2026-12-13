import { NiroReceiptShell } from "./NiroReceiptShell";

export function CheckoutReceipt({ receipt }) {
	const barcodeVal = import.meta.env.VITE_URL || "NIRO";
	const totalAmount = Number(receipt?.total);

	return (
		<NiroReceiptShell
			title="Checkouts Receipt"
			metadata={[
				{ label: "Student", value: receipt?.user?.firstname || "—" },
			]}
			total={Number.isFinite(totalAmount) ? totalAmount : `${receipt?.total ?? 0}.00 DA`}
			barcodeValue={barcodeVal}
			barcodeText={import.meta.env.VITE_URL || undefined}
		>
			{receipt?.services?.length ? (
				<div className="divide-y divide-slate-100">
					{receipt.services.map((service, index) => (
						<div
							key={service?.id ?? `${service?.text ?? "service"}-${index}`}
							className="flex items-center justify-between gap-4 py-1.5"
						>
							<span className="text-slate-800">{service?.text || "Service"}</span>
							<span className="whitespace-nowrap font-semibold text-slate-900">
								{service?.price ?? 0}.00 DA
							</span>
						</div>
					))}
				</div>
			) : null}
		</NiroReceiptShell>
	);
}
