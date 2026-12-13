import { useState } from "react";
import { z } from "zod";
import {
	ActionButton,
	FieldError,
	FormErrorBanner,
	SafeBoundary,
	TableSkeleton,
} from "@/Components/Resilience";
import { useUnenrolledGroups, useRegisterInGroups } from "@/hooks/useStudents.js";
import { nonNegativeNumberSchema, validateSchema } from "@/utils/validation.js";

export function GroupRegister({ student, hide, setStep }) {
	const [groups, setGroups] = useState({});
	const [rowErrors, setRowErrors] = useState({});
	const [formError, setFormError] = useState("");

	const other_groups = useUnenrolledGroups(student?.id);
	const { register, isPending, error } = useRegisterInGroups(student?.id, hide);

	const handleRegister = async () => {
		setRowErrors({});
		setFormError("");

		const nextErrors = {};
		const sanitizedGroups = {};

		for (const key of Object.keys(groups)) {
			const group = groups[key];
			const restSession = group.rest_session ?? 0;
			const maxPrice =
				((group.price_per_month ?? 0) / (group.nb_session || 1)) * restSession;

			const schema = z.object({
				discount: nonNegativeNumberSchema("Discount").refine(
					(d) => d <= maxPrice,
					`Discount cannot exceed ${maxPrice.toFixed(2)}`
				),
			});

			const validation = validateSchema(schema, {
				discount: group.discount === "" ? 0 : group.discount ?? 0,
			});

			if (!validation.success) {
				nextErrors[key] = validation.message;
			} else {
				sanitizedGroups[key] = {
					...group,
					discount: validation.data.discount,
				};
			}
		}

		if (Object.keys(nextErrors).length > 0) {
			setRowErrors(nextErrors);
			setFormError(Object.values(nextErrors)[0]);
			return;
		}

		await register(sanitizedGroups);
	};

	const bannerMessage = formError || error || other_groups.error;

	return (
		<SafeBoundary>
			<div className="space-y-4">
				<div className="flex flex-wrap items-center justify-between gap-3">
					<h6 className="font-bold uppercase text-foreground">Registration Form</h6>
					<div className="flex items-center gap-3">
						{Object.keys(groups).length > 0 && (
							<ActionButton
								type="button"
								loading={isPending}
								onClick={handleRegister}
								className="font-bold uppercase"
							>
								Register Group Now
							</ActionButton>
						)}
						<ActionButton
							type="button"
							variant="secondary"
							disabled={isPending}
							onClick={() => setStep?.("groups")}
							className="font-bold uppercase"
						>
							<i className="fa-solid fa-close" />
							<span>Cancel</span>
						</ActionButton>
					</div>
				</div>

				<FormErrorBanner message={bannerMessage} />

				{other_groups.isLoading ? (
					<TableSkeleton rows={5} columns={6} />
				) : (
					<div className="max-h-96 overflow-auto rounded-lg border border-border">
						<table className="w-full border-collapse items-center bg-transparent">
							<thead>
								<tr className="border-b border-border bg-surface-elevated">
									<th className="px-3 py-2.5 text-left text-xs font-semibold uppercase whitespace-nowrap text-foreground">
										Name
									</th>
									<th className="px-3 py-2.5 text-left text-xs font-semibold uppercase whitespace-nowrap text-foreground">
										Capacity
									</th>
									<th className="px-3 py-2.5 text-left text-xs font-semibold uppercase whitespace-nowrap text-foreground">
										Teacher
									</th>
									<th className="px-3 py-2.5 text-left text-xs font-semibold uppercase whitespace-nowrap text-foreground">
										Price
									</th>
									<th className="px-3 py-2.5 text-left text-xs font-semibold uppercase whitespace-nowrap text-foreground">
										Number of Rest Sessions
									</th>
									<th className="px-3 py-2.5 text-left text-xs font-semibold uppercase whitespace-nowrap text-foreground">
										Discount
									</th>
									<th className="px-3 py-2.5 text-left text-xs font-semibold uppercase whitespace-nowrap text-foreground">
										Total
									</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-border">
								{other_groups.length === 0 ? (
									<tr>
										<td colSpan={7} className="px-4 py-6 text-center text-sm text-muted">
											No available groups to register.
										</td>
									</tr>
								) : (
									other_groups.map((other_group, idx) => {
										const restSessions =
											(other_group.nb_session ?? 0) - (other_group.current_nb_session ?? 0) + 1;
										const selected = groups[other_group.id];
										const baseTotal =
											((other_group.price_per_month ?? 0) / (other_group.nb_session || 1)) *
											restSessions;

										return (
											<tr key={other_group.id ?? idx} className="bg-surface">
												<td className="px-3 py-2.5 text-left align-middle whitespace-nowrap">
													<div className="flex items-center gap-3">
														<input
															type="checkbox"
															checked={Boolean(selected)}
															className="h-4 w-4 rounded border-border text-primary focus:ring-2 focus:ring-primary"
															onChange={(event) => {
																setGroups((prev) => {
																	const newGroups = { ...prev };
																	if (event.target.checked) {
																		newGroups[other_group.id] = {
																			...other_group,
																			rest_session: restSessions,
																			discount: 0,
																		};
																	} else {
																		delete newGroups[other_group.id];
																	}
																	return newGroups;
																});
																setRowErrors((prev) => ({
																	...prev,
																	[other_group.id]: undefined,
																}));
															}}
														/>
														<span className="font-bold text-foreground">
															{other_group.name}
														</span>
													</div>
												</td>
												<td className="px-3 py-2.5 text-left align-middle whitespace-nowrap">
													{other_group.students?.length ?? 0} / {other_group.capacity}
												</td>
												<td className="px-3 py-2.5 text-left align-middle whitespace-nowrap">
													{other_group.teacher?.user?.firstname}
												</td>
												<td className="px-3 py-2.5 text-left align-middle whitespace-nowrap">
													{other_group.price_per_month}
												</td>
												<td className="px-3 py-2.5 text-left align-middle whitespace-nowrap">
													{restSessions}
												</td>
												<td className="px-3 py-2.5 text-left align-middle whitespace-nowrap">
													{selected ? (
														<div>
															<input
																type="number"
																onWheel={(event) => event.target.blur()}
																className="w-24 rounded border border-border bg-canvas px-2 py-1 text-sm text-foreground"
																value={selected.discount ?? 0}
																max={baseTotal}
																min={0}
																onChange={(event) => {
																	const raw = event.target.value;
																	setGroups((prev) => ({
																		...prev,
																		[other_group.id]: {
																			...prev[other_group.id],
																			discount: raw === "" ? "" : Number(raw),
																		},
																	}));
																	setRowErrors((prev) => ({
																		...prev,
																		[other_group.id]: undefined,
																	}));
																}}
															/>
															<FieldError error={rowErrors[other_group.id]} />
														</div>
													) : (
														<span className="text-xs text-muted">Select the group first</span>
													)}
												</td>
												<td className="px-3 py-2.5 text-left align-middle whitespace-nowrap font-medium">
													{selected
														? Math.max(0, baseTotal - Number(selected.discount || 0))
														: other_group.price_per_month}
												</td>
											</tr>
										);
									})
								)}
							</tbody>
						</table>
					</div>
				)}
			</div>
		</SafeBoundary>
	);
}
