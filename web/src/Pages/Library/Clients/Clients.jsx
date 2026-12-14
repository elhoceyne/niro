import { useCallback, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Info, Pencil, Plus } from "lucide-react";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import { IconButton } from "@/Components/UI/Primitives";
import { useClients } from "@/hooks/useClients.js";
import { ClientForm } from "./ClientForm";

export function Clients() {
	const [form, setForm] = useState(false);
	const [client, setClient] = useState({});
	const [method, setMethod] = useState("add");
	const [currentPage, setCurrentPage] = useState(1);
	const [perPage, setPerPage] = useState("5");
	const [search, setSearch] = useState("");
	const [sortBy, setSortBy] = useState("created_at");
	const [sortDirection, setSortDirection] = useState("desc");
	const navigate = useNavigate();

	const { clients, totalPages, isLoading, error, reload } = useClients({
		page: currentPage,
		perPage,
		search,
		sortBy,
		sortDirection,
	});

	const showForm = useCallback((action, data = {}) => {
		setMethod(action);
		setClient(data);
		setForm(true);
	}, []);

	const hide = useCallback(() => setForm(false), []);

	const toggleSort = useCallback(
		(field) => {
			if (sortBy === field) {
				setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
			} else {
				setSortBy(field);
				setSortDirection("asc");
			}
			setCurrentPage(1);
		},
		[sortBy]
	);

	const allCount = Math.max(1, (Number(totalPages) || 1) * (Number(perPage) || 5));

	const columns = useMemo(
		() => [
			{
				key: "name",
				header: "Name",
				sortable: true,
				cellClassName: "font-semibold",
				render: (c) => [c.firstname, c.lastname].filter(Boolean).join(" ") || c.name || "—",
			},
			{
				key: "email",
				header: "Email",
				sortable: true,
				cellClassName: "text-muted",
				render: (c) => c.email || "—",
			},
			{
				key: "phone_numbers",
				header: "Phone number",
				sortable: true,
				mono: true,
				cellClassName: "text-muted",
				render: (c) => {
					if (Array.isArray(c.phone_numbers)) {
						return (
							c.phone_numbers
								.map((p) => (typeof p === "string" ? p : p?.value))
								.filter(Boolean)
								.join(", ") || "—"
						);
					}
					return c.phone_numbers || "—";
				},
			},
			{
				key: "actions",
				header: "Actions",
				type: "actions",
				skeletonActions: 2,
				render: (c) => (
					<>
						<IconButton
							tone="info"
							size="sm"
							onClick={() => navigate(`/library/clients/${c.id}`)}
							aria-label="Client details"
							title="Client details"
						>
							<Info className="h-3.5 w-3.5" aria-hidden="true" />
						</IconButton>
						<IconButton
							tone="warning"
							size="sm"
							onClick={() => showForm("edit", c)}
							aria-label="Edit client"
							title="Edit client"
						>
							<Pencil className="h-3.5 w-3.5" aria-hidden="true" />
						</IconButton>
					</>
				),
			},
		],
		[navigate, showForm]
	);

	return (
		<div className="space-y-4">
			<Dialog
				open={form}
				onClose={hide}
				size="md"
				title={method === "edit" ? "Edit client" : "Add client"}
			>
				<ClientForm action={method} data={client} hide={hide} />
			</Dialog>

			<SafeBoundary title="Unable to display clients table" onReset={reload}>
				<DataTable
					title="Clients"
					headerActions={
						<ActionButton
							type="button"
							variant="primary"
							size="sm"
							onClick={() => showForm("add")}
						>
							<Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
							<span>Add client</span>
						</ActionButton>
					}
					toolbar={
						<div className="flex items-center gap-2">
							<label
								htmlFor="clients-per-page"
								className="text-xs font-medium text-muted"
							>
								Clients per page
							</label>
							<select
								id="clients-per-page"
								className="h-9 rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 text-xs text-foreground transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
								value={perPage}
								onChange={(e) => {
									setPerPage(e.target.value);
									setCurrentPage(1);
								}}
							>
								<option value={allCount}>All</option>
								<option value="5">5</option>
								<option value="10">10</option>
								<option value="20">20</option>
								<option value="50">50</option>
							</select>
						</div>
					}
					search={search}
					onSearchChange={(val) => {
						setSearch(val);
						setCurrentPage(1);
					}}
					searchPlaceholder="Search clients..."
					searchId="library-clients-search"
					error={error}
					onRetry={reload}
					loading={isLoading}
					skeletonRows={5}
					columns={columns}
					data={clients ?? []}
					rowKey={(c, idx) => c.id ?? idx}
					sortBy={sortBy}
					sortDirection={sortDirection}
					onSort={toggleSort}
					emptyMessage={
						search.trim() ? "No matching clients found." : "No clients found."
					}
					pagination={{
						currentPage,
						totalPages: totalPages || 1,
						onPageChange: setCurrentPage,
						disabled: isLoading,
					}}
				/>
			</SafeBoundary>
		</div>
	);
}
