import { useState } from "react";
import moment from "moment";
import { z } from "zod";
import { CheckoutReceipt } from "@/Components/Receipts/CheckoutReceipt";
import { ActionButton, FieldError, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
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

	const columns = [
		{
			key: "date",
			header: "Date",
			render: (checkout) => {
				const remaining =
					(checkout.price ?? 0) -
					(checkout.discount ?? 0) -
					(checkout.paid_price ?? 0);
				const formattedDate = moment(checkout.date).format("DD-MMMM hh:mm");
				return (
					<div className="flex items-center gap-3">
						{remaining > 0 ? (
							<input
								type="checkbox"
								checked={Boolean(paid[checkout.id])}
								aria-label={`Select checkout from ${formattedDate}`}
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
						) : null}
						<div>
							<span className="font-semibold text-foreground">{formattedDate}</span>
							<FieldError error={rowErrors[checkout.id]} />
						</div>
					</div>
				);
			},
		},
		{
			key: "price",
			header: "Price",
			mono: true,
			render: (checkout) => checkout.price,
		},
		{
			key: "discount",
			header: "Discount",
			mono: true,
			render: (checkout) =>
				paid[checkout.id] ? (
					<input
						type="number"
						aria-label="Checkout discount"
						onWheel={(event) => event.target.blur()}
						max={checkout.price}
						min={0}
						value={paid[checkout.id].discount ?? 0}
						className="font-mono-num w-20 rounded-xl border border-md-outline-variant bg-md-surface-lowest px-2 py-1 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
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
				),
		},
		{
			key: "paid_price",
			header: "Paid Price",
			mono: true,
			render: (checkout) => checkout.paid_price,
		},
		{
			key: "remaining",
			header: "To Be Paid Price",
			mono: true,
			render: (checkout) => {
				const remaining =
					(checkout.price ?? 0) -
					(checkout.discount ?? 0) -
					(checkout.paid_price ?? 0);
				if (paid[checkout.id]) {
					return (
						<input
							type="number"
							aria-label="Paid price"
							onWheel={(event) => event.target.blur()}
							max={Math.max(
								0,
								(checkout.price ?? 0) -
									Number(paid[checkout.id].discount ?? 0) -
									(checkout.paid_price ?? 0)
							)}
							min={0}
							value={paid[checkout.id].paid_price}
							className="font-mono-num w-20 rounded-xl border border-md-outline-variant bg-md-surface-lowest px-2 py-1 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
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
					);
				}
				return remaining;
			},
		},
		{
			key: "teacher",
			header: "Teacher",
			render: (checkout) => checkout.group?.teacher?.user?.firstname || "—",
		},
		{
			key: "group",
			header: "Group",
			render: (checkout) => checkout.group?.module || "—",
		},
	];

	return (
		<SafeBoundary>
			<div className="flex-auto">
				{step === "register" ? (
					<GroupRegister setStep={setStep} hide={hide} student={student} />
				) : step === "groups" ? (
					<DataTable
						title="Student's Groups"
						headerActions={
							<>
								{Object.keys(paid).length > 0 ? (
									<ActionButton
										type="button"
										size="sm"
										loading={payPending}
										onClick={pay}
									>
										Pay
									</ActionButton>
								) : null}
								{!student?.fee_inscription ? (
									<ActionButton
										type="button"
										variant="secondary"
										size="sm"
										onClick={() => setStep("fees")}
									>
										<i className="fa-solid fa-plus" aria-hidden="true" />
										<span>Inscription Fees</span>
									</ActionButton>
								) : null}
								<ActionButton
									type="button"
									variant="secondary"
									size="sm"
									onClick={() => setStep("register")}
								>
									<i className="fa-solid fa-plus" aria-hidden="true" />
									<span>Register new group</span>
								</ActionButton>
							</>
						}
						error={bannerMessage}
						onRetry={checkouts.error ? checkouts.reload : undefined}
						loading={checkouts.isLoading}
						skeletonRows={5}
						columns={columns}
						data={checkouts}
						rowKey={(checkout, idx) => checkout.id ?? idx}
						getRowTone={(checkout) => {
							const remaining =
								(checkout.price ?? 0) -
								(checkout.discount ?? 0) -
								(checkout.paid_price ?? 0);
							return remaining <= 0 ? "default" : "danger";
						}}
						emptyMessage="No checkouts found."
					/>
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
							<ActionButton type="button" size="sm" onClick={() => setStep("groups")}>
								Back to Groups
							</ActionButton>
						</div>
					</div>
				) : null}
			</div>
		</SafeBoundary>
	);
}
