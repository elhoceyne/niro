import { useMemo, useRef, useState } from "react";
import moment from "moment";
import { Printer, SlidersHorizontal } from "lucide-react";
import { ReactToPrint } from "@/Components/ReactToPrint";
import { FeesFilter } from "@/Components/Filters/FeesFilter";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import { IconButton, StatusBadge } from "@/Components/UI/Primitives";
import { useInscriptionFees } from "@/hooks/useFinancials.js";
import { notifySuccess } from "@/utils/feedback.js";

function formatCurrency(value) {
	const num = Number(value ?? 0);
	return Number.isFinite(num) ? `${num.toFixed(2)} DA` : `${value ?? 0}.00 DA`;
}

function formatStudentName(student) {
	const user = student?.user;
	const fullName = [user?.firstname, user?.lastname].filter(Boolean).join(" ").trim();
	return fullName || "—";
}

export function InscriptionFees() {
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
				header: "Date",
				sortable: true,
				cellClassName: "font-semibold",
				render: (fee) => (fee.date ? moment(fee.date).format("DD-MMMM hh:mm") : "—"),
			},
			{
				key: "pay_date",
				header: "Pay date",
				cellClassName: "text-muted",
				render: (fee) => (fee.pay_date ? moment(fee.pay_date).format("DD-MMMM hh:mm") : "N/A"),
			},
			{
				key: "total",
				header: "Price",
				mono: true,
				cellClassName: "font-medium",
				render: (fee) => formatCurrency(fee.total),
			},
			{
				key: "student",
				header: "Student",
				render: (fee) => formatStudentName(fee.student),
			},
			{
				key: "status",
				header: "Status",
				render: (fee) => (
					<StatusBadge tone={fee.paid ? "success" : "danger"}>
						{fee.paid ? "Paid" : "Unpaid"}
					</StatusBadge>
				),
			},
		],
		[]
	);

	return (
		<div className="space-y-4">
			<Dialog
				open={filter}
				onClose={() => openFilter(false)}
				title="Filter inscription fees"
				subtitle="Narrow records by period, group, student, or date range"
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
					<h4 className="mb-3 text-base font-bold text-slate-900">Inscription Fees</h4>
					<table className="w-full border-collapse text-sm">
						<thead>
							<tr className="border-b border-slate-300">
								<th className="py-2 text-start font-semibold text-slate-700">Date</th>
								<th className="py-2 text-start font-semibold text-slate-700">Pay date</th>
								<th className="py-2 text-start font-semibold text-slate-700">Price</th>
								<th className="py-2 text-start font-semibold text-slate-700">Student</th>
								<th className="py-2 text-start font-semibold text-slate-700">Status</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-slate-200">
							{fees.map((fee, idx) => (
								<tr key={fee.id ?? idx}>
									<td className="whitespace-nowrap py-2 font-semibold">
										{fee.date ? moment(fee.date).format("DD-MMMM hh:mm") : "—"}
									</td>
									<td className="whitespace-nowrap py-2">
										{fee.pay_date ? moment(fee.pay_date).format("DD-MMMM hh:mm") : "N/A"}
									</td>
									<td className="whitespace-nowrap py-2">{formatCurrency(fee.total)}</td>
									<td className="whitespace-nowrap py-2">{formatStudentName(fee.student)}</td>
									<td className="whitespace-nowrap py-2">{fee.paid ? "Paid" : "Unpaid"}</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			</div>

			<SafeBoundary variant="section" title="Unable to render inscription fees table">
				<DataTable
					title="Inscription Fees"
					subtitle={
						!isLoading && !error
							? `${fees.length} ${fees.length === 1 ? "record" : "records"}`
							: undefined
					}
					search={search}
					onSearchChange={setSearch}
					searchPlaceholder="Search fees..."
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
								<span>Filters</span>
								{hasActiveFilters ? (
									<span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-on-primary/20 px-1 text-[10px] font-semibold leading-none">
										{activeFilterCount}
									</span>
								) : null}
							</ActionButton>
							<ReactToPrint
								trigger={() => (
									<IconButton
										tone="neutral"
										size="md"
										aria-label="Print inscription fees"
										title="Print inscription fees"
									>
										<Printer className="h-4 w-4 shrink-0" aria-hidden="true" />
									</IconButton>
								)}
								onAfterPrint={() => notifySuccess("Printing completed successfully")}
								content={() => ComponentRef}
							/>
						</>
					}
					toolbar={
						hasActiveFilters ? (
							<div className="flex flex-wrap items-center gap-2 text-xs text-muted">
								<span>
									{activeFilterCount} active {activeFilterCount === 1 ? "filter" : "filters"}
								</span>
								<ActionButton type="button" variant="ghost" size="xs" onClick={clearAllFilters}>
									Clear all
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
					emptyTitle="No inscription fees found"
					emptyDescription={
						hasActiveFilters || search
							? "Try adjusting your search query or clearing active filters."
							: "Recorded student inscription fee payments will appear here."
					}
					emptyActionLabel={hasActiveFilters || search ? "Clear filters" : undefined}
					onEmptyAction={hasActiveFilters || search ? clearAllFilters : undefined}
				/>
			</SafeBoundary>
		</div>
	);
}
