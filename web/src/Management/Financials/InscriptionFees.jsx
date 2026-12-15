import { useMemo, useRef, useState } from "react";
import moment from "moment";
import { useTranslation } from "react-i18next";
import { Printer, SlidersHorizontal } from "lucide-react";
import { ReactToPrint } from "@/Components/ReactToPrint";
import { FeesFilter } from "@/Components/Filters/FeesFilter";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import { IconButton, StatusBadge } from "@/Components/UI/Primitives";
import { useInscriptionFees } from "@/hooks/useFinancials.js";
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

function formatStudentName(student) {
	const user = student?.user;
	const fullName = [user?.firstname, user?.lastname].filter(Boolean).join(" ").trim();
	return fullName || "—";
}

export function InscriptionFees() {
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
	const [filter, openFilter] = useState(false);

	const {
		fees,
		setFees: setInscriptionFees,
		isLoading,
		error,
		reload,
	} = useInscriptionFees({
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

	const handleSort = (colKey) => {
		if (colKey !== "date") return;
		setSortBy("date");
		setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
	};

	const clearAllFilters = () => {
		setSearch("");
		setGroupId("");
		setStudentId("");
		setStartDate("");
		setEndDate("");
		setType("all");
	};

	const activeFilterCount = [
		Boolean(group_id),
		Boolean(student_id),
		Boolean(start_date || end_date),
		type !== "all",
	].filter(Boolean).length;

	const hasActiveFilters = activeFilterCount > 0;

	const columns = useMemo(
		() => [
			{
				key: "date",
				header: t("colDate"),
				sortable: true,
				cellClassName: "font-semibold",
				render: (fee) => formatDateTime(fee.date, dateLocale),
			},
			{
				key: "pay_date",
				header: t("colPayDate"),
				cellClassName: "text-muted",
				render: (fee) => formatDateTime(fee.pay_date, dateLocale, t("notAvailable")),
			},
			{
				key: "total",
				header: t("colPrice"),
				mono: true,
				cellClassName: "font-medium",
				render: (fee) => formatCurrency(fee.total, "DZD"),
			},
			{
				key: "student",
				header: t("colStudent"),
				render: (fee) => formatStudentName(fee.student),
			},
			{
				key: "status",
				header: t("colStatus"),
				render: (fee) => (
					<StatusBadge tone={fee.paid ? "success" : "danger"}>
						{translateStatus(fee.paid ? "paid" : "unpaid")}
					</StatusBadge>
				),
			},
		],
		[t, dateLocale]
	);

	return (
		<div className="space-y-4">
			<Dialog
				open={filter}
				onClose={() => openFilter(false)}
				title={t("filterFeesTitle")}
				subtitle={t("filterFeesSubtitle")}
				closeLabel={t("close")}
				size="md"
			>
				{filter ? (
					<FeesFilter
						setInscriptionFees={setInscriptionFees}
						group_id={group_id}
						student_id={student_id}
						search={search}
						sortBy={sortBy}
						sortDirection={sortDirection}
						setGroupId={setGroupId}
						setStudentId={setStudentId}
						setSearch={setSearch}
						setSortBy={setSortBy}
						setSortDirection={setSortDirection}
						type={type}
						end_date={end_date}
						start_date={start_date}
						setType={setType}
						setEndDate={setEndDate}
						setStartDate={setStartDate}
						hide={() => openFilter(false)}
					/>
				) : null}
			</Dialog>

			<div className="hidden print:block">
				<div ref={ComponentRef} className="print-surface p-4">
					<h4 className="mb-3 text-base font-bold text-slate-900">{t("inscriptionFeesTitle")}</h4>
					<table className="w-full border-collapse text-sm">
						<thead>
							<tr className="border-b border-slate-300">
								<th className="py-2 text-start font-semibold text-slate-700">{t("colDate")}</th>
								<th className="py-2 text-start font-semibold text-slate-700">{t("colPayDate")}</th>
								<th className="py-2 text-start font-semibold text-slate-700">{t("colPrice")}</th>
								<th className="py-2 text-start font-semibold text-slate-700">{t("colStudent")}</th>
								<th className="py-2 text-start font-semibold text-slate-700">{t("colStatus")}</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-slate-200">
							{fees.map((fee, idx) => (
								<tr key={fee.id ?? idx}>
									<td className="whitespace-nowrap py-2 font-semibold">
										{formatDateTime(fee.date, dateLocale)}
									</td>
									<td className="whitespace-nowrap py-2">
										{formatDateTime(fee.pay_date, dateLocale, t("notAvailable"))}
									</td>
									<td className="whitespace-nowrap py-2">{formatCurrency(fee.total, "DZD")}</td>
									<td className="whitespace-nowrap py-2">{formatStudentName(fee.student)}</td>
									<td className="whitespace-nowrap py-2">{translateStatus(fee.paid ? "paid" : "unpaid")}</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			</div>

			<SafeBoundary variant="section" title={t("inscriptionFeesRenderError")}>
				<DataTable
					title={t("inscriptionFeesTitle")}
					subtitle={
						!isLoading && !error
							? fees.length === 1
								? t("recordCountOne", { count: fees.length })
								: t("recordCountMany", { count: fees.length })
							: undefined
					}
					retryLabel={t("retry")}
					search={search}
					onSearchChange={setSearch}
					searchPlaceholder={t("searchFeesPlaceholder")}
					searchId="inscription-fees-search"
					headerActions={
						<>
							<ActionButton
								type="button"
								variant={hasActiveFilters ? "primary" : "secondary"}
								size="sm"
								onClick={() => openFilter(true)}
							>
								<SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
								<span>{t("filters")}</span>
								{hasActiveFilters ? (
									<span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-on-primary/20 px-1.5 text-xs font-semibold leading-none">
										{activeFilterCount}
									</span>
								) : null}
							</ActionButton>
							<ReactToPrint
								trigger={() => (
									<IconButton
										tone="neutral"
										size="md"
										aria-label={t("printInscriptionFees")}
										title={t("printInscriptionFees")}
									>
										<Printer className="h-4 w-4 shrink-0" aria-hidden="true" />
									</IconButton>
								)}
								onAfterPrint={() => notifySuccess(t("printingCompleted"))}
								content={() => ComponentRef}
							/>
						</>
					}
					toolbar={
						hasActiveFilters ? (
							<div className="flex flex-wrap items-center gap-2 text-xs text-muted">
								<span>
									{activeFilterCount === 1
										? t("activeFilterOne", { count: activeFilterCount })
										: t("activeFilterMany", { count: activeFilterCount })}
								</span>
								<ActionButton type="button" variant="ghost" size="xs" onClick={clearAllFilters}>
									{t("clearAll")}
								</ActionButton>
							</div>
						) : undefined
					}
					error={error}
					onRetry={reload}
					loading={isLoading}
					skeletonRows={6}
					columns={columns}
					data={fees}
					rowKey={(fee, idx) => fee.id ?? idx}
					getRowTone={(fee) => (fee.paid ? "default" : "danger")}
					sortBy={sortBy === "created_at" ? "date" : sortBy}
					sortDirection={sortDirection}
					onSort={handleSort}
					emptyTitle={t("noInscriptionFeesFound")}
					emptyDescription={
						hasActiveFilters || search
							? t("noInscriptionFeesMatch")
							: t("noInscriptionFeesEmptyDesc")
					}
					emptyActionLabel={hasActiveFilters || search ? t("clearFilters") : undefined}
					onEmptyAction={hasActiveFilters || search ? clearAllFilters : undefined}
				/>
			</SafeBoundary>
		</div>
	);
}
