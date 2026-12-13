import { useEffect, useState } from "react";
import { z } from "zod";
import moment from "moment/moment";
import { SelectOption } from "@/Components/Dropdowns/SelectOption";
import { createDawaratSession } from "@/services/sessions.js";
import { fetchAllDawarats } from "@/services/dawarat.js";
import { useAsyncAction } from "@/hooks/useAsyncAction.js";
import { ActionButton, FieldError, FormErrorBanner } from "@/Components/Resilience";
import { validateSchema } from "@/utils/validation.js";

const sessionSchema = z.object({
	group_id: z
		.union([z.string(), z.number()], { required_error: "Dawarat is required" })
		.transform((val) => String(val ?? "").trim())
		.refine((val) => val.length > 0, "Dawarat is required"),
	repeating: z.enum(["weekly", "monthly", "once"], {
		message: "Select a session repeating type",
	}),
});

export function SessionForm({ selectedInfo, setForm, getSessions, defaultGroup }) {
	const [repeating, setRepeating] = useState("");
	const [group, setGroup] = useState(defaultGroup ?? {});
	const [groups, setGroups] = useState([]);
	const [groupPage, setGroupPage] = useState(1);
	const [lastGroupPage, setLastGroupPage] = useState(1);
	const [groupSearch, setGroupSearch] = useState("");
	const [clientErrors, setClientErrors] = useState({});
	const [clientBanner, setClientBanner] = useState("");

	const {
		execute,
		isPending,
		error: serverError,
		fieldErrors: serverFieldErrors,
	} = useAsyncAction(
		({ group_id, payload }) => createDawaratSession(group_id, payload),
		{
			successMessage: "New Session Added",
			toastOnError: true,
			onSuccess: async () => {
				setForm(false);
				await getSessions?.();
			},
		}
	);

	const clearFieldError = (field) => {
		if (clientErrors[field]) {
			setClientErrors((prev) => {
				const next = { ...prev };
				delete next[field];
				return next;
			});
		}
		if (clientBanner) setClientBanner("");
	};

	useEffect(() => {
		if (defaultGroup) {
			setGroup(defaultGroup);
			return;
		}
		let cancelled = false;
		fetchAllDawarats({ page: groupPage, search: groupSearch })
			.then((res) => {
				if (cancelled) return;
				setGroups(
					(res.data ?? []).map((item) => ({
						...item,
						label: [
							item.teacher?.user?.firstname,
							item.module,
							item.type,
							item.level?.education,
							item.level?.year,
							item.level?.specialty,
						]
							.filter(Boolean)
							.join(" "),
					}))
				);
				setLastGroupPage(res.last_page ?? 1);
			})
			.catch(() => {});

		return () => {
			cancelled = true;
		};
	}, [defaultGroup, groupSearch, groupPage]);

	const hasClientErrors = Object.keys(clientErrors).length > 0;
	const fieldErrors = hasClientErrors ? clientErrors : serverFieldErrors ?? {};
	const bannerError = clientBanner || (!hasClientErrors ? serverError : "");

	const handleSubmit = async (event) => {
		event.preventDefault();
		const validation = validateSchema(sessionSchema, {
			group_id: group?.id ?? "",
			repeating,
		});

		if (!validation.success) {
			setClientErrors(validation.fieldErrors);
			setClientBanner(validation.message);
			return;
		}

		setClientErrors({});
		setClientBanner("");

		await execute({
			group_id: validation.data.group_id,
			payload: {
				starts_at: selectedInfo?.startStr,
				ends_at: selectedInfo?.endStr,
				repeating: validation.data.repeating,
				group_id: validation.data.group_id,
			},
		});
	};

	return (
		<div className="flex-auto p-4 min-w-96">
			<form onSubmit={handleSubmit} noValidate>
				<FormErrorBanner message={bannerError} className="mb-3" />

				<div className="flex flex-wrap">
					<h6 className="text-foreground uppercase font-semibold">
						{moment(selectedInfo?.startStr).format("dddd HH:mm")}
						{" - "}
						{moment(selectedInfo?.endStr).format("HH:mm")}
					</h6>
					<div className="w-full my-2">
						{!defaultGroup && (
							<div className="w-full">
								<label className="block uppercase text-foreground font-bold">Dawarat</label>
								<SelectOption
									value={group}
									onChange={(option) => {
										setGroup(option || {});
										clearFieldError("group_id");
									}}
									data={groups}
									page={groupPage}
									setPage={setGroupPage}
									withPagination={true}
									lastPage={lastGroupPage}
									setSearch={setGroupSearch}
								/>
								<FieldError error={fieldErrors.group_id} />
							</div>
						)}
						<div className="w-full my-2">
							<label className="block uppercase text-foreground font-bold" htmlFor="dawarat-session-repeating">
								repeating
							</label>
							<select
								id="dawarat-session-repeating"
								className="p-2 my-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
								onChange={(e) => {
									setRepeating(e.target.value);
									clearFieldError("repeating");
								}}
								value={repeating}
							>
								<option value="">Select Session Type</option>
								<option value="weekly">Weekly</option>
								<option value="monthly">Monthly</option>
								<option value="once">One-time</option>
							</select>
							<FieldError error={fieldErrors.repeating} />
						</div>
					</div>
				</div>
				<div className="flex justify-center w-full my-4">
					<ActionButton
						type="submit"
						loading={isPending}
						loadingText="Adding..."
						className="w-full py-2.5 font-bold uppercase"
					>
						add session
					</ActionButton>
				</div>
			</form>
		</div>
	);
}
