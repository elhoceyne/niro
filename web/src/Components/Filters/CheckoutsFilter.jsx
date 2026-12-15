import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { SelectOption } from "@/Components/Dropdowns/SelectOption";
import { ActionButton, FieldError, FormErrorBanner } from "@/Components/Resilience";
import { SearchInput } from "@/Components/UI/Primitives";
import { useAsyncAction } from "@/hooks/useAsyncAction.js";
import { useStudentOptions, useGroupOptions } from "@/hooks/useFilters.js";
import { fetchCheckouts } from "@/services/financials.js";

export function CheckoutsFilter({
	hide,
	setCheckouts,
	group_id,
	student_id,
	search,
	sortBy,
	sortDirection,
	setGroupId,
	setStudentId,
	setSearch,
	type,
	end_date,
	start_date,
	setTotalPages,
	setType,
	setEndDate,
	setStartDate,
}) {
	const { t } = useTranslation();
	const filterSchema = useMemo(
		() =>
			z
				.object({
					start_date: z.string().optional().default(""),
					end_date: z.string().optional().default(""),
				})
				.refine(
					(data) => !(data.start_date && data.end_date && data.start_date > data.end_date),
					{
						message: t("endDateAfterStartError"),
						path: ["end_date"],
					}
				),
		[t]
	);
	const [draftSearch, setDraftSearch] = useState(search ?? "");
	const [draftType, setDraftType] = useState(type ?? "all");
	const [draftGroupId, setDraftGroupId] = useState(group_id ?? "");
	const [draftStudentId, setDraftStudentId] = useState(student_id ?? "");
	const [draftStartDate, setDraftStartDate] = useState(start_date ?? "");
	const [draftEndDate, setDraftEndDate] = useState(end_date ?? "");

	const {
		students,
		page: studentPage,
		setPage: setStudentPage,
		lastPage: lastStudentPage,
		setSearch: setStudentSearch,
	} = useStudentOptions();
	const {
		groups,
		page: groupPage,
		setPage: setGroupPage,
		lastPage: lastGroupPage,
		setSearch: setGroupSearch,
	} = useGroupOptions();

	const { execute, isPending, error, fieldErrors, setFieldErrors, setError } = useAsyncAction(
		async () => {
			const params = {
				sortBy,
				sortDirection,
				search: draftSearch,
				group_id: draftGroupId,
				student_id: draftStudentId,
				start_date: draftStartDate,
				end_date: draftEndDate,
				type: draftType,
			};
			const result = await fetchCheckouts(params);
			setSearch?.(draftSearch);
			setType?.(draftType);
			setGroupId?.(draftGroupId);
			setStudentId?.(draftStudentId);
			setStartDate?.(draftStartDate);
			setEndDate?.(draftEndDate);
			setCheckouts?.(Array.isArray(result) ? result : (result?.data ?? []));
			setTotalPages?.(result?.last_page);
			return result;
		},
		{
			schema: filterSchema,
			toastOnError: true,
			onSuccess: () => hide?.(),
		}
	);

	const handleSubmit = async (event) => {
		event.preventDefault();
		await execute({
			start_date: draftStartDate,
			end_date: draftEndDate,
		});
	};

	const handleReset = () => {
		setDraftSearch("");
		setDraftType("all");
		setDraftGroupId("");
		setDraftStudentId("");
		setDraftStartDate("");
		setDraftEndDate("");
		setFieldErrors({});
		setError("");
	};

	return (
		<form onSubmit={handleSubmit} noValidate className="flex w-full flex-col gap-4">
			<FormErrorBanner message={!Object.keys(fieldErrors).length ? error : ""} />

			<div>
				<label className="block text-xs font-medium text-foreground" htmlFor="checkouts-filter-search">
					{t("commonSearch")}
				</label>
				<SearchInput
					id="checkouts-filter-search"
					className="mt-1.5"
					placeholder={t("searchCheckoutsPlaceholder")}
					value={draftSearch}
					onChange={(val) => setDraftSearch(val)}
				/>
			</div>

			<div>
				<label className="block text-xs font-medium text-foreground" htmlFor="checkouts-filter-type">
					{t("periodLabel")}
				</label>
				<select
					id="checkouts-filter-type"
					className="mt-1.5 h-9 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 text-sm text-foreground transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
					value={draftType}
					onChange={(event) => setDraftType(event.target.value)}
				>
					<option value="all">{t("all")}</option>
					<option value="year">{t("lastYear")}</option>
					<option value="month">{t("lastMonth")}</option>
					<option value="day">{t("lastDay")}</option>
				</select>
			</div>

			<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
				<div>
					<label className="mb-1.5 block text-xs font-medium text-foreground">
						{t("groupFilterLabel")}
					</label>
					<SelectOption
						value={draftGroupId}
						onChange={(option) => setDraftGroupId(option?.id ?? "")}
						placeholder={t("allGroups")}
						data={groups}
						page={groupPage}
						setPage={setGroupPage}
						withPagination={true}
						setSearch={setGroupSearch}
						lastPage={lastGroupPage}
					/>
				</div>

				<div>
					<label className="mb-1.5 block text-xs font-medium text-foreground">
						{t("studentFilterLabel")}
					</label>
					<SelectOption
						value={draftStudentId}
						onChange={(option) => setDraftStudentId(option?.id ?? "")}
						placeholder={t("allStudents")}
						data={students}
						page={studentPage}
						setPage={setStudentPage}
						withPagination={true}
						setSearch={setStudentSearch}
						lastPage={lastStudentPage}
					/>
				</div>

				<div>
					<label className="block text-xs font-medium text-foreground" htmlFor="checkouts-filter-start">
						{t("startDateLabel")}
					</label>
					<input
						id="checkouts-filter-start"
						className="mt-1.5 h-9 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 text-sm text-foreground transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
						type="date"
						value={draftStartDate}
						onChange={(event) => {
							setDraftStartDate(event.target.value);
							if (fieldErrors.end_date) setFieldErrors((prev) => ({ ...prev, end_date: undefined }));
						}}
					/>
					<FieldError error={fieldErrors.start_date} />
				</div>

				<div>
					<label className="block text-xs font-medium text-foreground" htmlFor="checkouts-filter-end">
						{t("endDateLabel")}
					</label>
					<input
						id="checkouts-filter-end"
						className="mt-1.5 h-9 w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 text-sm text-foreground transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
						type="date"
						value={draftEndDate}
						onChange={(event) => {
							setDraftEndDate(event.target.value);
							if (fieldErrors.end_date) setFieldErrors((prev) => ({ ...prev, end_date: undefined }));
						}}
					/>
					<FieldError error={fieldErrors.end_date} />
				</div>
			</div>

			<div className="flex flex-wrap items-center justify-end gap-3 border-t border-md-outline-variant pt-4">
				<ActionButton type="button" variant="secondary" size="md" disabled={isPending} onClick={handleReset}>
					{t("reset")}
				</ActionButton>
				<ActionButton
					type="submit"
					size="md"
					loading={isPending}
					loadingText={t("applyingFilters")}
					className="flex-1 sm:flex-none"
				>
					{t("applyFilters")}
				</ActionButton>
			</div>
		</form>
	);
}
