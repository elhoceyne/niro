import { NiroReceiptShell } from "./NiroReceiptShell";

function formatServicePrice(price) {
	const numeric = Number(price);
	if (Number.isFinite(numeric)) {
		return `${numeric.toFixed(2)} DA`;
	}
	return `${price ?? 0}.00 DA`;
}

export function CheckoutReceipt({ receipt, ...rest }) {
	const barcodeVal = import.meta.env.VITE_URL || "NIRO";
	const totalAmount = Number(receipt?.total);
	const studentName =
		[receipt?.user?.firstname, receipt?.user?.lastname].filter(Boolean).join(" ") || "—";

	return (
		<NiroReceiptShell
			title="Checkouts Receipt"
			metadata={[{ label: "Student", value: studentName }]}
			total={Number.isFinite(totalAmount) ? totalAmount : `${receipt?.total ?? 0}.00 DA`}
			barcodeValue={barcodeVal}
			barcodeText={import.meta.env.VITE_URL || undefined}
			{...rest}
		>
			{receipt?.services?.length ? (
				<div className="divide-y divide-slate-100">
					{receipt.services.map((service, index) => (
						<div
							key={service?.id ?? `${service?.text ?? "service"}-${index}`}
							className="flex items-center justify-between gap-4 py-1.5"
						>
							<span className="text-slate-800">{service?.text || "Service"}</span>
							<span className="font-mono-num whitespace-nowrap font-semibold text-slate-900">
								{formatServicePrice(service?.price)}
							</span>
						</div>
					))}
				</div>
			) : null}
		</NiroReceiptShell>
	);
}
