import { useMemo, useRef, useState } from "react";
import { z } from "zod";
import { useReactToPrint } from "react-to-print";
import { CheckoutReceipt } from "@/Components/Receipts/CheckoutReceipt";
import {
	ActionButton,
	FieldError,
	FormErrorBanner,
	SafeBoundary,
	TableSkeleton,
} from "@/Components/Resilience";
import { useStudentCheckouts, usePayCheckouts, usePayBySession } from "@/hooks/useUsers.js";
import { notifySuccess } from "@/utils/feedback.js";
import { nonNegativeNumberSchema, validateSchema } from "@/utils/validation.js";

function enrichCheckouts(rawCheckouts, studentGroups, groupId) {
	const groupsById = new Map((studentGroups ?? []).map((g) => [String(g.id), g]));
	return (rawCheckouts ?? [])
		.filter((c) => !groupId || String(c.group_id ?? c.group?.id) === String(groupId))
		.map((checkout) => {
			const fallbackGroup = groupsById.get(String(checkout.group_id));
			const group = checkout.group?.teacher ? checkout.group : fallbackGroup ?? checkout.group;
			let balance = checkout.balance;
			if (balance === undefined || balance === null) {
				const pivot = group?.pivot;
				if (pivot && group) {
					const nbSessions = pivot.nb_session ?? 0;
					const pricePerMonth = group.price_per_month ?? 0;
					const discount = checkout.discount ?? 0;
					const totalSessions = group.nb_session || 1;
					balance = Math.round(((nbSessions * (pricePerMonth - discount)) / totalSessions) * 100) / 100;
				} else {
					balance = 0;
				}
			}
			return { ...checkout, group, balance };
		});
}

