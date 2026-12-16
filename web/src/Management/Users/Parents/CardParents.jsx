import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import { IconButton } from "@/Components/UI/Primitives";
import { useDeleteParent, useParents } from "@/hooks/useParents.js";
import { translateGender } from "@/utils/i18nDynamic.js";
import { ParentForm } from "./ParentForm";

function formatPhones(raw) {
	if (Array.isArray(raw)) {
		return raw
			.map((p) => (typeof p === "string" ? p : p?.value))
			.filter(Boolean)
			.join(", ");
	}
	return raw || "";
}

export function CardParents() {
	const { t } = useTranslation();
	const navigate = useNavigate();
	const [form, setForm] = useState(false);
	const [parent, setParent] = useState({});
	const [method, setMethod] = useState("add");
	const [currentPage, setCurrentPage] = useState(1);
	const [perPage, setPerPage] = useState("5");
	const [search, setSearch] = useState("");
	const [gender, setGender] = useState("");
	const [sortBy, setSortBy] = useState("created_at");
	const [sortDirection, setSortDirection] = useState("desc");

	const { totalPages, isLoading, error, reload } = useParents({
		page: currentPage,
		sortBy,
		sortDirection,
		perPage,
		search,
		gender,
	});

	const { optimisticParents, deleteParent, deletingId } = useDeleteParent();

	const showForm = (action, data) => {
		setMethod(action);
		setParent(data);
		setForm(true);
	};
	const hide = () => setForm(false);

	const handleSort = (column) => {
		if (sortBy === column) {
			setSortDirection((d) => (d === "asc" ? "desc" : "asc"));
		} else {
			setSortBy(column);
			setSortDirection("asc");
		}
	};

	const columns = [
		{
			key: "name",
			header: t("colName"),
			sortable: true,
			sortKey: "name",
			cellClassName: "font-semibold",
			render: (item) =>
				[item.user?.firstname, item.user?.lastname].filter(Boolean).join(" ") || "—",
		},
		{
			key: "email",
			header: t("colEmail"),
			sortable: true,
			sortKey: "email",
			render: (item) => item.user?.email || "—",
		},
		{
			key: "gender",
			header: t("colGender"),
			sortable: true,
			sortKey: "gender",
			cellClassName: "capitalize",
			render: (item) => translateGender(item.user?.gender),
		},
		{
			key: "phone",
			header: t("colPhone"),
			mono: true,
			cellClassName: "text-muted",
			render: (item) => formatPhones(item.user?.phone_numbers) || "—",
		},
		{
			key: "actions",
			header: t("commonActions"),
			type: "actions",
			align: "end",
			skeletonActions: 3,
			render: (item) => {
				const targetId = item.user?.id ?? item.user_id ?? item.id;
				const isDeleting = deletingId === targetId;
				return (
					<>
						<IconButton
							tone="neutral"
							size="md"
							dataLabel={`view-parent-${targetId}`}
							aria-label={t("viewParent")}
							onClick={() => navigate(`/users/${item.user_id}`)}
						>
							<i className="fa-solid fa-info" aria-hidden="true" />
						</IconButton>
						<IconButton
							tone="warning"
							size="md"
							dataLabel={`edit-parent-${targetId}`}
							aria-label={t("editParent")}
							onClick={() => showForm("edit", item)}
						>
							<i className="fa-solid fa-pen-to-square" aria-hidden="true" />
						</IconButton>
						<IconButton
							tone="danger"
							size="md"
							dataLabel={`delete-parent-${targetId}`}
							aria-label={t("deleteParent")}
							loading={isDeleting}
							disabled={isDeleting}
							onClick={() => deleteParent(targetId)}
						>
							<i className="fa-solid fa-trash" aria-hidden="true" />
						</IconButton>
					</>
				);
			},
		},
	];

	return (
		<SafeBoundary>
			<Dialog
				open={form}
				onClose={hide}
				size="md"
				dataLabel="parents-form-dialog"
				title={t("parentForm")}
				subtitle={method === "edit" ? t("parentFormEditSub") : t("parentFormAddSub")}
				closeLabel={t("close")}
			>
				<ParentForm action={method} data={parent} hide={hide} />
			</Dialog>

			<DataTable
				title={t("navParents")}
				dataLabel="parents-table"
				headerActions={
					<ActionButton
						type="button"
						variant="primary"
						size="sm"
						dataLabel="add-parent-btn"
						onClick={() => showForm("add", {})}
					>
						<i className="fa-solid fa-plus" aria-hidden="true" />
						<span>{t("addParent")}</span>
					</ActionButton>
				}
				toolbar={
					<>
						<div className="flex flex-col">
							<label className="text-xs font-medium text-muted" htmlFor="parents-per-page">
								{t("perPage")}
							</label>
							<select
								id="parents-per-page"
								data-label="parents-per-page-select"
								className="mt-1 h-9 rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
								value={perPage}
								onChange={(event) => {
									setCurrentPage(1);
									setPerPage(event.target.value);
								}}
							>
								<option value={String(Math.max(1, totalPages * Number(perPage || 5)))}>{t("all")}</option>
								<option value="5">5</option>
								<option value="10">10</option>
								<option value="20">20</option>
								<option value="50">50</option>
							</select>
						</div>

						<div className="flex flex-col">
							<label className="text-xs font-medium text-muted" htmlFor="parents-gender">
								{t("genderFilter")}
							</label>
							<select
								id="parents-gender"
								data-label="parents-gender-select"
								value={gender}
								className="mt-1 h-9 rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
								onChange={(event) => {
									setCurrentPage(1);
									setGender(event.target.value);
								}}
							>
								<option value="">{t("all")}</option>
								<option value="male">{translateGender("male")}</option>
								<option value="female">{translateGender("female")}</option>
							</select>
						</div>
					</>
				}
				search={search}
				onSearchChange={(val) => {
					setCurrentPage(1);
					setSearch(val);
				}}
				searchPlaceholder={t("searchParentsPlaceholder")}
				searchId="parents-search"
				error={error}
				onRetry={reload}
				retryLabel={t("commonRetry")}
				loading={isLoading}
				skeletonRows={5}
				sortBy={sortBy}
				sortDirection={sortDirection}
				onSort={handleSort}
				columns={columns}
				data={optimisticParents}
				rowKey={(item, idx) => item.id ?? idx}
				emptyMessage={t("noParentsFound")}
				pagination={{
					currentPage,
					totalPages,
					disabled: isLoading,
					onPageChange: setCurrentPage,
				}}
			/>
		</SafeBoundary>
	);
}
