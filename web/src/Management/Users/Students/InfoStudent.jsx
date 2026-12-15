import { useState } from "react";
import moment from "moment";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { CheckoutReceipt } from "@/Components/Receipts/CheckoutReceipt";
import { ActionButton, FieldError, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { SessionPriceStepper } from "@/Components/UI/SessionPriceStepper";
import { useCheckoutsForStudent } from "@/hooks/useStudents.js";
import { usePayCheckouts } from "@/hooks/useUsers.js";
import { nonNegativeNumberSchema, validateSchema } from "@/utils/validation.js";
import { GroupRegister } from "./GroupRegister";
import { StudentInscriptionFee } from "./StudentInscriptionFee";

function getCheckoutSessionPrice(checkout) {
	if (Number(checkout?.session_price) > 0) {
		return Number(checkout.session_price);
	}
	if (Number(checkout?.nb_session) > 0 && Number(checkout?.price) > 0) {
		return Number(checkout.price) / Number(checkout.nb_session);
	}
	return (
		Number(checkout?.group?.price_per_month ?? checkout?.price ?? 0) /
		Math.max(1, Number(checkout?.group?.nb_session || checkout?.nb_session || 1))
	);
}

export function InfoStudent({ student, hide, step, setStep }) {
	const { t, i18n } = useTranslation();
	const locale = i18n.language === "ar" ? "ar-DZ" : i18n.language === "fr" ? "fr-FR" : "en-US";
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
			header: t("dateLabel"),
			render: (checkout) => {
				const remaining =
					(checkout.price ?? 0) -
					(checkout.discount ?? 0) -
					(checkout.paid_price ?? 0);
				const parsed = checkout.date ? moment(checkout.date) : null;
				const formattedDate =
					parsed && parsed.isValid()
						? parsed.toDate().toLocaleString(locale, {
								day: "2-digit",
								month: "long",
								hour: "2-digit",
								minute: "2-digit",
								hour12: false,
							})
						: checkout.date || "—";
				return (
					<div className="flex items-center gap-3">
						{remaining > 0 ? (
							<input
								type="checkbox"
								checked={Boolean(paid[checkout.id])}
								aria-label={t("selectCheckoutFromDate", { date: formattedDate })}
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
			header: t("price"),
			mono: true,
			render: (checkout) => checkout.price,
		},
		{
			key: "discount",
			header: t("discount"),
			mono: true,
			render: (checkout) =>
				paid[checkout.id] ? (
					<SessionPriceStepper
						size="xs"
						value={paid[checkout.id].discount ?? 0}
						min={0}
						max={Number(checkout.price ?? 0)}
						sessionPrice={getCheckoutSessionPrice(checkout)}
						ariaLabel={t("checkoutDiscount")}
						dataLabel={`info-student-checkout-discount-${checkout.id}`}
						onChange={(rawDiscount) => {
							const numDiscount = rawDiscount === "" ? 0 : Number(rawDiscount);
							setPaid((prev) => ({
								...prev,
								[checkout.id]: {
									...prev[checkout.id],
									discount: rawDiscount === "" ? "" : numDiscount,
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
			header: t("paidPrice"),
			mono: true,
			render: (checkout) => checkout.paid_price,
		},
		{
			key: "remaining",
			header: t("toBePaidPrice"),
			mono: true,
			render: (checkout) => {
				const remaining =
					(checkout.price ?? 0) -
					(checkout.discount ?? 0) -
					(checkout.paid_price ?? 0);
				if (paid[checkout.id]) {
					const maxPaid = Math.max(
						0,
						(checkout.price ?? 0) -
							Number(paid[checkout.id].discount ?? 0) -
							(checkout.paid_price ?? 0)
					);
					return (
						<SessionPriceStepper
							size="xs"
							value={paid[checkout.id].paid_price}
							min={0}
							max={maxPaid}
							sessionPrice={getCheckoutSessionPrice(checkout)}
							ariaLabel={t("paidPrice")}
							dataLabel={`info-student-checkout-paid-${checkout.id}`}
							onChange={(rawPaid) => {
								setPaid((prev) => ({
									...prev,
									[checkout.id]: {
										...prev[checkout.id],
										paid_price: rawPaid === "" ? "" : Number(rawPaid),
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
			header: t("roleTeacher"),
			render: (checkout) => checkout.group?.teacher?.user?.firstname || "—",
		},
		{
			key: "group",
			header: t("groupLabel"),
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
						title={t("studentsGroupsTitle")}
						headerActions={
							<>
								{Object.keys(paid).length > 0 ? (
									<ActionButton
										type="button"
										size="sm"
										loading={payPending}
										onClick={pay}
									>
										{t("payAction")}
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
										<span>{t("inscriptionFees")}</span>
									</ActionButton>
								) : null}
								<ActionButton
									type="button"
									variant="secondary"
									size="sm"
									onClick={() => setStep("register")}
								>
									<i className="fa-solid fa-plus" aria-hidden="true" />
									<span>{t("registerNewGroup")}</span>
								</ActionButton>
							</>
						}
						error={bannerMessage}
						onRetry={checkouts.error ? checkouts.reload : undefined}
						retryLabel={t("commonRetry")}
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
						emptyMessage={t("noCheckoutsFound")}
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
								{t("backToGroups")}
							</ActionButton>
						</div>
					</div>
				) : null}
			</div>
		</SafeBoundary>
	);
}
