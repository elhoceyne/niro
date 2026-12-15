import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import chroma from "chroma-js";
import { Chair } from "./Chair";
import { useAmphitheaterMutation } from "@/hooks/useAmphitheaters.js";
import { ActionButton, FieldError, FormErrorBanner, SafeBoundary } from "@/Components/Resilience";
import { validateSchema } from "@/utils/validation.js";

function buildAmphiSchema(t) {
	const req = (field) =>
		z
			.string({ error: t("valFieldRequired", { field }) })
			.trim()
			.min(1, t("valFieldRequired", { field }));
	const posNum = (field) =>
		z.coerce
			.number({ error: t("valMustBeNumber", { field }) })
			.refine((n) => Number.isFinite(n) && n > 0, t("valMustBeGreaterThanZero", { field }));

	return z.object({
		name: req(t("colName")),
		location: req(t("location")),
		capacity: posNum(t("capacity")),
		nb_rows: posNum(t("rows")),
		nb_columns: posNum(t("columns")),
		sections: z
			.array(
				z.object({
					id: z.union([z.string(), z.number()]).optional(),
					starting_row: z.number().int().min(0),
					ending_row: z.number().int().min(0),
					starting_column: z.number().int().min(0),
					ending_column: z.number().int().min(0),
				})
			)
			.min(1, t("amphiSelectSectionMin")),
	});
}

function createEmptyGrid(rows, cols) {
	return Array.from({ length: rows }, () =>
		Array.from({ length: cols }, () => ({ selected: false, selecting: false, color: null }))
	);
}

function clampGridSize(val, fallback) {
	const parsed = parseInt(val, 10);
	return Number.isFinite(parsed) && parsed >= 1 ? parsed : fallback;
}

