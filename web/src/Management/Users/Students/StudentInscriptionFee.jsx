import { useRef, useState } from "react";
import moment from "moment";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { useReactToPrint } from "react-to-print";
import { FeeInscriptionReceipt } from "@/Components/Receipts/FeeInscriptionReceipt";
import { ActionButton, FieldError, FormErrorBanner } from "@/Components/Resilience";
import { usePayInscriptionFee } from "@/hooks/useUsers.js";
import { dateSchema, positiveNumberSchema, requiredString, validateSchema } from "@/utils/validation.js";

const inputCls =
	"mt-1.5 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 py-2 text-sm text-foreground placeholder:text-placeholder transition-colors duration-150 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";

const labelCls = "block text-xs font-medium text-muted";

export function StudentInscriptionFee({ student, next, hide }) {
	const { t } = useTranslation();
	const [amount, setAmount] = useState(500);
	const [date, setDate] = useState(() => moment().format("YYYY-MM-DD"));
	const [type, setType] = useState("inscription fee");
	const [localErrors, setLocalErrors] = useState({});
	const [localErrorBanner, setLocalErrorBanner] = useState("");
	const receiptRef = useRef(null);

	const triggerPrint = useReactToPrint({
		contentRef: receiptRef,
		suppressErrors: true,
		onAfterPrint: () => next?.(),
		onPrintError: () => next?.(),
	});

	const { dispatch, isPending, error, fieldErrors } = usePayInscriptionFee();

	const mergedErrors = { ...localErrors, ...fieldErrors };
	const bannerMessage =
		!Object.keys(mergedErrors).length ? localErrorBanner || error : "";

	const handlePay = async (event) => {
		event?.preventDefault();
		setLocalErrors({});
		setLocalErrorBanner("");

		const feeSchema = z.object({
			total: positiveNumberSchema("Amount"),
			date: dateSchema("Date").refine(
				(val) => moment(val, "YYYY-MM-DD", true).isValid(),
				t("enterValidDate")
			),
			type: requiredString("Type"),
		});

		const validation = validateSchema(feeSchema, {
			total: amount,
			date,
			type,
		});

		if (!validation.success) {
			setLocalErrors(validation.fieldErrors);
			setLocalErrorBanner(validation.message);
			return;
		}

		const res = await dispatch({
			total: validation.data.total,
			amount: validation.data.total,
			date: validation.data.date,
			type: validation.data.type,
			student_id: student?.id,
		});

		if (res?.success) {
			triggerPrint();
		}
	};

	const numericAmount = Number(amount);
	const previewAmount =
		Number.isFinite(numericAmount) && numericAmount > 0 ? numericAmount : 0;

	return (
		<div className="w-full space-y-4">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<h6 className="font-display text-sm font-semibold text-foreground">{t("inscriptionFee")}</h6>
				<div className="flex flex-wrap items-center gap-2">
					<ActionButton
						type="button"
						size="sm"
						loading={isPending}
						onClick={handlePay}
					>
						{t("payAction")}
					</ActionButton>
					<ActionButton
						type="button"
						variant="secondary"
						size="sm"
						disabled={isPending}
						onClick={() => next?.()}
					>
						{t("next")}
					</ActionButton>
					<ActionButton
						type="button"
						variant="ghost"
						size="sm"
						disabled={isPending}
						onClick={() => hide?.()}
					>
						<i className="fa-solid fa-close" aria-hidden="true" />
						<span>{t("cancel")}</span>
					</ActionButton>
				</div>
			</div>

			<FormErrorBanner message={bannerMessage} />

			<div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
				<div>
					<label className={labelCls} htmlFor="student-fee-amount">
						{t("amount")}
					</label>
					<input
						id="student-fee-amount"
						type="number"
						min={1}
						step="any"
						onWheel={(event) => event.target.blur()}
						className={inputCls}
						placeholder={t("amount")}
						onChange={(event) => {
							setAmount(event.target.value);
							if (mergedErrors.total) setLocalErrors((prev) => ({ ...prev, total: undefined }));
						}}
						value={amount}
					/>
					<FieldError error={mergedErrors.total} />
				</div>

				<div>
					<label className={labelCls} htmlFor="student-fee-date">
						{t("dateLabel")}
					</label>
					<input
						id="student-fee-date"
						type="date"
						className={inputCls}
						value={date}
						onChange={(event) => {
							setDate(event.target.value);
							if (mergedErrors.date) setLocalErrors((prev) => ({ ...prev, date: undefined }));
						}}
					/>
					<FieldError error={mergedErrors.date} />
				</div>

				<div>
					<label className={labelCls} htmlFor="student-fee-type">
						{t("typeLabel")}
					</label>
					<input
						id="student-fee-type"
						type="text"
						className={inputCls}
						value={type}
						onChange={(event) => {
							setType(event.target.value);
							if (mergedErrors.type) setLocalErrors((prev) => ({ ...prev, type: undefined }));
						}}
					/>
					<FieldError error={mergedErrors.type} />
				</div>
			</div>

			<div ref={receiptRef} className="w-full overflow-auto">
				<FeeInscriptionReceipt receipt={{ student, amount: previewAmount }} />
			</div>
		</div>
	);
}
