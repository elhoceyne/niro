import { useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import moment from "moment";
import { z } from "zod";
import { useReactToPrint } from "react-to-print";
import { NiroReceiptShell } from "./NiroReceiptShell";
import { FieldError, FormErrorBanner } from "@/Components/Resilience";
import { addWallet } from "@/services/notifications.js";
import { useAsyncAction } from "@/hooks/useAsyncAction.js";
import { notifySuccess } from "@/utils/feedback.js";

export function WalletReceipt({ user, option, hide }) {
	const { t } = useTranslation();
	const [amount, setAmount] = useState(500);
	const [date, setDate] = useState(() => moment().format("YYYY-MM-DD"));
	const receiptRef = useRef(null);

	const walletTransactionSchema = useMemo(
		() =>
			z.object({
				amount: z.coerce
					.number({
						error: t("validationAmountNumber", {
							defaultValue: "Amount must be a number",
						}),
					})
					.refine(
						(n) => Number.isFinite(n) && n > 0,
						t("validationAmountPositive", {
							defaultValue: "Amount must be greater than 0",
						})
					),
				date: z
					.string({
						required_error: t("validationDateRequired", {
							defaultValue: "Date is required",
						}),
					})
					.trim()
					.refine(
						(val) => moment(val, "YYYY-MM-DD", true).isValid(),
						t("validationDateInvalid", { defaultValue: "Enter a valid date" })
					),
				type: z
					.string({
						required_error: t("validationTxTypeRequired", {
							defaultValue: "Transaction type is required",
						}),
					})
					.refine(
						(val) => val === "deposit" || val === "withdraw",
						t("validationTxTypeInvalid", {
							defaultValue: "Transaction type must be deposit or withdraw",
						})
					),
			}),
		[t]
	);

	const triggerPrint = useReactToPrint({
		contentRef: receiptRef,
		suppressErrors: true,
		onAfterPrint: () => {
			hide?.();
		},
		onPrintError: () => {
			hide?.();
		},
	});

	const { execute, isPending, error, fieldErrors, setFieldErrors } = useAsyncAction(
		async (values) => {
			const numericAmount = Math.abs(Number(values.amount));
			return addWallet({
				amount: numericAmount,
				date: values.date,
				user_id: user?.id,
				user: user?.id ? { id: user.id } : undefined,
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
			notifySuccess(
				option === "withdraw"
					? t("walletNewWithdrawReceipt", { defaultValue: "New withdraw receipt" })
					: t("walletNewDepositReceipt", { defaultValue: "New deposit receipt" })
			);
			triggerPrint();
		}
	};

	const parsedAmount = Number(amount);
	const displayTotal = Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount : 0;
	const barcodeVal = import.meta.env.VITE_URL || "NIRO";
	const actionLabel =
		option === "deposit"
			? t("walletDeposit", { defaultValue: "Deposit" })
			: option === "withdraw"
				? t("walletWithdraw", { defaultValue: "Withdraw" })
				: option
					? `${option.charAt(0).toUpperCase()}${option.slice(1)}`
					: "";
	const receiptTitle =
		option === "deposit"
			? t("walletDepositReceiptTitle", { defaultValue: "Deposit Receipt" })
			: option === "withdraw"
				? t("walletWithdrawReceiptTitle", { defaultValue: "Withdraw Receipt" })
				: t("walletReceiptTitle", { defaultValue: "Wallet Receipt" });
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
							{t("amount")}
						</label>
						<input
							id="wallet-amount"
							type="number"
							min="1"
							step="any"
							data-label="wallet-amount-input"
							disabled={isPending}
							aria-invalid={Boolean(fieldErrors.amount) || undefined}
							onWheel={(event) => event.target.blur()}
							className="font-mono-num mt-1.5 h-10 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 text-sm text-foreground placeholder:text-placeholder transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-60"
							placeholder={t("amount")}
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
							{t("commonDate", { defaultValue: "Date" })}
						</label>
						<input
							id="wallet-date"
							type="date"
							data-label="wallet-date-input"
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
				title={receiptTitle}
				metadata={[
					{ label: t("receiptUserLabel", { defaultValue: "User" }), value: userName },
					{ label: t("receiptTypeLabel", { defaultValue: "Type" }), value: actionLabel || "—" },
					{ label: t("commonDate", { defaultValue: "Date" }), value: date || "—" },
				]}
				total={displayTotal}
				barcodeValue={barcodeVal}
				barcodeText={import.meta.env.VITE_URL || undefined}
				showPrintButton
				printLabel={actionLabel || t("commonSubmit", { defaultValue: "Submit" })}
				printLoading={isPending}
				onPrintClick={handleSubmit}
			/>
		</div>
	);
}
