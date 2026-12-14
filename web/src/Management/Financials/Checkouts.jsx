import { useCallback, useMemo, useRef, useState } from "react";
import moment from "moment";
import { Printer, SlidersHorizontal, X } from "lucide-react";
import { ReactToPrint } from "@/Components/ReactToPrint";
import { CheckoutsFilter } from "@/Components/Filters/CheckoutsFilter";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import { IconButton, StatusBadge } from "@/Components/UI/Primitives";
import { useCheckouts } from "@/hooks/useFinancials.js";
import { notifySuccess } from "@/utils/feedback.js";

function formatCurrency(value) {
	const num = Number(value ?? 0);
	return Number.isFinite(num) ? `${num.toFixed(2)} DA` : `${value ?? 0}.00 DA`;
}

function isCheckoutSettled(checkout) {
	return (checkout?.paid_price ?? 0) - (checkout?.price ?? 0) + (checkout?.discount ?? 0) >= 0;
}

export function Checkouts() {
	const [group_id, setGroupId] = useState("");
	const [student_id, setStudentId] = useState("");
	const [search, setSearch] = useState("");
	const [sortBy, setSortBy] = useState("created_at");
	const [sortDirection, setSortDirection] = useState("desc");
	const [start_date, setStartDate] = useState("");
	const [end_date, setEndDate] = useState("");
	const [type, setType] = useState("all");
	const [filterOpen, setFilterOpen] = useState(false);

	const { checkouts, setCheckouts, isLoading, error, reload } = useCheckouts({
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
		setSortBy("date");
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
				header: "Date",
				sortable: true,
				cellClassName: "font-semibold",
				skeletonWidth: "w-28",
				render: (checkout) =>
					checkout.created_at ? moment(checkout.created_at).format("DD-MMMM hh:mm") : "—",
			},
			{
				key: "price",
				header: "Price",
				mono: true,
				skeletonWidth: "w-24",
				render: (checkout) => formatCurrency((checkout.price ?? 0) - (checkout.discount ?? 0)),
			},
			{
				key: "paid_price",
				header: "Paid price",
				mono: true,
				cellClassName: "font-medium",
				skeletonWidth: "w-24",
				render: (checkout) => formatCurrency(checkout.paid_price ?? 0),
			},
			{
				key: "pay_date",
				header: "Pay date",
				cellClassName: "text-muted",
				skeletonWidth: "w-28",
				render: (checkout) =>
					checkout.pay_date ? moment(checkout.pay_date).format("DD-MMMM hh:mm") : "N/A",
			},
			{
				key: "student",
				header: "Student",
				skeletonWidth: "w-28",
				render: (checkout) => checkout.student?.user?.firstname || "—",
			},
			{
				key: "group",
				header: "Group",
				cellClassName: "text-muted",
				skeletonWidth: "w-32",
				render: (checkout) =>
					[checkout.group?.module, checkout.group?.name].filter(Boolean).join(" ") || "—",
			},
			{
				key: "status",
				header: "Status",
				skeletonWidth: "w-20",
				render: (checkout) => (
					<StatusBadge tone={isCheckoutSettled(checkout) ? "success" : "danger"}>
						{checkout.status || "—"}
					</StatusBadge>
				),
			},
		],
		[]
	);

	return (
		<div className="space-y-4">
			<Dialog
				open={filterOpen}
				onClose={() => setFilterOpen(false)}
				title="Filter checkouts"
				subtitle="Narrow checkouts by search, period, group, student, or date range."
				size="sm"
			>
				<CheckoutsFilter
					setCheckouts={setCheckouts}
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
					hide={() => setFilterOpen(false)}
				/>
			</Dialog>

			<div className="hidden print:block">
				<div ref={ComponentRef} className="print-surface p-4">
					<h4 className="mb-3 text-base font-bold text-slate-900">Checkouts</h4>
					<table className="w-full border-collapse text-sm">
						<thead>
							<tr className="border-b border-slate-300">
								<th className="py-2 text-start font-semibold text-slate-700">Date</th>
								<th className="py-2 text-start font-semibold text-slate-700">Price</th>
								<th className="py-2 text-start font-semibold text-slate-700">Paid Price</th>
								<th className="py-2 text-start font-semibold text-slate-700">Pay Date</th>
								<th className="py-2 text-start font-semibold text-slate-700">Student</th>
								<th className="py-2 text-start font-semibold text-slate-700">Group</th>
								<th className="py-2 text-start font-semibold text-slate-700">Status</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-slate-200">
							{checkouts.map((checkout, idx) => (
								<tr key={checkout.id ?? idx}>
									<td className="whitespace-nowrap py-2 font-semibold">
										{checkout.created_at ? moment(checkout.created_at).format("DD-MMMM hh:mm") : "—"}
									</td>
									<td className="whitespace-nowrap py-2">
										{formatCurrency((checkout.price ?? 0) - (checkout.discount ?? 0))}
									</td>
									<td className="whitespace-nowrap py-2">
										{formatCurrency(checkout.paid_price ?? 0)}
									</td>
									<td className="whitespace-nowrap py-2">
										{checkout.pay_date ? moment(checkout.pay_date).format("DD-MMMM hh:mm") : "N/A"}
									</td>
									<td className="whitespace-nowrap py-2">
										{checkout.student?.user?.firstname || "—"}
									</td>
									<td className="whitespace-nowrap py-2">
										{[checkout.group?.module, checkout.group?.name].filter(Boolean).join(" ") || "—"}
									</td>
									<td className="whitespace-nowrap py-2">{checkout.status || "—"}</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			</div>

			<SafeBoundary
				variant="section"
				title="Unable to render checkouts table"
				onReset={reload}
			>
				<DataTable
					title="Checkouts"
					subtitle="Track student checkout balances, payments, and settlement status."
					headerActions={
						<div className="flex flex-wrap items-center gap-2">
							<ActionButton
								type="button"
								variant={hasActiveFilters ? "primary" : "secondary"}
								size="sm"
								onClick={() => setFilterOpen(true)}
							>
								<SlidersHorizontal className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
								<span>{hasActiveFilters ? `Filters (${activeFilterCount})` : "Filters"}</span>
							</ActionButton>
							<ReactToPrint
								trigger={() => (
									<IconButton
										tone="neutral"
										size="md"
										aria-label="Print checkouts"
										title="Print checkouts"
									>
										<Printer className="h-4 w-4" aria-hidden="true" />
									</IconButton>
								)}
								onAfterPrint={() => notifySuccess("Printing completed successfully")}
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
								onClick={clearFilters}
							>
								<X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
								<span>Clear filters</span>
							</ActionButton>
						) : undefined
					}
					search={search}
					onSearchChange={setSearch}
					searchPlaceholder="Search checkouts..."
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
					emptyTitle="No checkouts found"
					emptyDescription={
						hasActiveFilters || search.trim()
							? "No checkouts match your current search or filter criteria."
							: "Student checkouts will appear here once recorded."
					}
					emptyActionLabel={hasActiveFilters || search.trim() ? "Reset filters" : undefined}
					onEmptyAction={hasActiveFilters || search.trim() ? clearFilters : undefined}
				/>
			</SafeBoundary>
		</div>
	);
}
