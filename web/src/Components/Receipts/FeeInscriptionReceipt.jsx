import { useTranslation } from "react-i18next";
import { NiroReceiptShell } from "./NiroReceiptShell";
import { formatCurrency } from "@/utils/i18nDynamic.js";

export function FeeInscriptionReceipt({ receipt, ...rest }) {
	const { t } = useTranslation();
	const student = receipt?.student;
	const studentName =
		[student?.user?.firstname, student?.user?.lastname].filter(Boolean).join(" ") || "—";
	const level = [
		student?.level?.year,
		student?.level?.education,
		student?.level?.specialty,
	]
		.filter(Boolean)
		.join(" ");
	const barcodeVal = import.meta.env.VITE_URL || "NIRO";
	const amount = Number(receipt?.amount);

	return (
		<NiroReceiptShell
			title={t("receiptInscriptionFeeTitle", { defaultValue: "Inscription Fee Receipt" })}
			metadata={[
				{ label: t("roleStudent"), value: studentName },
				{ label: t("level"), value: level || "—" },
			]}
			total={Number.isFinite(amount) ? amount : formatCurrency(receipt?.amount ?? 0, "DZD")}
			barcodeValue={barcodeVal}
			barcodeText={import.meta.env.VITE_URL || undefined}
			{...rest}
		/>
	);
}