export function Checkouts({ student, getUser, groupId }) {
	const [receipts, setReceipts] = useState([]);
	const [step, setStep] = useState("checkouts");
	const [paid, setPaid] = useState({});
	const [groups, setGroups] = useState({});
	const [rowErrors, setRowErrors] = useState({});
	const [formError, setFormError] = useState("");
	const componentRef = useRef(null);

	const hasPreloadedCheckouts = Array.isArray(student?.checkouts);
	const {
		checkouts: remoteCheckouts,
		isLoading: remoteLoading,
		error: remoteError,
		reload,
	} = useStudentCheckouts(hasPreloadedCheckouts ? null : student?.id, groupId);

	const checkouts = useMemo(() => {
		if (hasPreloadedCheckouts) {
			return enrichCheckouts(student.checkouts, student.groups, groupId);
		}
		return remoteCheckouts ?? [];
	}, [hasPreloadedCheckouts, student?.checkouts, student?.groups, groupId, remoteCheckouts]);

	const onPaySuccess = (receipt) => {
		setReceipts((prev) => [...prev, receipt]);
		setStep("checkout-receipt");
		setGroups({});
		setPaid({});
		setRowErrors({});
		setFormError("");
	};

	const {
		dispatch: payDebt,
		isPending: payDebtPending,
		error: debtError,
	} = usePayCheckouts(onPaySuccess);
	const {
		dispatch: paySession,
		isPending: paySessionPending,
		error: sessionError,
	} = usePayBySession(student?.id, onPaySuccess);

	const loading = payDebtPending || paySessionPending;

	const handlePrint = useReactToPrint({
		contentRef: componentRef,
		onAfterPrint: () => {
			notifySuccess("Printing completed successfully.");
			if (getUser) {
				getUser();
			} else {
				reload();
			}
			setStep("checkouts");
			setReceipts([]);
		},
	});

	const handlePay = async (event) => {
		event.preventDefault();
		setRowErrors({});
		setFormError("");

		const nextErrors = {};
		const checkoutsToPay = [];

		for (const key of Object.keys(paid)) {
			const entry = paid[key];
			const original = checkouts.find((c) => String(c.id) === String(key));
			const maxPrice = Number(original?.price ?? entry.price ?? 0);
			const alreadyPaid = Number(original?.paid_price ?? 0);

			const debtRowSchema = z
				.object({
					discount: nonNegativeNumberSchema("Discount").refine(
						(d) => d <= maxPrice,
						`Discount cannot exceed ${maxPrice}`
					),
					paid_price: nonNegativeNumberSchema("Paid price").refine(
						(p) => p > 0,
						"Paid price must be greater than 0"
					),
				})
				.refine(
					(vals) => vals.paid_price <= Math.max(0, maxPrice - vals.discount - alreadyPaid),
					{
						path: ["paid_price"],
						message: "Paid price cannot exceed remaining balance",
					}
				);

			const validation = validateSchema(debtRowSchema, {
				discount: entry.discount ?? 0,
				paid_price: entry.paid_price ?? 0,
			});

			if (!validation.success) {
				nextErrors[key] = validation.message;
			} else {
				checkoutsToPay.push({
					id: key,
					paid_price: validation.data.paid_price,
					discount: validation.data.discount,
				});
			}
		}

		const groupsToPay = [];
		for (const key of Object.keys(groups)) {
			const entry = groups[key];
			const sessionRowSchema = z.object({
				paid_price: nonNegativeNumberSchema("Paid price"),
				nb_paid_session: nonNegativeNumberSchema("Sessions"),
			});
			const validation = validateSchema(sessionRowSchema, {
				paid_price: entry.paid_price ?? 0,
				nb_paid_session: entry.nb_paid_session ?? 0,
			});
			if (!validation.success) {
				nextErrors[`group-${key}`] = validation.message;
			} else {
				groupsToPay.push({
					id: key,
					paid_price: validation.data.paid_price,
					nb_paid_session: validation.data.nb_paid_session,
				});
			}
		}

		if (Object.keys(nextErrors).length > 0) {
			setRowErrors(nextErrors);
			setFormError(Object.values(nextErrors)[0]);
			return;
		}

		if (checkoutsToPay.length > 0) {
			await payDebt({ checkouts: checkoutsToPay });
		}
		if (groupsToPay.length > 0) {
			await paySession({ groups: groupsToPay });
		}
	};

	const bannerMessage = formError || debtError || sessionError || remoteError;

	if (!hasPreloadedCheckouts && remoteLoading) {
		return <TableSkeleton rows={4} columns={4} />;
	}

	return (
		<SafeBoundary>
			<div className="block w-full space-y-3">
				<FormErrorBanner message={bannerMessage} />

				{step === "checkouts" ? (
					<>
						<div className="block w-full min-w-0 overflow-x-auto rounded-lg border border-border shadow-sm">
							<table className="w-full border-collapse items-center bg-transparent">
								<thead>
									<tr className="border-b border-border bg-surface-elevated">
										<th className="px-3 py-2.5 text-left text-xs font-semibold uppercase whitespace-nowrap text-foreground">
											Group Name
										</th>
										<th className="px-3 py-2.5 text-left text-xs font-semibold uppercase whitespace-nowrap text-foreground">
											Price
										</th>
										<th className="px-3 py-2.5 text-left text-xs font-semibold uppercase whitespace-nowrap text-foreground">
											Discount
										</th>
										<th className="px-3 py-2.5 text-left text-xs font-semibold uppercase whitespace-nowrap text-foreground">
											Balance
										</th>
									</tr>
								</thead>
								<tbody className="divide-y divide-border">
									{checkouts.length === 0 ? (
										<tr>
											<td colSpan={4} className="px-4 py-6 text-center text-sm text-muted">
												No checkouts found.
											</td>
										</tr>
									) : (
										checkouts.map((checkout, idx) => {
											const remaining =
												(checkout.price ?? 0) - (checkout.discount ?? 0) - (checkout.paid_price ?? 0);
											const groupObj = checkout.group;
											const rowError = rowErrors[checkout.id] || rowErrors[`group-${groupObj?.id}`];

											return (
												<tr
													key={checkout.id ?? idx}
													className={
														checkout.balance > 0
															? "bg-surface"
															: checkout.balance < 0
																? "bg-danger/10"
																: "bg-accent/40"
													}
												>
													<td className="px-3 py-2.5 text-left align-middle whitespace-nowrap">
														<div className="flex items-center gap-3">
															{remaining > 0 ? (
																<input
																	type="checkbox"
																	checked={Boolean(paid[checkout.id])}
																	className="h-4 w-4 rounded border-border text-primary focus:ring-2 focus:ring-primary"
																	onChange={(event) => {
																		setPaid((prev) => {
																			const newPaid = { ...prev };
																			if (event.target.checked) {
																				newPaid[checkout.id] = {
																					...checkout,
																					paid_price: remaining,
																				};
																			} else {
																				delete newPaid[checkout.id];
																			}
																			return newPaid;
																		});
																	}}
																/>
															) : (
																<input
																	type="checkbox"
																	checked={Boolean(groupObj?.id && groups[groupObj.id])}
																	disabled={!groupObj?.id}
																	className="h-4 w-4 rounded border-border text-primary focus:ring-2 focus:ring-primary"
																	onChange={(event) => {
																		if (!groupObj?.id) return;
																		setGroups((prev) => {
																			const newGroup = { ...prev };
																			if (event.target.checked) {
																				newGroup[groupObj.id] = {
																					paid_price: groupObj.price_per_month ?? 0,
																					nb_paid_session: groupObj.nb_session ?? 0,
																				};
																			} else {
																				delete newGroup[groupObj.id];
																			}
																			return newGroup;
																		});
																	}}
																/>
															)}
															<div>
																<span className="font-semibold text-foreground">
																	{groupObj?.module} {groupObj?.type} {groupObj?.teacher?.user?.firstname}
																</span>
																<FieldError error={rowError} />
															</div>
														</div>
													</td>

													<td className="px-3 py-2.5 text-left align-middle whitespace-nowrap">
														{paid[checkout.id] ? (
															<div className="flex items-center gap-1">
																<button
																	type="button"
																	onClick={() => {
																		const stepAmt =
																			(checkout.price ?? 0) / (groupObj?.nb_session || 1);
																		setPaid((prev) => {
																			const next = { ...prev };
																			const current = Number(next[checkout.id]?.paid_price ?? 0);
																			next[checkout.id] = {
																				...next[checkout.id],
																				paid_price: Math.max(0, current - stepAmt),
																			};
																			return next;
																		});
																	}}
																	className="rounded border border-border bg-surface-elevated px-2 py-1 text-xs"
																>
																	-
																</button>
																<input
																	type="number"
																	onWheel={(event) => event.target.blur()}
																	max={Math.max(
																		0,
																		(checkout.price ?? 0) -
																			Number(paid[checkout.id].discount ?? 0) -
																			(checkout.paid_price ?? 0)
																	)}
																	min={0}
																	value={paid[checkout.id].paid_price}
																	className="w-20 rounded border border-border bg-canvas px-2 py-1 text-center text-sm"
																	onChange={(event) => {
																		const val = event.target.value;
																		setPaid((prev) => ({
																			...prev,
																			[checkout.id]: {
																				...prev[checkout.id],
																				paid_price: val === "" ? "" : Number(val),
																			},
																		}));
																	}}
																/>
																<button
																	type="button"
																	onClick={() => {
																		const stepAmt =
																			(checkout.price ?? 0) / (groupObj?.nb_session || 1);
																		setPaid((prev) => {
																			const next = { ...prev };
																			const maxAllowed = Math.max(
																				0,
																				(checkout.price ?? 0) -
																					Number(next[checkout.id]?.discount ?? 0) -
																					(checkout.paid_price ?? 0)
																			);
																			const current = Number(next[checkout.id]?.paid_price ?? 0);
																			next[checkout.id] = {
																				...next[checkout.id],
																				paid_price: Math.min(maxAllowed, current + stepAmt),
																			};
																			return next;
																		});
																	}}
																	className="rounded border border-border bg-surface-elevated px-2 py-1 text-xs"
																>
																	+
																</button>
															</div>
														) : groupObj?.id && groups[groupObj.id] ? (
															<div className="flex items-center gap-1">
																<button
																	type="button"
																	onClick={() => {
																		const stepAmt =
																			(groupObj.price_per_month ?? 0) / (groupObj.nb_session || 1);
																		setGroups((prev) => {
																			const current = prev[groupObj.id];
																			return {
																				...prev,
																				[groupObj.id]: {
																					paid_price: Math.max(0, current.paid_price - stepAmt),
																					nb_paid_session: Math.max(0, current.nb_paid_session - 1),
																				},
																			};
																		});
																	}}
																	className="rounded border border-border bg-surface-elevated px-2 py-1 text-xs"
																>
																	-
																</button>
																<p className="w-20 text-center text-sm">{groups[groupObj.id].paid_price}</p>
																<button
																	type="button"
																	onClick={() => {
																		const stepAmt =
																			(groupObj.price_per_month ?? 0) / (groupObj.nb_session || 1);
																		setGroups((prev) => {
																			const current = prev[groupObj.id];
																			return {
																				...prev,
																				[groupObj.id]: {
																					paid_price: Math.max(0, current.paid_price + stepAmt),
																					nb_paid_session: Math.max(0, current.nb_paid_session + 1),
																				},
																			};
																		});
																	}}
																	className="rounded border border-border bg-surface-elevated px-2 py-1 text-xs"
																>
																	+
																</button>
															</div>
														) : (
															remaining
														)}
													</td>

													<td className="px-3 py-2.5 text-left align-middle whitespace-nowrap">
														{paid[checkout.id] ? (
															<input
																type="number"
																onWheel={(event) => event.target.blur()}
																max={checkout.price}
																min={0}
																value={paid[checkout.id].discount ?? 0}
																className="w-20 rounded border border-border bg-canvas px-2 py-1 text-sm"
																onChange={(event) => {
																	const val = event.target.value;
																	const numDiscount = val === "" ? 0 : Number(val);
																	setPaid((prev) => ({
																		...prev,
																		[checkout.id]: {
																			...prev[checkout.id],
																			discount: val === "" ? "" : numDiscount,
																			paid_price: Math.max(
																				0,
																				(checkout.price ?? 0) - numDiscount - (checkout.paid_price ?? 0)
																			),
																		},
																	}));
																}}
															/>
														) : (
															checkout.discount
														)}
													</td>

													<td className="px-3 py-2.5 text-left align-middle whitespace-nowrap">
														{checkout.balance}
													</td>
												</tr>
											);
										})
									)}
								</tbody>
							</table>
						</div>

						{(Object.keys(paid).length > 0 || Object.keys(groups).length > 0) && (
							<div className="mt-4 flex justify-center gap-4">
								<ActionButton
									type="button"
									loading={loading}
									onClick={handlePay}
									className="w-full font-bold uppercase"
								>
									Pay
								</ActionButton>
							</div>
						)}
					</>
				) : step === "checkout-receipt" ? (
					<div className="space-y-4">
						<div ref={componentRef} className="flex w-full flex-col gap-4">
							{receipts.map((receipt, index) => (
								<div key={index} className="w-full">
									<CheckoutReceipt receipt={receipt} />
								</div>
							))}
						</div>
						<div className="flex w-full flex-row gap-4">
							<ActionButton
								type="button"
								onClick={handlePrint}
								className="w-full font-bold uppercase"
							>
								<i className="fa-solid fa-print" />
								<span>Print</span>
							</ActionButton>
							<ActionButton
								type="button"
								variant="secondary"
								onClick={() => {
									setStep("checkouts");
									setReceipts([]);
									getUser?.();
								}}
								className="font-bold uppercase"
							>
								Done
							</ActionButton>
						</div>
					</div>
				) : null}
			</div>
		</SafeBoundary>
	);
}
