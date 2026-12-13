import { useState } from "react";
import { z } from "zod";
import { SelectOption } from "@/Components/Dropdowns/SelectOption";
import { ActionButton, FieldError, FormErrorBanner } from "@/Components/Resilience";
import { useAsyncAction } from "@/hooks/useAsyncAction.js";
import { useStudentOptions, useGroupOptions } from "@/hooks/useFilters.js";
import { fetchCheckouts } from "@/services/financials.js";

const filterSchema = z
	.object({
		start_date: z.string().optional().default(""),
		end_date: z.string().optional().default(""),
	})
	.refine(
		(data) => !(data.start_date && data.end_date && data.start_date > data.end_date),
		{
			message: "End date must be on or after start date",
			path: ["end_date"],
		}
	);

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
		<form onSubmit={handleSubmit} noValidate className="flex w-full min-w-[280px] flex-col gap-4 p-2 sm:min-w-[460px]">
			<FormErrorBanner message={!Object.keys(fieldErrors).length ? error : ""} />

			<div>
				<label className="block text-xs font-semibold uppercase text-foreground" htmlFor="checkouts-filter-search">
					Search
				</label>
				<div className="mt-1.5 flex items-center justify-between gap-2 rounded-lg border border-border bg-canvas px-3 py-2 shadow-sm">
					<input
						id="checkouts-filter-search"
						className="w-full bg-transparent text-sm text-foreground placeholder:text-placeholder focus:outline-none"
						type="text"
						placeholder="Search checkouts..."
						value={draftSearch}
						onChange={(event) => setDraftSearch(event.target.value)}
					/>
					<i className="fa-solid fa-search text-xs text-muted" />
				</div>
			</div>

			<div>
				<label className="block text-xs font-semibold uppercase text-foreground" htmlFor="checkouts-filter-type">
					Period ({draftType})
				</label>
				<select
					id="checkouts-filter-type"
					className="mt-1.5 w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-foreground shadow-sm focus:border-primary focus:outline-none"
					value={draftType}
					onChange={(event) => setDraftType(event.target.value)}
				>
					<option value="all">all</option>
					<option value="year">last year</option>
					<option value="month">last month</option>
					<option value="day">last day</option>
				</select>
			</div>

			<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
				<div>
					<label className="mb-1.5 block text-xs font-semibold uppercase text-foreground">
						Group Filter
					</label>
					<SelectOption
						value={draftGroupId}
						onChange={(option) => setDraftGroupId(option?.id ?? "")}
						data={groups}
						page={groupPage}
						setPage={setGroupPage}
						withPagination={true}
						setSearch={setGroupSearch}
						lastPage={lastGroupPage}
					/>
				</div>

				<div>
					<label className="mb-1.5 block text-xs font-semibold uppercase text-foreground">
						Student Filter
					</label>
					<SelectOption
						value={draftStudentId}
						onChange={(option) => setDraftStudentId(option?.id ?? "")}
						data={students}
						page={studentPage}
						setPage={setStudentPage}
						withPagination={true}
						setSearch={setStudentSearch}
						lastPage={lastStudentPage}
					/>
				</div>

				<div>
					<label className="block text-xs font-semibold uppercase text-foreground" htmlFor="checkouts-filter-start">
						Start Date
					</label>
					<input
						id="checkouts-filter-start"
						className="mt-1.5 w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-foreground shadow-sm focus:border-primary focus:outline-none"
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
					<label className="block text-xs font-semibold uppercase text-foreground" htmlFor="checkouts-filter-end">
						End Date
					</label>
					<input
						id="checkouts-filter-end"
						className="mt-1.5 w-full rounded-lg border border-border bg-canvas px-3 py-2 text-sm text-foreground shadow-sm focus:border-primary focus:outline-none"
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

			<div className="flex flex-wrap items-center justify-end gap-3 pt-2">
				<ActionButton type="button" variant="secondary" disabled={isPending} onClick={handleReset}>
					Reset
				</ActionButton>
				<ActionButton
					type="submit"
					loading={isPending}
					loadingText="Applying..."
					className="flex-1 uppercase sm:flex-none"
				>
					Save
				</ActionButton>
			</div>
		</form>
	);
}