export function AmphiForm({ hide, data, action }) {
	const { t } = useTranslation();
	const amphiSchema = useMemo(() => buildAmphiSchema(t), [t]);
	const [name, setName] = useState("");
	const [location, setLocation] = useState("");
	const [capacity, setCapacity] = useState("");
	const [nbRowsInput, setNbRowsInput] = useState("10");
	const [nbColumnsInput, setNbColumnsInput] = useState("20");
	const [sections, setSections] = useState([]);
	const [chairs, setChairs] = useState(() => createEmptyGrid(10, 20));
	const [clientErrors, setClientErrors] = useState({});
	const [clientBanner, setClientBanner] = useState("");

	const nbRows = clampGridSize(nbRowsInput, 1);
	const nbColumns = clampGridSize(nbColumnsInput, 1);

	const { dispatch, isPending, error: serverError, fieldErrors: serverFieldErrors } = useAmphitheaterMutation(
		action,
		data,
		hide
	);

	const isSelecting = useRef(false);
	const selectionStart = useRef({ row: null, col: null });

	const clearFieldError = (field) => {
		if (clientErrors[field]) {
			setClientErrors((prev) => {
				const next = { ...prev };
				delete next[field];
				return next;
			});
		}
		if (clientBanner) setClientBanner("");
	};

	const toggleChair = (row, col) => {
		setChairs((prev) => {
			if (!prev[row]?.[col]) return prev;
			const updated = [...prev];
			updated[row] = [...updated[row]];
			updated[row][col] = { ...updated[row][col], selecting: true };
			return updated;
		});
	};

	const checkSection = (row, col) => {
		const startRow = selectionStart.current.row;
		const startCol = selectionStart.current.col;
		if (startRow === null || startCol === null) return true;
		for (let i = Math.min(row, startRow); i <= Math.max(row, startRow); i++) {
			for (let j = Math.min(col, startCol); j <= Math.max(col, startCol); j++) {
				if (chairs[i]?.[j]?.selected) return true;
			}
		}
		return false;
	};

	const selectChairsInRange = (start, end) => {
		if (start.row === null || start.col === null) return;
		setChairs((prev) =>
			prev.map((rowArr, rowIndex) =>
				rowArr.map((cell, colIndex) => ({
					...cell,
					selecting:
						rowIndex >= Math.min(start.row, end.row) &&
						rowIndex <= Math.max(start.row, end.row) &&
						colIndex >= Math.min(start.col, end.col) &&
						colIndex <= Math.max(start.col, end.col),
				}))
			)
		);
	};

	const handleMouseDown = (row, col) => {
		isSelecting.current = true;
		selectionStart.current = { row, col };
		toggleChair(row, col);
	};

	const handleMouseEnter = (row, col, chairRef) => {
		if (isSelecting.current) {
			selectChairsInRange(selectionStart.current, { row, col });
			chairRef?.current?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
		}
	};

	useEffect(() => {
		const handleWindowMouseUp = () => {
			if (!isSelecting.current) return;
			isSelecting.current = false;
			selectionStart.current = { row: null, col: null };
			setChairs((prev) =>
				prev.map((r) =>
					r.map((cell) => (cell.selecting ? { ...cell, selecting: false } : cell))
				)
			);
		};
		window.addEventListener("mouseup", handleWindowMouseUp);
		return () => window.removeEventListener("mouseup", handleWindowMouseUp);
	}, []);

	const handleMouseUp = (row, col) => {
		if (!isSelecting.current) return;
		const startRow = selectionStart.current.row;
		const startCol = selectionStart.current.col;
		isSelecting.current = false;

		if (startRow !== null && startCol !== null && !checkSection(row, col)) {
			setSections((prev) => [
				...prev,
				{
					ending_row: Math.max(row, startRow),
					ending_column: Math.max(col, startCol),
					starting_row: Math.min(row, startRow),
					starting_column: Math.min(col, startCol),
				},
			]);
			clearFieldError("sections");
		}

		setChairs((prev) =>
			prev.map((r) =>
				r.map((cell) => ({
					...cell,
					selecting: false,
				}))
			)
		);
	};

	const clear = () => {
		setChairs(createEmptyGrid(nbRows, nbColumns));
		setSections([]);
		isSelecting.current = false;
		selectionStart.current = { row: null, col: null };
		clearFieldError("sections");
	};

	const undoLastSection = () => {
		setSections((prev) => prev.slice(0, -1));
	};

	useEffect(() => {
		setSections((prev) =>
			prev
				.map((section) => {
					if (section.starting_row >= nbRows || section.starting_column >= nbColumns) {
						return null;
					}
					return {
						...section,
						ending_row: Math.min(section.ending_row, nbRows - 1),
						ending_column: Math.min(section.ending_column, nbColumns - 1),
					};
				})
				.filter(Boolean)
		);
	}, [nbColumns, nbRows]);

	useEffect(() => {
		setChairs((prevChairs) => {
			const updated = createEmptyGrid(nbRows, nbColumns);
			sections.forEach((section, idx) => {
				const hue = (120 + ((idx * 47) % 110));
				const fallbackColor = chroma.hsl(hue, 0.78, 0.38).hex().toUpperCase();
				const existingColor = prevChairs[section.starting_row]?.[section.starting_column]?.color;
				const color = existingColor || fallbackColor;
				for (let i = section.starting_row; i <= section.ending_row; i++) {
					for (let j = section.starting_column; j <= section.ending_column; j++) {
						if (i >= 0 && i < nbRows && j >= 0 && j < nbColumns && updated[i]?.[j]) {
							updated[i][j].color = prevChairs[i]?.[j]?.color ?? color;
							updated[i][j].selected = true;
						}
					}
				}
			});
			return updated;
		});
	}, [sections, nbRows, nbColumns]);

	useEffect(() => {
		if (action === "edit" && data) {
			setName(data.name ?? "");
			setCapacity(data.capacity ?? "");
			setLocation(data.location ?? "");
			setNbRowsInput(String(data.nb_rows ?? 10));
			setNbColumnsInput(String(data.nb_columns ?? 20));
			setSections(Array.isArray(data.sections) ? data.sections : []);
		}
	}, [action, data]);

	const hasClientErrors = Object.keys(clientErrors).length > 0;
	const fieldErrors = hasClientErrors ? clientErrors : serverFieldErrors ?? {};
	const bannerError = clientBanner || (!hasClientErrors ? serverError : "");

	const handleSubmit = async (event) => {
		event.preventDefault();
		const payload = {
			name,
			location,
			capacity,
			nb_rows: nbRowsInput === "" ? NaN : Number(nbRowsInput),
			nb_columns: nbColumnsInput === "" ? NaN : Number(nbColumnsInput),
			sections,
		};

		const validation = validateSchema(amphiSchema, payload);
		if (!validation.success) {
			setClientErrors(validation.fieldErrors);
			setClientBanner(validation.message);
			return;
		}

		setClientErrors({});
		setClientBanner("");
		await dispatch(validation.data);
	};

	const selectedSeatCount = sections.reduce(
		(sum, s) => sum + (s.ending_row - s.starting_row + 1) * (s.ending_column - s.starting_column + 1),
		0
	);

	return (
		<form onSubmit={handleSubmit} noValidate className="flex w-full flex-col space-y-4">
			<FormErrorBanner message={bannerError} className="w-full" />

			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<div>
					<label className="mb-1.5 block text-xs font-medium text-foreground" htmlFor="amphi-name">
						{t("colName")}
					</label>
					<input
						id="amphi-name"
						className="w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 py-2 text-sm text-foreground placeholder:text-placeholder transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
						onChange={(event) => {
							setName(event.target.value);
							clearFieldError("name");
						}}
						value={name}
						placeholder={t("amphiNamePlaceholder")}
						type="text"
					/>
					<FieldError error={fieldErrors.name} />
				</div>

				<div>
					<label className="mb-1.5 block text-xs font-medium text-foreground" htmlFor="amphi-location">
						{t("location")}
					</label>
					<input
						id="amphi-location"
						className="w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 py-2 text-sm text-foreground placeholder:text-placeholder transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
						onChange={(event) => {
							setLocation(event.target.value);
							clearFieldError("location");
						}}
						value={location}
						placeholder={t("amphiLocationPlaceholder")}
						type="text"
					/>
					<FieldError error={fieldErrors.location} />
				</div>

				<div>
					<label className="mb-1.5 block text-xs font-medium text-foreground" htmlFor="amphi-capacity">
						{t("capacity")}
					</label>
					<input
						id="amphi-capacity"
						className="font-mono-num w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 py-2 text-sm text-foreground placeholder:text-placeholder transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
						onChange={(event) => {
							setCapacity(event.target.value);
							clearFieldError("capacity");
						}}
						value={capacity}
						placeholder={t("amphiCapacityPlaceholder")}
						type="number"
						min="1"
						onWheel={(event) => event.target.blur()}
					/>
					<FieldError error={fieldErrors.capacity} />
				</div>

				<div className="grid grid-cols-2 gap-3">
					<div>
						<label className="mb-1.5 block text-xs font-medium text-foreground" htmlFor="amphi-rows">
							{t("rows")}
						</label>
						<input
							id="amphi-rows"
							type="number"
							onWheel={(e) => e.target.blur()}
							min={1}
							value={nbRowsInput}
							onChange={(e) => {
								setNbRowsInput(e.target.value);
								clearFieldError("nb_rows");
							}}
							className="font-mono-num w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 py-2 text-sm text-foreground transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
						/>
						<FieldError error={fieldErrors.nb_rows} />
					</div>
					<div>
						<label className="mb-1.5 block text-xs font-medium text-foreground" htmlFor="amphi-cols">
							{t("columns")}
						</label>
						<input
							id="amphi-cols"
							type="number"
							onWheel={(e) => e.target.blur()}
							min={1}
							value={nbColumnsInput}
							onChange={(e) => {
								setNbColumnsInput(e.target.value);
								clearFieldError("nb_columns");
							}}
							className="font-mono-num w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 py-2 text-sm text-foreground transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
						/>
						<FieldError error={fieldErrors.nb_columns} />
					</div>
				</div>
			</div>

			<SafeBoundary variant="section" title={t("seatingPreviewError")}>
				<div className="w-full overflow-hidden rounded-[20px] border border-md-outline-variant bg-md-surface-low">
					<div className="flex flex-wrap items-center justify-between gap-3 border-b border-md-outline-variant bg-md-surface-container/70 px-4 py-3">
						<div className="min-w-0">
							<p className="text-xs font-medium text-foreground">
								{t("seatingSections")}
							</p>
							<p className="text-xs text-muted">
								{t("seatingSectionsHint")}
							</p>
						</div>
						<div className="flex flex-wrap items-center gap-2">
							<span className="font-mono-num inline-flex items-center rounded-full border border-md-outline-variant bg-md-surface-lowest px-2.5 py-1 text-xs font-medium text-muted">
								{t("seatingSectionsSummary", {
									sections: sections.length,
									sectionLabel: sections.length === 1 ? t("sectionSingular") : t("sectionPlural"),
									seats: selectedSeatCount,
									seatLabel: selectedSeatCount === 1 ? t("seatSingular") : t("seatPlural"),
								})}
							</span>
							<ActionButton
								type="button"
								variant="outline"
								size="xs"
								disabled={sections.length === 0}
								onClick={undoLastSection}
							>
								{t("undo")}
							</ActionButton>
							<ActionButton
								type="button"
								variant="secondary"
								size="xs"
								disabled={sections.length === 0}
								onClick={clear}
							>
								{t("clearGrid")}
							</ActionButton>
						</div>
					</div>
					<div className="w-full overflow-auto p-3">
						<div className="mx-auto flex w-max flex-col flex-nowrap">
							{chairs.map((row, rowIndex) => (
								<div key={rowIndex} className="flex">
									{row.map((_, colIndex) => (
										<Chair
											key={colIndex}
											row={rowIndex}
											col={colIndex}
											onClick={() => {}}
											onMouseDown={handleMouseDown}
											onMouseEnter={handleMouseEnter}
											onMouseUp={handleMouseUp}
											chairs={chairs}
										/>
									))}
								</div>
							))}
						</div>
					</div>
				</div>
			</SafeBoundary>
			<FieldError error={fieldErrors.sections} />

			<div className="flex items-center justify-end gap-2.5 border-t border-md-outline-variant pt-4">
				<ActionButton
					type="button"
					variant="secondary"
					size="md"
					onClick={hide}
					disabled={isPending}
				>
					{t("cancel")}
				</ActionButton>
				<ActionButton
					type="submit"
					variant="primary"
					size="md"
					loading={isPending}
					loadingText={t("saving")}
				>
					{action === "edit" ? t("saveChanges") : t("saveAmphitheater")}
				</ActionButton>
			</div>
		</form>
	);
}
