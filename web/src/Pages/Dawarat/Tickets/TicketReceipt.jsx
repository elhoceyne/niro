import { useTranslation } from "react-i18next";
import { NiroReceiptShell } from "@/Components/Receipts/NiroReceiptShell";
import { notifySuccess } from "@/utils/feedback.js";
import { formatCurrency } from "@/utils/i18nDynamic.js";

export function TicketReceipt({ ticket, hide }) {
	const { t } = useTranslation();
	const titleLines = ticket?.title ? String(ticket.title).split(/\\n|\n/) : [];
	const barcodeVal = import.meta.env.VITE_URL || "NIRO";
	const totalAmount = Math.max(
		0,
		(Number(ticket?.price ?? 0) || 0) - (Number(ticket?.discount ?? 0) || 0)
	);

	return (
		<div className="w-full">
			<NiroReceiptShell
				title={t("ticketReceipt")}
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
					{ label: t("roleStudent"), value: ticket?.student?.user?.firstname || "—" },
					{ label: t("rowSeatHeader"), value: ticket?.seat_label || `${ticket?.row ?? "—"} - ${ticket?.seat ?? "—"}` },
				]}
				total={formatCurrency(totalAmount, "DZD")}
				totalLabel={t("total")}
				barcodeValue={barcodeVal}
				barcodeText={import.meta.env.VITE_URL || undefined}
				showPrintButton
				printLabel={t("print")}
				onAfterPrint={() => {
					hide?.();
					notifySuccess(t("ticketReceiptPrinted"));
				}}
			>
				<div className="flex items-center justify-between py-1 font-medium text-slate-800">
					<span>{t("price")}</span>
					<span className="font-mono-num">{formatCurrency(ticket?.price ?? 0, "DZD")}</span>
				</div>
				<div className="flex items-center justify-between py-1 font-medium text-slate-800">
					<span>{t("discount")}</span>
					<span className="font-mono-num">{formatCurrency(ticket?.discount ?? 0, "DZD")}</span>
				</div>
			</NiroReceiptShell>
		</div>
	);
}
