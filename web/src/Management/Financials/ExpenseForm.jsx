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
		<div className="min-w-[280px] flex-auto p-2 sm:min-w-[420px]">
			<form onSubmit={submit} noValidate className="space-y-4">
				<FormErrorBanner message={bannerMessage} />

				<div>
					<label className="block text-xs font-semibold uppercase text-foreground" htmlFor="expense-total">
						Amount
					</label>
					<input
						id="expense-total"
						type="number"
						min="0"
						step="any"
						onWheel={(e) => e.target.blur()}
						className="mt-1.5 w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-foreground placeholder:text-placeholder shadow-sm transition-all duration-150 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
						placeholder="Amount"
						onChange={(e) => {
							setTotal(e.target.value);
							clearFieldError("total");
						}}
						value={total}
					/>
					<FieldError error={mergedFieldErrors.total} />
				</div>

				<div>
					<label className="block text-xs font-semibold uppercase text-foreground" htmlFor="expense-type">
						Type
					</label>
					<input
						id="expense-type"
						type="text"
						className="mt-1.5 w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-foreground placeholder:text-placeholder shadow-sm transition-all duration-150 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
						placeholder="Type"
						onChange={(e) => {
							setType(e.target.value);
							clearFieldError("type");
						}}
						value={type}
					/>
					<FieldError error={mergedFieldErrors.type} />
				</div>

				<div>
					<label className="block text-xs font-semibold uppercase text-foreground" htmlFor="expense-date">
						Date
					</label>
					<input
						id="expense-date"
						type="date"
						className="mt-1.5 w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-foreground shadow-sm transition-all duration-150 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
						onChange={(e) => {
							setDate(e.target.value);
							clearFieldError("date");
						}}
						value={date}
					/>
					<FieldError error={mergedFieldErrors.date} />
				</div>

				<div>
					<label className="block text-xs font-semibold uppercase text-foreground" htmlFor="expense-description">
						Description
					</label>
					<textarea
						id="expense-description"
						rows={3}
						className="mt-1.5 w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-foreground placeholder:text-placeholder shadow-sm transition-all duration-150 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
						placeholder="Description"
						value={description}
						onChange={(e) => {
							setDescription(e.target.value);
							clearFieldError("description");
						}}
					/>
					<FieldError error={mergedFieldErrors.description} />
				</div>

				<div className="pt-2">
					<ActionButton
						type="submit"
						loading={isPending}
						loadingText="Saving..."
						className="w-full uppercase"
					>
						Save
					</ActionButton>
				</div>
			</form>
		</div>
	);
}
