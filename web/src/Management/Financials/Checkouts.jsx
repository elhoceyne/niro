import { useRef, useState } from "react";
import moment from "moment";
import { ReactToPrint } from "@/Components/ReactToPrint";
import { FormModal } from "@/Components/Dropdowns/FormModal";
import { CheckoutsFilter } from "@/Components/Filters/CheckoutsFilter";
import {
	ActionButton,
	FormErrorBanner,
	SafeBoundary,
	TableSkeleton,
} from "@/Components/Resilience";
import { useCheckouts } from "@/hooks/useFinancials.js";
import { notifySuccess } from "@/utils/feedback.js";

export function Checkouts() {
	const [group_id, setGroupId] = useState("");
	const [student_id, setStudentId] = useState("");
	const [search, setSearch] = useState("");
	const [sortBy, setSortBy] = useState("created_at");
	const [sortDirection, setSortDirection] = useState("desc");
	const [start_date, setStartDate] = useState("");
	const [end_date, setEndDate] = useState("");
	const [type, setType] = useState("all");
	const [filter, openFilter] = useState(false);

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

	const toggleSort = () => {
		setSortBy("date");
		setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
	};

	const hasActiveFilters = Boolean(group_id || student_id || start_date || end_date || type !== "all");

	return (
		<div className="space-y-4">
			{filter && (
				<FormModal hide={() => openFilter(false)} title="Checkouts Filter">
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
						hide={() => openFilter(false)}
					/>
				</FormModal>
			)}

			<div className="hidden print:block">
				<div ref={ComponentRef} className="print-surface p-4">
					<h4 className="mb-3 text-base font-bold text-slate-900">Checkouts</h4>
					<table className="w-full border-collapse text-sm">
						<thead>
							<tr className="border-b border-slate-300">
								<th className="py-2 text-start font-semibold uppercase text-slate-700">Date</th>
								<th className="py-2 text-start font-semibold uppercase text-slate-700">Price</th>
								<th className="py-2 text-start font-semibold uppercase text-slate-700">Paid Price</th>
								<th className="py-2 text-start font-semibold uppercase text-slate-700">Pay Date</th>
								<th className="py-2 text-start font-semibold uppercase text-slate-700">Student</th>
								<th className="py-2 text-start font-semibold uppercase text-slate-700">Group</th>
								<th className="py-2 text-start font-semibold uppercase text-slate-700">Status</th>
							</tr>
						</thead>
						<tbody className="divide-y divide-slate-200">
							{checkouts.map((checkout, idx) => (
								<tr key={checkout.id ?? idx}>
									<td className="whitespace-nowrap py-2 font-semibold">
										{checkout.created_at ? moment(checkout.created_at).format("DD-MMMM hh:mm") : "—"}
									</td>
									<td className="whitespace-nowrap py-2">
										{(checkout.price ?? 0) - (checkout.discount ?? 0)}.00 DA
									</td>
									<td className="whitespace-nowrap py-2">{checkout.paid_price ?? 0}.00 DA</td>
									<td className="whitespace-nowrap py-2">
										{checkout.pay_date ? moment(checkout.pay_date).format("DD-MMMM hh:mm") : "N/A"}
									</td>
									<td className="whitespace-nowrap py-2">
										{checkout.student?.user?.firstname || "—"}
									</td>
									<td className="whitespace-nowrap py-2">
										{checkout.group?.module} {checkout.group?.name}
									</td>
									<td className="whitespace-nowrap py-2">{checkout.status}</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			</div>

			<div className="flex flex-wrap items-center justify-between gap-3">
				<h4 className="text-lg font-bold text-foreground">Checkouts</h4>
				<div className="flex flex-wrap items-center gap-3">
					<div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-surface px-3 py-2 shadow-sm">
						<input
							className="bg-transparent text-sm text-foreground placeholder:text-placeholder focus:outline-none"
							type="text"
							value={search}
							onChange={(e) => setSearch(e.target.value)}
							placeholder="Search checkouts..."
						/>
						<i className="fa-solid fa-search text-xs text-muted" />
					</div>
					<ActionButton
						type="button"
						variant={hasActiveFilters ? "primary" : "secondary"}
						onClick={() => openFilter(true)}
					>
						<i className="fa-solid fa-sliders" />
						<span>Filters</span>
					</ActionButton>
					<ReactToPrint
						trigger={() => (
							<button
								type="button"
								aria-label="Print checkouts"
								className="flex h-10 w-10 items-center justify-center rounded-lg border border-border bg-surface text-foreground shadow-sm transition-colors hover:bg-surface-elevated"
							>
								<i className="fa-solid fa-print" />
							</button>
						)}
						onAfterPrint={() => notifySuccess("Printing completed successfully")}
						content={() => ComponentRef}
					/>
				</div>
			</div>

			{error && !isLoading ? (
				<div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger/30 bg-danger/10 p-4">
					<FormErrorBanner message={error} className="border-0 bg-transparent p-0" />
					<ActionButton variant="secondary" onClick={reload}>
						Retry
					</ActionButton>
				</div>
			) : null}

			<SafeBoundary
				variant="section"
				title="Unable to render checkouts table"
				fallback={<TableSkeleton rows={6} columns={7} />}
			>
				{isLoading ? (
					<TableSkeleton rows={6} columns={7} />
				) : (
					<div className="w-full overflow-auto rounded-xl border border-border bg-surface shadow-sm">
						<table className="w-full border-collapse text-sm">
							<thead className="sticky top-0 bg-surface-elevated whitespace-nowrap">
								<tr>
									<th className="px-4 py-3 text-start text-xs font-semibold uppercase text-muted">
										<button
											type="button"
											onClick={toggleSort}
											aria-label="Sort by date"
											className="me-1.5 inline-flex items-center text-muted hover:text-foreground"
										>
											<i className="fa-solid fa-filter" />
										</button>
										Date
									</th>
									<th className="px-4 py-3 text-start text-xs font-semibold uppercase text-muted">
										Price
									</th>
									<th className="px-4 py-3 text-start text-xs font-semibold uppercase text-muted">
										Paid Price
									</th>
									<th className="px-4 py-3 text-start text-xs font-semibold uppercase text-muted">
										Pay Date
									</th>
									<th className="px-4 py-3 text-start text-xs font-semibold uppercase text-muted">
										Student
									</th>
									<th className="px-4 py-3 text-start text-xs font-semibold uppercase text-muted">
										Group
									</th>
									<th className="px-4 py-3 text-start text-xs font-semibold uppercase text-muted">
										Status
									</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-border">
								{checkouts.length ? (
									checkouts.map((checkout, idx) => {
										const isSettled =
											(checkout.paid_price ?? 0) - (checkout.price ?? 0) + (checkout.discount ?? 0) >= 0;
										return (
											<tr
												key={checkout.id ?? idx}
												className={isSettled ? "bg-surface hover:bg-surface-elevated" : "bg-danger/10"}
											>
												<th className="whitespace-nowrap px-4 py-3 text-start font-semibold text-foreground">
													{checkout.created_at ? moment(checkout.created_at).format("DD-MMMM hh:mm") : "—"}
												</th>
												<td className="whitespace-nowrap px-4 py-3 text-start text-foreground">
													{(checkout.price ?? 0) - (checkout.discount ?? 0)}.00 DA
												</td>
												<td className="whitespace-nowrap px-4 py-3 text-start font-medium text-foreground">
													{checkout.paid_price ?? 0}.00 DA
												</td>
												<td className="whitespace-nowrap px-4 py-3 text-start text-muted">
													{checkout.pay_date ? moment(checkout.pay_date).format("DD-MMMM hh:mm") : "N/A"}
												</td>
												<td className="whitespace-nowrap px-4 py-3 text-start text-foreground">
													{checkout.student?.user?.firstname || "—"}
												</td>
												<td className="whitespace-nowrap px-4 py-3 text-start text-muted">
													{[checkout.group?.module, checkout.group?.name].filter(Boolean).join(" ") || "—"}
												</td>
												<td className="whitespace-nowrap px-4 py-3 text-start text-foreground">
													{checkout.status}
												</td>
											</tr>
										);
									})
								) : (
									<tr>
										<td colSpan={7} className="px-4 py-8 text-center text-muted">
											No checkouts found.
										</td>
									</tr>
								)}
							</tbody>
						</table>
					</div>
				)}
			</SafeBoundary>
		</div>
	);
}
