import { useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { useReactToPrint } from "react-to-print";
import { CheckoutReceipt } from "@/Components/Receipts/CheckoutReceipt";
import {
	ActionButton,
	FieldError,
	FormErrorBanner,
	SafeBoundary,
} from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { IconButton } from "@/Components/UI/Primitives";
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

export function Checkouts({ student, getUser, groupId, title, headerActions }) {
	const { t } = useTranslation();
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
			notifySuccess(t("printingCompletedSuccess"));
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
						t("discountCannotExceed", { max: maxPrice })
					),
					paid_price: nonNegativeNumberSchema("Paid price").refine(
						(p) => p > 0,
						t("paidPriceGtZero")
					),
				})
				.refine(
					(vals) => vals.paid_price <= Math.max(0, maxPrice - vals.discount - alreadyPaid),
					{
						path: ["paid_price"],
						message: t("paidPriceExceedsBalance"),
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

	const isRemoteLoading = !hasPreloadedCheckouts && remoteLoading;
	const actionErrorMessage = formError || debtError || sessionError;

	const columns = [
		{
			key: "group",
			header: t("groupName"),
			nowrap: false,
			render: (checkout) => {
				const remaining =
					(checkout.price ?? 0) - (checkout.discount ?? 0) - (checkout.paid_price ?? 0);
				const groupObj = checkout.group;
				const rowError = rowErrors[checkout.id] || rowErrors[`group-${groupObj?.id}`];

				return (
					<div className="flex items-center gap-3">
						{remaining > 0 ? (
							<input
								type="checkbox"
								checked={Boolean(paid[checkout.id])}
								aria-label={t("selectItem", { name: groupObj?.module || t("checkoutLabel") })}
								className="h-4 w-4 rounded border-md-outline-variant accent-primary text-primary focus:ring-2 focus:ring-primary"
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
								aria-label={t("selectItem", { name: groupObj?.module || t("sessionLabel") })}
								className="h-4 w-4 rounded border-md-outline-variant accent-primary text-primary focus:ring-2 focus:ring-primary"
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
				);
			},
		},
		{
			key: "price",
			header: t("price"),
			mono: true,
			render: (checkout) => {
				const remaining =
					(checkout.price ?? 0) - (checkout.discount ?? 0) - (checkout.paid_price ?? 0);
				const groupObj = checkout.group;

				if (paid[checkout.id]) {
					return (
						<div className="inline-flex items-center gap-1.5">
							<IconButton
								tone="neutral"
								size="sm"
								aria-label={t("decreaseAmount")}
								onClick={() => {
									const stepAmt = (checkout.price ?? 0) / (groupObj?.nb_session || 1);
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
							>
								<i className="fa-solid fa-minus" aria-hidden="true" />
							</IconButton>
							<input
								type="number"
								aria-label={t("paidPrice")}
								onWheel={(event) => event.target.blur()}
								max={Math.max(
									0,
									(checkout.price ?? 0) -
										Number(paid[checkout.id].discount ?? 0) -
										(checkout.paid_price ?? 0)
								)}
								min={0}
								value={paid[checkout.id].paid_price}
								className="font-mono-num w-20 rounded-xl border border-md-outline-variant bg-md-surface-lowest px-2 py-1 text-center text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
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
							<IconButton
								tone="neutral"
								size="sm"
								aria-label={t("increaseAmount")}
								onClick={() => {
									const stepAmt = (checkout.price ?? 0) / (groupObj?.nb_session || 1);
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
							>
								<i className="fa-solid fa-plus" aria-hidden="true" />
							</IconButton>
						</div>
					);
				}

				if (groupObj?.id && groups[groupObj.id]) {
					return (
						<div className="inline-flex items-center gap-1.5">
							<IconButton
								tone="neutral"
								size="sm"
								aria-label={t("decreaseSession")}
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
							>
								<i className="fa-solid fa-minus" aria-hidden="true" />
							</IconButton>
							<p className="w-20 text-center text-sm">{groups[groupObj.id].paid_price}</p>
							<IconButton
								tone="neutral"
								size="sm"
								aria-label={t("increaseSession")}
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
							>
								<i className="fa-solid fa-plus" aria-hidden="true" />
							</IconButton>
						</div>
					);
				}

				return remaining;
			},
		},
		{
			key: "discount",
			header: t("discount"),
			mono: true,
			render: (checkout) =>
				paid[checkout.id] ? (
					<input
						type="number"
						aria-label={t("discount")}
						onWheel={(event) => event.target.blur()}
						max={checkout.price}
						min={0}
						value={paid[checkout.id].discount ?? 0}
						className="font-mono-num w-20 rounded-xl border border-md-outline-variant bg-md-surface-lowest px-2 py-1 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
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
				),
		},
		{
			key: "balance",
			header: t("balanceLabel"),
			mono: true,
			accessor: "balance",
		},
	];

	return (
		<SafeBoundary>
			<div className="block w-full space-y-3">
				<FormErrorBanner message={actionErrorMessage} />

				{step === "checkouts" ? (
					<>
						<DataTable
							title={title}
							headerActions={headerActions}
							columns={columns}
							data={checkouts}
							rowKey={(checkout, idx) => checkout.id ?? idx}
							getRowTone={(checkout) =>
								checkout.balance > 0
									? "default"
									: checkout.balance < 0
										? "danger"
										: "group"
							}
							loading={isRemoteLoading}
							skeletonRows={4}
							error={remoteError}
							onRetry={!hasPreloadedCheckouts ? reload : undefined}
							retryLabel={t("commonRetry")}
							emptyMessage={t("noCheckoutsFound")}
						/>

						{(Object.keys(paid).length > 0 || Object.keys(groups).length > 0) && (
							<div className="mt-4 flex justify-center gap-4">
								<ActionButton
									type="button"
									loading={loading}
									onClick={handlePay}
									className="w-full"
								>
									{t("payAction")}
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
								className="w-full"
							>
								<i className="fa-solid fa-print" aria-hidden="true" />
								<span>{t("printAction")}</span>
							</ActionButton>
							<ActionButton
								type="button"
								variant="secondary"
								onClick={() => {
									setStep("checkouts");
									setReceipts([]);
									getUser?.();
								}}
							>
								{t("doneAction")}
							</ActionButton>
						</div>
					</div>
				) : null}
			</div>
		</SafeBoundary>
	);
}
