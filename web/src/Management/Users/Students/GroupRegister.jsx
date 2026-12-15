import { useState } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { ActionButton, FieldError, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { SessionPriceStepper } from "@/Components/UI/SessionPriceStepper";
import { useUnenrolledGroups, useRegisterInGroups } from "@/hooks/useStudents.js";
import { nonNegativeNumberSchema, validateSchema } from "@/utils/validation.js";

export function GroupRegister({ student, hide, setStep }) {
	const { t } = useTranslation();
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
					t("discountCannotExceed", { max: maxPrice.toFixed(2) })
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
	const selectedCount = Object.keys(groups).length;

	const columns = [
		{
			key: "name",
			header: t("colName"),
			render: (other_group) => {
				const restSessions =
					(other_group.nb_session ?? 0) - (other_group.current_nb_session ?? 0) + 1;
				const selected = groups[other_group.id];
				return (
					<div className="flex items-center gap-3">
						<input
							type="checkbox"
							data-label={`group-register-checkbox-${other_group.id}`}
							checked={Boolean(selected)}
							aria-label={t("selectItem", { name: other_group.name })}
							className="h-4 w-4 rounded border-md-outline-variant accent-primary text-primary focus:ring-2 focus:ring-primary"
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
						<span className="font-semibold text-foreground">{other_group.name}</span>
					</div>
				);
			},
		},
		{
			key: "capacity",
			header: t("capacity"),
			mono: true,
			render: (other_group) =>
				`${other_group.students?.length ?? 0} / ${other_group.capacity}`,
		},
		{
			key: "teacher",
			header: t("roleTeacher"),
			render: (other_group) => other_group.teacher?.user?.firstname || "—",
		},
		{
			key: "price",
			header: t("price"),
			mono: true,
			render: (other_group) => other_group.price_per_month,
		},
		{
			key: "rest_sessions",
			header: t("restSessionsCount"),
			mono: true,
			render: (other_group) =>
				(other_group.nb_session ?? 0) - (other_group.current_nb_session ?? 0) + 1,
		},
		{
			key: "discount",
			header: t("discount"),
			render: (other_group) => {
				const restSessions =
					(other_group.nb_session ?? 0) - (other_group.current_nb_session ?? 0) + 1;
				const selected = groups[other_group.id];
				const sessionPrice =
					Number(other_group.session_price) > 0
						? Number(other_group.session_price)
						: (other_group.price_per_month ?? 0) / (other_group.nb_session || 1);
				const baseTotal =
					((other_group.price_per_month ?? 0) / (other_group.nb_session || 1)) *
					restSessions;

				if (!selected) {
					return <span className="text-xs text-muted">{t("selectGroupFirst")}</span>;
				}

				return (
					<div>
						<SessionPriceStepper
							size="xs"
							value={selected.discount ?? 0}
							min={0}
							max={baseTotal}
							sessionPrice={sessionPrice}
							ariaLabel={t("discountForGroup", { name: other_group.name })}
							dataLabel={`group-register-discount-${other_group.id}`}
							onChange={(nextDiscount) => {
								setGroups((prev) => ({
									...prev,
									[other_group.id]: {
										...prev[other_group.id],
										discount: nextDiscount,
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
				);
			},
		},
		{
			key: "total",
			header: t("total"),
			mono: true,
			cellClassName: "font-medium",
			render: (other_group) => {
				const restSessions =
					(other_group.nb_session ?? 0) - (other_group.current_nb_session ?? 0) + 1;
				const selected = groups[other_group.id];
				const baseTotal =
					((other_group.price_per_month ?? 0) / (other_group.nb_session || 1)) *
					restSessions;
				return selected
					? Math.max(0, baseTotal - Number(selected.discount || 0))
					: other_group.price_per_month;
			},
		},
	];

	return (
		<SafeBoundary>
			<DataTable
				dataLabel="group-register-table"
				title={t("registrationForm")}
				subtitle={
					selectedCount > 0
						? t(selectedCount === 1 ? "groupSelectedCount" : "groupsSelectedCount", {
								count: selectedCount,
							})
						: t("selectGroupsToEnroll")
				}
				headerActions={
					<>
						{selectedCount > 0 ? (
							<ActionButton
								type="button"
								variant="primary"
								size="sm"
								dataLabel="group-register-submit-btn"
								loading={isPending}
								onClick={handleRegister}
							>
								{t("registerGroupNow")}
							</ActionButton>
						) : null}
						<ActionButton
							type="button"
							variant="secondary"
							size="sm"
							disabled={isPending}
							onClick={() => setStep?.("groups")}
						>
							<i className="fa-solid fa-xmark" aria-hidden="true" />
							<span>{t("cancel")}</span>
						</ActionButton>
					</>
				}
				error={bannerMessage}
				onRetry={other_groups.error ? other_groups.reload : undefined}
				retryLabel={t("commonRetry")}
				loading={other_groups.isLoading}
				skeletonRows={5}
				stickyHeader
				tableWrapperClassName="max-h-96 overflow-y-auto"
				columns={columns}
				data={other_groups}
				rowKey={(other_group, idx) => other_group.id ?? idx}
				getRowTone={(other_group) => (groups[other_group.id] ? "selected" : "default")}
				emptyMessage={t("noAvailableGroups")}
			/>
		</SafeBoundary>
	);
}
