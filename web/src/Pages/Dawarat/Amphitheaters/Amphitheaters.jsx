import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Eye, Plus } from "lucide-react";
import { AmphiForm } from "./AmphiForm";
import { VenueSeatMap } from "./VenueSeatMap";
import { normalizeVenueLayout, summarizeVenueLayout } from "./venueLayoutUtils";
import { useAmphitheaters, useDeleteAmphitheater } from "@/hooks/useAmphitheaters.js";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import { IconButton, StatusBadge } from "@/Components/UI/Primitives";

export function Amphitheaters() {
	const { t } = useTranslation();
	const [sortBy, setSortBy] = useState("created_at");
	const [sortDirection, setSortDirection] = useState("desc");
	const [search, setSearch] = useState("");
	const [group_id] = useState("");
	const [student_id] = useState("");

	const { isLoading, error, reload } = useAmphitheaters({
		sortBy,
		sortDirection,
		search,
		group_id,
		student_id,
	});
	const { optimisticAmphitheaters, deleteAmphitheater, deletingId } = useDeleteAmphitheater();

	const [method, setMethod] = useState("add");
	const [form, setForm] = useState(false);
	const [selected, setSelected] = useState(null);
	const [previewAmphi, setPreviewAmphi] = useState(null);

	const showForm = (action, data = null) => {
		setMethod(action);
		setSelected(data);
		setForm(true);
	};
	const hide = () => setForm(false);

	const handleSort = (colKey) => {
		if (sortBy === colKey) {
			setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
			return;
		}
		setSortBy(colKey);
		setSortDirection("asc");
	};

	const formatVenueType = (type) => {
		switch (type) {
			case "classroom_2d":
				return t("venueTypeClassroom2d", { defaultValue: "2D Classroom" });
			case "lecture_hall":
				return t("venueTypeLectureHall", { defaultValue: "Lecture Hall" });
			case "multi_level_theater":
				return t("venueTypeMultiLevel", { defaultValue: "Multi-Level Amphitheater" });
			case "custom":
				return t("venueTypeCustom", { defaultValue: "Custom Blueprint" });
			default:
				return t("venueTypeAmphitheater", { defaultValue: "Angled Amphitheater" });
		}
	};

	const columns = useMemo(
		() => [
			{
				key: "name",
				header: t("colName"),
				sortable: true,
				cellClassName: "font-medium",
				render: (amphi) => amphi.name || "—",
			},
			{
				key: "venue_type",
				header: t("venueLayoutCol", { defaultValue: "Blueprint" }),
				render: (amphi) => {
					const summary = summarizeVenueLayout(amphi);
					return (
						<div className="flex flex-wrap items-center gap-1.5">
							<StatusBadge tone={summary.levelsCount > 1 || summary.hasRotationOrCurve ? "primary" : "neutral"}>
								{formatVenueType(summary.venueType)}
							</StatusBadge>
							<span className="font-mono-num text-[11px] text-muted">
								{summary.levelsCount} {t("venueLevelsShort", { defaultValue: "lvl" })} · {summary.blocksCount}{" "}
								{t("venueBlocksShort", { defaultValue: "sec" })}
							</span>
						</div>
					);
				},
			},
			{
				key: "capacity",
				header: t("capacity"),
				sortable: true,
				mono: true,
				render: (amphi) => amphi.capacity ?? "—",
			},
			{
				key: "location",
				header: t("location"),
				sortable: true,
				cellClassName: "text-muted",
				render: (amphi) => amphi.location || "—",
			},
			{
				key: "actions",
				header: t("commonActions"),
				type: "actions",
				align: "end",
				skeletonActions: 3,
				render: (amphi) => {
					const isDeleting = deletingId === amphi.id;
					return (
						<>
							<IconButton
								tone="primary"
								size="md"
								aria-label={t("previewSeatMap", { defaultValue: "Preview seat map" })}
								dataLabel={`amphi-preview-${amphi.id}`}
								onClick={() => setPreviewAmphi(amphi)}
							>
								<Eye className="h-4 w-4" aria-hidden="true" />
							</IconButton>
							<IconButton
								tone="warning"
								size="md"
								aria-label={t("editAmphitheater")}
								dataLabel={`amphi-edit-${amphi.id}`}
								disabled={deletingId !== null}
								onClick={() => showForm("edit", amphi)}
							>
								<i className="fa-solid fa-pen-to-square" aria-hidden="true" />
							</IconButton>
							<IconButton
								tone="danger"
								size="md"
								aria-label={t("deleteAmphitheater")}
								dataLabel={`amphi-delete-${amphi.id}`}
								loading={isDeleting}
								disabled={deletingId !== null}
								onClick={() => deleteAmphitheater(amphi.id)}
							>
								<i className="fa-solid fa-trash" aria-hidden="true" />
							</IconButton>
						</>
					);
				},
			},
		],
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[deletingId, deleteAmphitheater, t]
	);

	return (
		<SafeBoundary variant="section" title={t("amphitheatersError")}>
			<Dialog
				open={form}
				size="full"
				dataLabel="amphi-form-dialog"
				title={method === "edit" ? t("editAmphitheater") : t("addAmphitheater")}
				subtitle={
					method === "edit"
						? selected?.name || undefined
						: t("amphiDialogSubtitle")
				}
				closeLabel={t("close")}
				onClose={hide}
			>
				<AmphiForm action={method} data={selected} hide={hide} />
			</Dialog>

			<Dialog
				open={Boolean(previewAmphi)}
				size="xl"
				dataLabel="amphi-preview-dialog"
				title={previewAmphi?.name || t("amphitheater")}
				subtitle={previewAmphi?.location || undefined}
				closeLabel={t("close")}
				onClose={() => setPreviewAmphi(null)}
			>
				{previewAmphi ? (
					<VenueSeatMap layout={normalizeVenueLayout(previewAmphi)} mode="book" />
				) : null}
			</Dialog>

			<DataTable
				dataLabel="amphitheaters-table"
				title={t("amphitheaters")}
				subtitle={t("amphitheatersSubtitle")}
				headerActions={
					<ActionButton
						variant="primary"
						size="sm"
						dataLabel="add-amphitheater-btn"
						onClick={() => showForm("add")}
					>
						<Plus className="h-3.5 w-3.5" aria-hidden="true" />
						<span>{t("addAmphitheater")}</span>
					</ActionButton>
				}
				search={search}
				onSearchChange={setSearch}
				searchPlaceholder={t("amphiSearchPlaceholder")}
				searchId="amphitheaters-search"
				columns={columns}
				data={optimisticAmphitheaters ?? []}
				rowKey={(amphi, idx) => amphi.id ?? idx}
				loading={isLoading && optimisticAmphitheaters.length === 0}
				skeletonRows={5}
				error={error}
				onRetry={reload}
				retryLabel={t("commonRetry")}
				sortBy={sortBy}
				sortDirection={sortDirection}
				onSort={handleSort}
				emptyTitle={t("noAmphitheatersFound")}
				emptyDescription={
					search
						? t("noAmphitheatersMatch")
						: t("noAmphitheatersEmptyDesc")
				}
				emptyActionLabel={search ? undefined : t("addAmphitheater")}
				onEmptyAction={search ? undefined : () => showForm("add")}
			/>
		</SafeBoundary>
	);
}
