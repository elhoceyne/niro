import { useRef, useState } from "react";
import moment from "moment";
import { z } from "zod";
import { useReactToPrint } from "react-to-print";
import { NiroReceiptShell } from "./NiroReceiptShell";
import { FieldError, FormErrorBanner } from "@/Components/Resilience";
import { addWallet } from "@/services/notifications.js";
import { useAsyncAction } from "@/hooks/useAsyncAction.js";
import { notifySuccess } from "@/utils/feedback.js";
import { positiveNumberSchema } from "@/utils/validation.js";

const walletTransactionSchema = z.object({
	amount: positiveNumberSchema("Amount"),
	date: z
		.string({ required_error: "Date is required" })
		.trim()
		.refine((val) => moment(val, "YYYY-MM-DD", true).isValid(), "Enter a valid date"),
	type: z
		.string({ required_error: "Transaction type is required" })
		.refine((val) => val === "deposit" || val === "withdraw", "Transaction type must be deposit or withdraw"),
});

export function WalletReceipt({ user, option, hide }) {
	const [amount, setAmount] = useState(500);
	const [date, setDate] = useState(() => moment().format("YYYY-MM-DD"));
	const receiptRef = useRef(null);

	const triggerPrint = useReactToPrint({
		contentRef: receiptRef,
		onAfterPrint: () => {
			hide?.();
		},
		onPrintError: () => {
			hide?.();
		},
	});

	const { execute, isPending, error, fieldErrors, setFieldErrors } = useAsyncAction(
		async (values) => {
			const numericAmount = Number(values.amount);
			return addWallet({
				amount: values.type === "withdraw" ? -numericAmount : numericAmount,
				date: values.date,
				user,
				type: values.type,
			});
		},
		{
			schema: walletTransactionSchema,
			toastOnError: true,
		}
	);

	const handleSubmit = async () => {
		const res = await execute({
			amount,
			date,
			type: option,
		});

		if (res.success) {
			notifySuccess(`New ${option} receipt`);
			triggerPrint();
		}
	};

	const parsedAmount = Number(amount);
	const displayTotal = Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount : 0;
	const barcodeVal = import.meta.env.VITE_URL || "NIRO";
	const actionLabel = option
		? `${option.charAt(0).toUpperCase()}${option.slice(1)}`
		: "";
	const userName =
		[user?.firstname, user?.lastname].filter(Boolean).join(" ") || "—";

	return (
		<div className="space-y-4">
			<div className="no-print space-y-3">
				<FormErrorBanner message={!Object.keys(fieldErrors).length ? error : ""} />
				<FieldError error={fieldErrors.type} />
				<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
					<div>
						<label className="block text-xs font-medium text-foreground" htmlFor="wallet-amount">
							Amount
						</label>
						<input
							id="wallet-amount"
							type="number"
							min="1"
							step="any"
							disabled={isPending}
							aria-invalid={Boolean(fieldErrors.amount) || undefined}
							onWheel={(event) => event.target.blur()}
							className="font-mono-num mt-1.5 h-10 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 text-sm text-foreground placeholder:text-placeholder transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-60"
							placeholder="Amount"
							value={amount}
							onChange={(event) => {
								setAmount(event.target.value);
								if (fieldErrors.amount) setFieldErrors((prev) => ({ ...prev, amount: undefined }));
							}}
						/>
						<FieldError error={fieldErrors.amount} />
					</div>
					<div>
						<label className="block text-xs font-medium text-foreground" htmlFor="wallet-date">
							Date
						</label>
						<input
							id="wallet-date"
							type="date"
							disabled={isPending}
							aria-invalid={Boolean(fieldErrors.date) || undefined}
							className="font-mono-num mt-1.5 h-10 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 text-sm text-foreground transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-60"
							value={date}
							onChange={(event) => {
								setDate(event.target.value);
								if (fieldErrors.date) setFieldErrors((prev) => ({ ...prev, date: undefined }));
							}}
						/>
						<FieldError error={fieldErrors.date} />
					</div>
				</div>
			</div>

			<NiroReceiptShell
				printRef={receiptRef}
				title={`${actionLabel || "Wallet"} Receipt`}
				metadata={[
					{ label: "User", value: userName },
					{ label: "Type", value: actionLabel || "—" },
					{ label: "Date", value: date || "—" },
				]}
				total={displayTotal}
				barcodeValue={barcodeVal}
				barcodeText={import.meta.env.VITE_URL || undefined}
				showPrintButton
				printLabel={actionLabel || "Submit"}
				printLoading={isPending}
				onPrintClick={handleSubmit}
			/>
		</div>
	);
}
