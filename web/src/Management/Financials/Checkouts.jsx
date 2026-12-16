import { useCallback, useMemo, useRef, useState } from "react";
import moment from "moment";
import { useTranslation } from "react-i18next";
import { Printer, SlidersHorizontal, X } from "lucide-react";
import { ReactToPrint } from "@/Components/ReactToPrint";
import { CheckoutsFilter } from "@/Components/Filters/CheckoutsFilter";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import { IconButton, StatusBadge } from "@/Components/UI/Primitives";
import { useCheckouts } from "@/hooks/useFinancials.js";
import { notifySuccess } from "@/utils/feedback.js";
import { formatCurrency, translateStatus } from "@/utils/i18nDynamic.js";

function formatDateTime(value, locale, fallback = "—") {
	if (!value) return fallback;
	const parsed = moment(value);
	if (!parsed.isValid()) return fallback;
	return parsed.toDate().toLocaleString(locale, {
		day: "2-digit",
		month: "long",
		hour: "2-digit",
		minute: "2-digit",
	});
}

function isCheckoutSettled(checkout) {
	return (checkout?.paid_price ?? 0) - (checkout?.price ?? 0) + (checkout?.discount ?? 0) >= 0;
}

export function Checkouts() {
	const { t, i18n } = useTranslation();
	const dateLocale = i18n.language === "ar" ? "ar-DZ" : i18n.language === "fr" ? "fr-FR" : "en-US";
	const [group_id, setGroupId] = useState("");
	const [student_id, setStudentId] = useState("");
	const [search, setSearch] = useState("");
	const [sortBy, setSortBy] = useState("created_at");
	const [sortDirection, setSortDirection] = useState("desc");
	const [start_date, setStartDate] = useState("");
	const [end_date, setEndDate] = useState("");
	const [type, setType] = useState("all");
	const [filterOpen, setFilterOpen] = useState(false);

	const { checkouts, isLoading, error, reload } = useCheckouts({
		sortBy,
		sortDirection,
		search,
		group_id,
		student_id,
		start_date,
		end_date,
		type,
	});

	const ComponentRef = useRef(null);

	const toggleSort = useCallback(() => {
		setSortBy("created_at");
		setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
	}, []);

	const clearFilters = useCallback(() => {
		setGroupId("");
		setStudentId("");
		setStartDate("");
		setEndDate("");
		setType("all");
		setSearch("");
	}, []);

	const activeFilterCount = [
		group_id,
		student_id,
		start_date,
		end_date,
		type !== "all" ? type : "",
	].filter(Boolean).length;
	const hasActiveFilters = activeFilterCount > 0;

	const columns = useMemo(
		() => [
			{
				key: "date",
				header: t("colDate"),
				sortable: true,
				cellClassName: "font-semibold",
				skeletonWidth: "w-28",
				render: (checkout) => formatDateTime(checkout.created_at, dateLocale),
			},
			{
				key: "price",
				header: t("colPrice"),
				mono: true,
				skeletonWidth: "w-24",
				render: (checkout) => formatCurrency((checkout.price ?? 0) - (checkout.discount ?? 0), "DZD"),
			},
			{
				key: "paid_price",
				header: t("colPaidPrice"),
				mono: true,
				cellClassName: "font-medium",
				skeletonWidth: "w-24",
				render: (checkout) => formatCurrency(checkout.paid_price ?? 0, "DZD"),
			},
			{
				key: "pay_date",
				header: t("colPayDate"),
				cellClassName: "text-muted",
				skeletonWidth: "w-28",
				render: (checkout) => formatDateTime(checkout.pay_date, dateLocale, t("notAvailable")),
			},
			{
				key: "student",
				header: t("colStudent"),
				skeletonWidth: "w-28",
				render: (checkout) => checkout.student?.user?.firstname || "—",
			},
			{
				key: "group",
				header: t("colGroup"),
				cellClassName: "text-muted",
				skeletonWidth: "w-32",
				render: (checkout) =>
					[checkout.group?.module, checkout.group?.name].filter(Boolean).join(" ") || "—",
			},
			{
				key: "teacher_cut",
				header: t("colTeacherCut", { defaultValue: "Teacher Cut" }),
				skeletonWidth: "w-24",
				render: (checkout) => {
					const cutType =
						checkout.teacher_cut_type || checkout.group?.teacher_cut_type || "percentage";
					if (cutType === "fixed") {
						const amount =
							checkout.teacher_fixed_cut ?? checkout.group?.teacher_fixed_cut ?? 0;
						return (
							<StatusBadge tone="primary" className="font-mono-num">
								{t("cutBadgeFixedShort", {
									defaultValue: "Fixed {{amount}}",
									amount: formatCurrency(amount, "DZD"),
								})}
							</StatusBadge>
						);
					}
					const pct = checkout.teacher_percentage ?? checkout.group?.percentage ?? 0;
					return (
						<StatusBadge tone="neutral" className="font-mono-num">
							{t("cutBadgePercentageShort", {
								defaultValue: "{{percentage}}%",
								percentage: pct,
							})}
						</StatusBadge>
					);
				},
			},
			{
				key: "payment_method",
				header: t("colPaymentMethod", { defaultValue: "Payment Method" }),
				skeletonWidth: "w-20",
				render: (checkout) => {
					const method = String(checkout.payment_method || "cash").toLowerCase();
					return (
						<StatusBadge tone={method === "wallet" ? "info" : "neutral"}>
							{t(`paymentMethod_${method}`, { defaultValue: method })}
						</StatusBadge>
					);
				},
			},
			{
				key: "status",
				header: t("colStatus"),
				skeletonWidth: "w-20",
				render: (checkout) => (
					<StatusBadge tone={isCheckoutSettled(checkout) ? "success" : "danger"}>
						{checkout.status ? translateStatus(checkout.status) : "—"}
					</StatusBadge>
				),
			},
		],
		[t, dateLocale]
	);

	return (
		<div className="space-y-4">
			<Dialog
				open={filterOpen}
				onClose={() => setFilterOpen(false)}
				dataLabel="checkouts-filter-dialog"
				title={t("filterCheckoutsTitle")}
				subtitle={t("filterCheckoutsSubtitle")}
				closeLabel={t("close")}
				size="sm"
			>
				{filterOpen ? (
					<CheckoutsFilter
						group_id={group_id}
						student_id={student_id}
						search={search}
						setGroupId={setGroupId}
						setStudentId={setStudentId}
						setSearch={setSearch}
						type={type}
						end_date={end_date}
						start_date={start_date}
						setType={setType}
						setEndDate={setEndDate}
						setStartDate={setStartDate}
						hide={() => setFilterOpen(false)}
					/>
				) : null}
			</Dialog>

			<div className="hidden print:block">
				<div ref={ComponentRef} className="print-surface p-4">
					<h4 className="mb-3 text-base font-bold text-slate-900">{t("checkoutsTitle")}</h4>
					<table className="w-full border-collapse text-sm">
						<thead>
							<tr className="border-b border-slate-300">
								<th className="py-2 text-start font-semibold text-slate-700">{t("colDate")}</th>
								<th className="py-2 text-start font-semibold text-slate-700">{t("colPrice")}</th>
								<th className="py-2 text-start font-semibold text-slate-700">{t("colPaidPrice")}</th>
								<th className="py-2 text-start font-semibold text-slate-700">{t("colPayDate")}</th>
								<th className="py-2 text-start font-semibold text-slate-700">{t("colStudent")}</th>
								<th className="py-2 text-start font-semibold text-slate-700">{t("colGroup")}</th>
								<th className="py-2 text-start font-semibold text-slate-700">
									{t("colTeacherCut", { defaultValue: "Teacher Cut" })}
								</th>
								<th className="py-2 text-start font-semibold text-slate-700">
									{t("colPaymentMethod", { defaultValue: "Payment Method" })}
								</th>
								<th className="py-2 text-start font-semibold text-slate-700">{t("colStatus")}</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-slate-200">
							{checkouts.map((checkout, idx) => (
								<tr key={checkout.id ?? idx}>
									<td className="whitespace-nowrap py-2 font-semibold">
										{formatDateTime(checkout.created_at, dateLocale)}
									</td>
									<td className="whitespace-nowrap py-2">
										{formatCurrency((checkout.price ?? 0) - (checkout.discount ?? 0), "DZD")}
									</td>
									<td className="whitespace-nowrap py-2">
										{formatCurrency(checkout.paid_price ?? 0, "DZD")}
									</td>
									<td className="whitespace-nowrap py-2">
										{formatDateTime(checkout.pay_date, dateLocale, t("notAvailable"))}
									</td>
									<td className="whitespace-nowrap py-2">
										{checkout.student?.user?.firstname || "—"}
									</td>
									<td className="whitespace-nowrap py-2">
										{[checkout.group?.module, checkout.group?.name].filter(Boolean).join(" ") || "—"}
									</td>
									<td className="whitespace-nowrap py-2">
										{(checkout.teacher_cut_type || checkout.group?.teacher_cut_type) === "fixed"
											? t("cutBadgeFixedShort", {
													defaultValue: "Fixed {{amount}}",
													amount: formatCurrency(
														checkout.teacher_fixed_cut ?? checkout.group?.teacher_fixed_cut ?? 0,
														"DZD",
													),
												})
											: t("cutBadgePercentageShort", {
													defaultValue: "{{percentage}}%",
													percentage: checkout.teacher_percentage ?? checkout.group?.percentage ?? 0,
												})}
									</td>
									<td className="whitespace-nowrap py-2">
										{t(
											`paymentMethod_${String(checkout.payment_method || "cash").toLowerCase()}`,
											{ defaultValue: checkout.payment_method || "cash" },
										)}
									</td>
									<td className="whitespace-nowrap py-2">
										{checkout.status ? translateStatus(checkout.status) : "—"}
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			</div>

			<SafeBoundary
				variant="section"
				title={t("checkoutsRenderError")}
				onReset={reload}
			>
				<DataTable
					dataLabel="checkouts-table"
					title={t("checkoutsTitle")}
					subtitle={t("checkoutsSubtitle")}
					retryLabel={t("retry")}
					headerActions={
						<div className="flex flex-wrap items-center gap-2">
							<ActionButton
								type="button"
								variant={hasActiveFilters ? "primary" : "secondary"}
								size="sm"
								dataLabel="checkouts-filter-btn"
								onClick={() => setFilterOpen(true)}
							>
								<SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
								<span>{hasActiveFilters ? t("filtersCount", { count: activeFilterCount }) : t("filters")}</span>
							</ActionButton>
							<ReactToPrint
								trigger={() => (
									<IconButton
										tone="neutral"
										size="md"
										aria-label={t("printCheckouts")}
										dataLabel="print-checkouts-btn"
									>
										<Printer className="h-4 w-4" aria-hidden="true" />
									</IconButton>
								)}
								onAfterPrint={() => notifySuccess(t("printingCompleted"))}
								content={() => ComponentRef}
							/>
						</div>
					}
					toolbar={
						hasActiveFilters ? (
							<ActionButton
								type="button"
								variant="ghost"
								size="sm"
								dataLabel="checkouts-clear-filters-btn"
								onClick={clearFilters}
							>
								<X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
								<span>{t("clearFilters")}</span>
							</ActionButton>
						) : undefined
					}
					search={search}
					onSearchChange={setSearch}
					searchPlaceholder={t("searchCheckoutsPlaceholder")}
					searchId="checkouts-search"
					columns={columns}
					data={checkouts}
					rowKey={(checkout, idx) => checkout.id ?? idx}
					getRowTone={(checkout) => (isCheckoutSettled(checkout) ? "default" : "danger")}
					sortBy={sortBy === "created_at" ? "date" : sortBy}
					sortDirection={sortDirection}
					onSort={toggleSort}
					loading={isLoading}
					skeletonRows={6}
					error={error}
					onRetry={reload}
					emptyTitle={t("noCheckoutsFound")}
					emptyDescription={
						hasActiveFilters || search.trim()
							? t("noCheckoutsMatch")
							: t("noCheckoutsEmptyDesc")
					}
					emptyActionLabel={hasActiveFilters || search.trim() ? t("commonResetFilters") : undefined}
					onEmptyAction={hasActiveFilters || search.trim() ? clearFilters : undefined}
				/>
			</SafeBoundary>
		</div>
	);
}
