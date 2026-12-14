import { useEffect, useState } from "react";
import moment from "moment";
import { z } from "zod";
import { ActionButton, FieldError, FormErrorBanner } from "@/Components/Resilience";
import { useExpenseMutation } from "@/hooks/useFinancials.js";
import {
	positiveNumberSchema,
	requiredString,
	validateSchema,
} from "@/utils/validation.js";

const expenseSchema = z.object({
	total: positiveNumberSchema("Amount"),
	type: requiredString("Type"),
	date: z
		.string({ required_error: "Date is required" })
		.trim()
		.refine((val) => moment(val, "YYYY-MM-DD", true).isValid(), "Enter a valid date"),
	description: requiredString("Description"),
});

const inputCls =
	"mt-1.5 w-full rounded-xl border bg-md-surface-lowest px-3.5 py-2.5 text-sm text-foreground placeholder:text-placeholder transition-colors duration-150 focus:outline-none focus:ring-2";

const fieldStateCls = (hasError) =>
	hasError
		? "border-danger focus:border-danger focus:ring-danger/20"
		: "border-md-outline-variant focus:border-primary focus:ring-primary/20";

export function ExpenseForm({ action, data, hide }) {
	const [type, setType] = useState("");
	const [description, setDescription] = useState("");
	const [total, setTotal] = useState("");
	const [date, setDate] = useState(() => moment().format("YYYY-MM-DD"));
	const [validationErrors, setValidationErrors] = useState({});
	const [validationMessage, setValidationMessage] = useState("");

	const {
		dispatch,
		isPending,
		error: serverError,
		fieldErrors: serverFieldErrors,
	} = useExpenseMutation(action, hide);

	useEffect(() => {
		if (action === "edit" && data) {
			setType(data.type ?? "");
			setTotal(data.total ?? "");
			setDescription(data.description ?? "");
			setDate(
				data.date ? moment(data.date).format("YYYY-MM-DD") : moment().format("YYYY-MM-DD")
			);
		} else {
			setType("");
			setTotal("");
			setDescription("");
			setDate(moment().format("YYYY-MM-DD"));
		}
		setValidationErrors({});
		setValidationMessage("");
	}, [action, data]);

	const mergedFieldErrors = {
		...serverFieldErrors,
		...validationErrors,
	};

	const bannerMessage =
		validationMessage || (!Object.keys(mergedFieldErrors).length ? serverError : "");

	const clearFieldError = (field) => {
		if (validationErrors[field]) {
			setValidationErrors((prev) => {
				const next = { ...prev };
				delete next[field];
				return next;
			});
		}
		if (validationMessage) setValidationMessage("");
	};

	const submit = async (event) => {
		event?.preventDefault();
		if (isPending) return;

		const validation = validateSchema(expenseSchema, {
			total,
			type,
			date,
			description,
		});

		if (!validation.success) {
			setValidationErrors(validation.fieldErrors);
			setValidationMessage(validation.message);
			return;
		}

		if (action === "edit" && !data?.id) {
			setValidationMessage("Missing expense identifier for update.");
			return;
		}

		setValidationErrors({});
		setValidationMessage("");

		await dispatch({
			...(action === "edit" ? { id: data.id } : {}),
			type: validation.data.type,
			total: validation.data.total,
			date: validation.data.date,
			description: validation.data.description,
		});
	};

	return (
		<div className="w-full">
			<form onSubmit={submit} noValidate className="space-y-4">
				<FormErrorBanner message={bannerMessage} />

				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
					<div>
						<label className="block text-xs font-medium text-foreground" htmlFor="expense-total">
							Amount
						</label>
						<input
							id="expense-total"
							type="number"
							min="0"
							step="any"
							aria-invalid={Boolean(mergedFieldErrors.total) || undefined}
							onWheel={(e) => e.target.blur()}
							className={`font-mono-num ${inputCls} ${fieldStateCls(mergedFieldErrors.total)}`}
							placeholder="0.00"
							onChange={(e) => {
								setTotal(e.target.value);
								clearFieldError("total");
							}}
							value={total}
						/>
						<FieldError error={mergedFieldErrors.total} />
					</div>

					<div>
						<label className="block text-xs font-medium text-foreground" htmlFor="expense-type">
							Type
						</label>
						<input
							id="expense-type"
							type="text"
							aria-invalid={Boolean(mergedFieldErrors.type) || undefined}
							className={`${inputCls} ${fieldStateCls(mergedFieldErrors.type)}`}
							placeholder="e.g. Supplies, Utilities"
							onChange={(e) => {
								setType(e.target.value);
								clearFieldError("type");
							}}
							value={type}
						/>
						<FieldError error={mergedFieldErrors.type} />
					</div>
				</div>

				<div>
					<label className="block text-xs font-medium text-foreground" htmlFor="expense-date">
						Date
					</label>
					<input
						id="expense-date"
						type="date"
						aria-invalid={Boolean(mergedFieldErrors.date) || undefined}
						className={`font-mono-num ${inputCls} ${fieldStateCls(mergedFieldErrors.date)}`}
						onChange={(e) => {
							setDate(e.target.value);
							clearFieldError("date");
						}}
						value={date}
					/>
					<FieldError error={mergedFieldErrors.date} />
				</div>

				<div>
					<label className="block text-xs font-medium text-foreground" htmlFor="expense-description">
						Description
					</label>
					<textarea
						id="expense-description"
						rows={3}
						aria-invalid={Boolean(mergedFieldErrors.description) || undefined}
						className={`${inputCls} ${fieldStateCls(mergedFieldErrors.description)}`}
						placeholder="Add details about this expense"
						value={description}
						onChange={(e) => {
							setDescription(e.target.value);
							clearFieldError("description");
						}}
					/>
					<FieldError error={mergedFieldErrors.description} />
				</div>

				<div className="flex items-center justify-end gap-2 border-t border-md-outline-variant pt-4">
					{hide ? (
						<ActionButton
							type="button"
							variant="secondary"
							size="md"
							onClick={hide}
							disabled={isPending}
						>
							Cancel
						</ActionButton>
					) : null}
					<ActionButton
						type="submit"
						variant="primary"
						size="md"
						loading={isPending}
						loadingText="Saving..."
					>
						{action === "edit" ? "Save changes" : "Add expense"}
					</ActionButton>
				</div>
			</form>
		</div>
	);
}
