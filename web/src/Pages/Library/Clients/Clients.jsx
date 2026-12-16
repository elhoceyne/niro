import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Info, Pencil, Plus } from "lucide-react";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import { IconButton } from "@/Components/UI/Primitives";
import { useClients } from "@/hooks/useClients.js";
import { ClientForm } from "./ClientForm";

export function Clients() {
	const { t } = useTranslation();
	const [form, setForm] = useState(false);
	const [client, setClient] = useState({});
	const [method, setMethod] = useState("add");
	const [currentPage, setCurrentPage] = useState(1);
	const [perPage, setPerPage] = useState("5");
	const [search, setSearch] = useState("");
	const [debouncedSearch, setDebouncedSearch] = useState("");
	const [sortBy, setSortBy] = useState("created_at");
	const [sortDirection, setSortDirection] = useState("desc");
	const navigate = useNavigate();

	useEffect(() => {
		const timer = window.setTimeout(() => {
			setDebouncedSearch(search.trim());
		}, 220);
		return () => window.clearTimeout(timer);
	}, [search]);

	const resolvedPerPage = perPage === "all" ? "1000" : perPage;

	const { clients, totalPages, isLoading, error, reload } = useClients({
		page: currentPage,
		perPage: resolvedPerPage,
		search: debouncedSearch,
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

	const columns = useMemo(
		() => [
			{
				key: "name",
				sortKey: "firstname",
				header: t("colName"),
				sortable: true,
				cellClassName: "font-semibold",
				render: (c) => [c.firstname, c.lastname].filter(Boolean).join(" ") || c.name || "—",
			},
			{
				key: "email",
				header: t("colEmail"),
				sortable: true,
				cellClassName: "text-muted",
				render: (c) => c.email || "—",
			},
			{
				key: "phone_numbers",
				header: t("contactPhoneNumber"),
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
				header: t("commonActions"),
				type: "actions",
				skeletonActions: 2,
				render: (c) => (
					<>
						<IconButton
							tone="info"
							size="sm"
							dataLabel={`client-details-${c.id}`}
							onClick={() => navigate(`/library/clients/${c.id}`)}
							aria-label={t("clientDetails")}
							title={t("clientDetails")}
						>
							<Info className="h-3.5 w-3.5" aria-hidden="true" />
						</IconButton>
						<IconButton
							tone="warning"
							size="sm"
							dataLabel={`edit-client-${c.id}`}
							onClick={() => showForm("edit", c)}
							aria-label={t("editClient")}
							title={t("editClient")}
						>
							<Pencil className="h-3.5 w-3.5" aria-hidden="true" />
						</IconButton>
					</>
				),
			},
		],
		[navigate, showForm, t]
	);

	return (
		<div className="space-y-4">
			<Dialog
				open={form}
				onClose={hide}
				size="md"
				dataLabel="client-form-dialog"
				title={method === "edit" ? t("editClient") : t("addClient")}
				closeLabel={t("close")}
			>
				<ClientForm action={method} data={client} hide={hide} />
			</Dialog>

			<SafeBoundary title={t("unableToDisplayClientsTable")} onReset={reload}>
				<DataTable
					dataLabel="library-clients-table"
					title={t("clients")}
					headerActions={
						<ActionButton
							type="button"
							dataLabel="add-client-btn"
							variant="primary"
							size="sm"
							onClick={() => showForm("add")}
						>
							<Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
							<span>{t("addClient")}</span>
						</ActionButton>
					}
					toolbar={
						<div className="flex items-center gap-2">
							<label
								htmlFor="clients-per-page"
								className="text-xs font-medium text-muted"
							>
								{t("clientsPerPage")}
							</label>
							<select
								id="clients-per-page"
								data-label="clients-per-page"
								className="h-9 rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 text-xs text-foreground transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
								value={perPage}
								onChange={(e) => {
									setPerPage(e.target.value);
									setCurrentPage(1);
								}}
							>
								<option value="all">{t("all")}</option>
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
					searchPlaceholder={t("searchClientsPlaceholder")}
					searchId="library-clients-search"
					error={error}
					onRetry={reload}
					retryLabel={t("commonRetry")}
					loading={isLoading}
					skeletonRows={5}
					columns={columns}
					data={clients ?? []}
					rowKey={(c, idx) => c.id ?? idx}
					sortBy={sortBy}
					sortDirection={sortDirection}
					onSort={toggleSort}
					emptyMessage={
						search.trim() ? t("noMatchingClients") : t("noClientsFound")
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
