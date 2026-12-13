import { useState } from "react";
import moment from "moment";
import { z } from "zod";
import { CheckoutReceipt } from "@/Components/Receipts/CheckoutReceipt";
import {
	ActionButton,
	DetailSkeleton,
	FieldError,
	FormErrorBanner,
	SafeBoundary,
} from "@/Components/Resilience";
import { useCheckoutsForStudent } from "@/hooks/useStudents.js";
import { usePayCheckouts } from "@/hooks/useUsers.js";
import { nonNegativeNumberSchema, validateSchema } from "@/utils/validation.js";
import { GroupRegister } from "./GroupRegister";
import { StudentInscriptionFee } from "./StudentInscriptionFee";

export function InfoStudent({ student, hide, step, setStep }) {
	const [receipt, setReceipt] = useState({});
	const [paid, setPaid] = useState({});
	const [rowErrors, setRowErrors] = useState({});
	const [formError, setFormError] = useState("");

	const checkouts = useCheckoutsForStudent(student?.id, step);

	const {
		dispatch: payDispatch,
		isPending: payPending,
		error: payError,
	} = usePayCheckouts((data) => {
		setReceipt(data);
		setPaid({});
		setRowErrors({});
		setFormError("");
		setStep("checkout-receipt");
	});

	const pay = async () => {
		setRowErrors({});
		setFormError("");

		const nextErrors = {};
		const checkoutsToPay = [];

		for (const key of Object.keys(paid)) {
			const entry = paid[key];
			const original = checkouts.find((c) => String(c.id) === String(key));
			const maxPrice = Number(original?.price ?? entry.price ?? 0);
			const alreadyPaid = Number(original?.paid_price ?? 0);

			const schema = z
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

			const validation = validateSchema(schema, {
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

		if (Object.keys(nextErrors).length > 0) {
			setRowErrors(nextErrors);
			setFormError(Object.values(nextErrors)[0]);
			return;
		}

		if (checkoutsToPay.length > 0) {
			await payDispatch({ checkouts: checkoutsToPay });
		}
	};

	const bannerMessage = formError || payError || checkouts.error;

	return (
		<SafeBoundary>
			<div className="flex-auto p-4">
				<div className="block w-full overflow-x-auto">
					{step === "register" ? (
						<GroupRegister setStep={setStep} hide={hide} student={student} />
					) : step === "groups" ? (
						checkouts.isLoading ? (
							<DetailSkeleton />
						) : (
							<div className="space-y-4">
								<div className="flex flex-wrap items-center justify-between gap-3">
									<h6 className="font-bold uppercase text-foreground">
										Student&apos;s Groups
									</h6>
									<div className="flex flex-wrap items-center gap-3">
										{Object.keys(paid).length > 0 ? (
											<ActionButton
												type="button"
												loading={payPending}
												onClick={pay}
												className="font-bold uppercase"
											>
												Pay
											</ActionButton>
										) : null}
										{!student?.fee_inscription ? (
											<ActionButton
												type="button"
												variant="secondary"
												onClick={() => setStep("fees")}
												className="font-bold uppercase"
											>
												<i className="fa-solid fa-plus" />
												<span>Inscription Fees</span>
											</ActionButton>
										) : null}
										<ActionButton
											type="button"
											variant="secondary"
											onClick={() => setStep("register")}
											className="font-bold uppercase"
										>
											<i className="fa-solid fa-plus" />
											<span>Register new group</span>
										</ActionButton>
									</div>
								</div>

								<FormErrorBanner message={bannerMessage} />

								<div className="block w-full min-w-0 overflow-x-auto rounded-lg border border-border shadow-sm">
									<table className="w-full border-collapse items-center bg-transparent">
										<thead>
											<tr className="border-b border-border bg-surface-elevated">
												<th className="px-3 py-2.5 text-left text-xs font-semibold uppercase whitespace-nowrap text-foreground">
													Date
												</th>
												<th className="px-3 py-2.5 text-left text-xs font-semibold uppercase whitespace-nowrap text-foreground">
													Price
												</th>
												<th className="px-3 py-2.5 text-left text-xs font-semibold uppercase whitespace-nowrap text-foreground">
													Discount
												</th>
												<th className="px-3 py-2.5 text-left text-xs font-semibold uppercase whitespace-nowrap text-foreground">
													Paid Price
												</th>
												<th className="px-3 py-2.5 text-left text-xs font-semibold uppercase whitespace-nowrap text-foreground">
													To Be Paid Price
												</th>
												<th className="px-3 py-2.5 text-left text-xs font-semibold uppercase whitespace-nowrap text-foreground">
													Teacher
												</th>
												<th className="px-3 py-2.5 text-left text-xs font-semibold uppercase whitespace-nowrap text-foreground">
													Group
												</th>
											</tr>
										</thead>
										<tbody className="divide-y divide-border">
											{checkouts.length === 0 ? (
												<tr>
													<td colSpan={7} className="px-4 py-6 text-center text-sm text-muted">
														No checkouts found.
													</td>
												</tr>
											) : (
												checkouts.map((checkout, idx) => {
													const remaining =
														(checkout.price ?? 0) -
														(checkout.discount ?? 0) -
														(checkout.paid_price ?? 0);

													return (
														<tr
															key={checkout.id ?? idx}
															className={remaining <= 0 ? "bg-surface" : "bg-danger/10"}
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
																	) : null}
																	<div>
																		<span className="font-bold text-foreground">
																			{moment(checkout.date).format("DD-MMMM hh:mm")}
																		</span>
																		<FieldError error={rowErrors[checkout.id]} />
																	</div>
																</div>
															</td>
															<td className="px-3 py-2.5 text-left align-middle whitespace-nowrap">
																{checkout.price}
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
																			const raw = event.target.value;
																			const numDiscount = raw === "" ? 0 : Number(raw);
																			setPaid((prev) => ({
																				...prev,
																				[checkout.id]: {
																					...prev[checkout.id],
																					discount: raw === "" ? "" : numDiscount,
																					paid_price: Math.max(
																						0,
																						(checkout.price ?? 0) -
																							numDiscount -
																							(checkout.paid_price ?? 0)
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
																{checkout.paid_price}
															</td>
															<td className="px-3 py-2.5 text-left align-middle whitespace-nowrap">
																{paid[checkout.id] ? (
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
																		className="w-20 rounded border border-border bg-canvas px-2 py-1 text-sm"
																		onChange={(event) => {
																			const raw = event.target.value;
																			setPaid((prev) => ({
																				...prev,
																				[checkout.id]: {
																					...prev[checkout.id],
																					paid_price: raw === "" ? "" : Number(raw),
																				},
																			}));
																		}}
																	/>
																) : (
																	remaining
																)}
															</td>
															<td className="px-3 py-2.5 text-left align-middle whitespace-nowrap">
																{checkout.group?.teacher?.user?.firstname} {checkout.group?.module}
															</td>
															<td className="px-3 py-2.5 text-left align-middle whitespace-nowrap">
																{checkout.group?.module}
															</td>
														</tr>
													);
												})
											)}
										</tbody>
									</table>
								</div>
							</div>
						)
					) : step === "fees" ? (
						<StudentInscriptionFee
							student={student}
							hide={() => setStep("groups")}
							next={() => setStep("register")}
						/>
					) : step === "checkout-receipt" ? (
						<div className="space-y-4">
							<CheckoutReceipt receipt={receipt} />
							<div className="flex justify-end">
								<ActionButton type="button" onClick={() => setStep("groups")}>
									Back to Groups
								</ActionButton>
							</div>
						</div>
					) : null}
				</div>
			</div>
		</SafeBoundary>
	);
}
