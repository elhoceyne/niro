import { useEffect, useMemo, useState } from "react";
import { useAtomValue } from "jotai";
import moment from "moment";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { ActionButton, FieldError, FormErrorBanner } from "@/Components/Resilience";
import {
	activeDepartmentIdAtom,
	activeSchoolIdAtom,
	schoolsAtom,
} from "@/config/tenantAtoms.js";
import { useDepartments } from "@/hooks/useDepartments.js";
import { useExpenseMutation } from "@/hooks/useFinancials.js";
import { validateSchema } from "@/utils/validation.js";

const inputCls =
	"mt-1.5 w-full rounded-xl border bg-md-surface-lowest px-3.5 py-2.5 text-sm text-foreground placeholder:text-placeholder transition-colors duration-150 focus:outline-none focus:ring-2";

const fieldStateCls = (hasError) =>
	hasError
		? "border-danger focus:border-danger focus:ring-danger/20"
		: "border-md-outline-variant focus:border-primary focus:ring-primary/20";

export function ExpenseForm({ action, data, hide }) {
	const { t } = useTranslation();
	const activeSchoolId = useAtomValue(activeSchoolIdAtom);
	const activeDepartmentId = useAtomValue(activeDepartmentIdAtom);
	const schools = useAtomValue(schoolsAtom);
	const { departments: fetchedDepartments } = useDepartments(activeSchoolId);

	const activeSchool = useMemo(
		() => (schools || []).find((s) => String(s.id) === String(activeSchoolId)) || null,
		[schools, activeSchoolId]
	);
	const departmentOptions = useMemo(() => {
		if (Array.isArray(fetchedDepartments) && fetchedDepartments.length > 0) {
			return fetchedDepartments;
		}
		return Array.isArray(activeSchool?.departments) ? activeSchool.departments : [];
	}, [fetchedDepartments, activeSchool]);

	const [type, setType] = useState("");
	const [description, setDescription] = useState("");
	const [total, setTotal] = useState("");
	const [date, setDate] = useState(() => moment().format("YYYY-MM-DD"));
	const [departmentId, setDepartmentId] = useState(() => activeDepartmentId ?? "");
	const [validationErrors, setValidationErrors] = useState({});
	const [validationMessage, setValidationMessage] = useState("");

	const expenseSchema = useMemo(
		() =>
			z.object({
				total: z.coerce
					.number({ error: t("expenseAmountNumberError") })
					.refine((n) => Number.isFinite(n) && n > 0, t("expenseAmountPositiveError")),
				type: z
					.string({ error: t("expenseTypeRequired") })
					.trim()
					.min(1, t("expenseTypeRequired")),
				date: z
					.string({ error: t("expenseDateRequired") })
					.trim()
					.refine((val) => moment(val, "YYYY-MM-DD", true).isValid(), t("expenseDateInvalid")),
				description: z
					.string({ error: t("expenseDescriptionRequired") })
					.trim()
					.min(1, t("expenseDescriptionRequired")),
			}),
		[t]
	);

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
			setDepartmentId(data.department_id ?? "");
		} else {
			setType("");
			setTotal("");
			setDescription("");
			setDate(moment().format("YYYY-MM-DD"));
			setDepartmentId(activeDepartmentId ?? "");
		}
		setValidationErrors({});
		setValidationMessage("");
	}, [action, data, activeDepartmentId]);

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
			setValidationMessage(t("missingExpenseId"));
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
			department_id: departmentId || null,
		});
	};

	return (
		<div className="w-full">
			<form onSubmit={submit} noValidate className="space-y-4">
				<FormErrorBanner message={bannerMessage} />

				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
					<div>
						<label className="block text-xs font-medium text-foreground" htmlFor="expense-total">
							{t("amount")}
						</label>
						<input
							id="expense-total"
							type="number"
							min="0"
							step="any"
							data-label="expense-total-input"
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
							{t("colType")}
						</label>
						<input
							id="expense-type"
							type="text"
							data-label="expense-type-input"
							aria-invalid={Boolean(mergedFieldErrors.type) || undefined}
							className={`${inputCls} ${fieldStateCls(mergedFieldErrors.type)}`}
							placeholder={t("expenseTypePlaceholder")}
							onChange={(e) => {
								setType(e.target.value);
								clearFieldError("type");
							}}
							value={type}
						/>
						<FieldError error={mergedFieldErrors.type} />
					</div>
				</div>

				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
					<div>
						<label className="block text-xs font-medium text-foreground" htmlFor="expense-date">
							{t("colDate")}
						</label>
						<input
							id="expense-date"
							type="date"
							data-label="expense-date"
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
						<label className="block text-xs font-medium text-foreground" htmlFor="expense-department">
							{t("expenseScopeLabel")}
						</label>
						<select
							id="expense-department"
							data-label="expense-department"
							aria-invalid={Boolean(mergedFieldErrors.department_id) || undefined}
							className={`${inputCls} ${fieldStateCls(mergedFieldErrors.department_id)}`}
							value={departmentId}
							onChange={(e) => {
								setDepartmentId(e.target.value);
								clearFieldError("department_id");
							}}
						>
							<option value="">{t("expenseScopeSchoolWide")}</option>
							{departmentOptions.map((dept) => (
								<option key={dept.id} value={dept.id}>
									{dept.name}
								</option>
							))}
						</select>
						<FieldError error={mergedFieldErrors.department_id} />
					</div>
				</div>

				<div>
					<label className="block text-xs font-medium text-foreground" htmlFor="expense-description">
						{t("colDescription")}
					</label>
					<textarea
						id="expense-description"
						rows={3}
						data-label="expense-description-input"
						aria-invalid={Boolean(mergedFieldErrors.description) || undefined}
						className={`${inputCls} ${fieldStateCls(mergedFieldErrors.description)}`}
						placeholder={t("expenseDescriptionPlaceholder")}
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
							dataLabel="expense-form-cancel-btn"
							onClick={hide}
							disabled={isPending}
						>
							{t("cancel")}
						</ActionButton>
					) : null}
					<ActionButton
						type="submit"
						variant="primary"
						size="md"
						dataLabel="expense-form-submit-btn"
						loading={isPending}
						loadingText={t("saving")}
					>
						{action === "edit" ? t("saveChanges") : t("addExpense")}
					</ActionButton>
				</div>
			</form>
		</div>
	);
}
