import { useTranslation } from "react-i18next";
import { NiroReceiptShell } from "./NiroReceiptShell";
import { formatCurrency } from "@/utils/i18nDynamic.js";

function formatServicePrice(price) {
	const numeric = Number(price);
	return formatCurrency(Number.isFinite(numeric) ? numeric : 0, "DZD");
}

export function CheckoutReceipt({ receipt, ...rest }) {
	const { t } = useTranslation();
	const barcodeVal = import.meta.env.VITE_URL || "NIRO";
	const totalAmount = Number(receipt?.total);
	const studentName =
		[receipt?.user?.firstname, receipt?.user?.lastname].filter(Boolean).join(" ") || "—";

	return (
		<NiroReceiptShell
			title={t("receiptCheckoutsTitle", { defaultValue: "Checkouts Receipt" })}
			metadata={[{ label: t("roleStudent"), value: studentName }]}
			total={Number.isFinite(totalAmount) ? totalAmount : formatCurrency(receipt?.total ?? 0, "DZD")}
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
							<span className="text-slate-800">
								{service?.text || t("receiptServiceFallback", { defaultValue: "Service" })}
							</span>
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
