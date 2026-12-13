import { NiroReceiptShell } from "./NiroReceiptShell";

export function FeeInscriptionReceipt({ receipt }) {
	const student = receipt?.student;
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
			title="Inscription Fee Receipt"
			metadata={[
				{ label: "Student", value: student?.user?.firstname || "—" },
				{ label: "Level", value: level || "—" },
			]}
			total={Number.isFinite(amount) ? amount : `${receipt?.amount ?? 0}.00 DA`}
			barcodeValue={barcodeVal}
			barcodeText={import.meta.env.VITE_URL || undefined}
		/>
	);
}
