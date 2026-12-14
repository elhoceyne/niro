import { NiroReceiptShell } from "@/Components/Receipts/NiroReceiptShell";
import { notifySuccess } from "@/utils/feedback.js";

export function TicketReceipt({ ticket, hide }) {
	const titleLines = ticket?.title ? String(ticket.title).split(/\\n|\n/) : [];
	const barcodeVal = import.meta.env.VITE_URL || "NIRO";
	const priceAmount = Number(ticket?.price);

	return (
		<div className="w-full">
			<NiroReceiptShell
				title="Ticket Receipt"
				subtitle={
					titleLines.length > 0 ? (
						<div className="space-y-0.5">
							{titleLines.map((line, i) => (
								<div key={i}>{line}</div>
							))}
						</div>
					) : null
				}
				metadata={[
					{ label: "Student", value: ticket?.student?.user?.firstname || "—" },
					{ label: "Row - Seat", value: `${ticket?.row ?? "—"} - ${ticket?.seat ?? "—"}` },
				]}
				total={Number.isFinite(priceAmount) ? priceAmount : `${ticket?.price ?? 0}.00 DA`}
				barcodeValue={barcodeVal}
				barcodeText={import.meta.env.VITE_URL || undefined}
				showPrintButton
				printLabel="Print"
				onAfterPrint={() => {
					hide?.();
					notifySuccess("Ticket receipt was printed");
				}}
			>
				<div className="flex items-center justify-between py-1 font-medium text-slate-800">
					<span>Price</span>
					<span className="font-mono-num">{ticket?.price ?? 0}.00 DA</span>
				</div>
				<div className="flex items-center justify-between py-1 font-medium text-slate-800">
					<span>Discount</span>
					<span className="font-mono-num">{ticket?.discount ?? 0}.00 DA</span>
				</div>
			</NiroReceiptShell>
		</div>
	);
}
