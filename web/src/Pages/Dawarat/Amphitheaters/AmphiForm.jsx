import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import chroma from "chroma-js";
import { Chair } from "./Chair";
import { useAmphitheaterMutation } from "@/hooks/useAmphitheaters.js";
import { ActionButton, FieldError, FormErrorBanner, SafeBoundary } from "@/Components/Resilience";
import { positiveNumberSchema, requiredString, validateSchema } from "@/utils/validation.js";

const amphiSchema = z.object({
	name: requiredString("Name"),
	location: requiredString("Location"),
	capacity: positiveNumberSchema("Capacity"),
	nb_rows: positiveNumberSchema("Rows"),
	nb_columns: positiveNumberSchema("Columns"),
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
		.min(1, "Select at least one seating section"),
});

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
			chairRef?.current?.scrollIntoView({ behavior: "smooth", block: "center", inline: "center" });
		}
	};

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
				const fallbackColor = chroma.hsl(hue, 0.8, 0.45).hex().toUpperCase();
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

	return (
		<form onSubmit={handleSubmit} noValidate className="flex flex-col items-center px-8">
			<FormErrorBanner message={bannerError} className="mb-3 w-full" />

			<div className="my-2 w-full">
				<label className="block uppercase text-foreground font-bold" htmlFor="amphi-name">
					Name
				</label>
				<input
					id="amphi-name"
					className="my-2 p-3 text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
					onChange={(event) => {
						setName(event.target.value);
						clearFieldError("name");
					}}
					value={name}
					placeholder="Name"
					type="text"
				/>
				<FieldError error={fieldErrors.name} />
			</div>

			<div className="my-2 w-full">
				<label className="block uppercase text-foreground font-bold" htmlFor="amphi-location">
					Location
				</label>
				<input
					id="amphi-location"
					className="my-2 p-3 text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
					onChange={(event) => {
						setLocation(event.target.value);
						clearFieldError("location");
					}}
					value={location}
					placeholder="Location"
					type="text"
				/>
				<FieldError error={fieldErrors.location} />
			</div>

			<div className="my-2 w-full">
				<label className="block uppercase text-foreground font-bold" htmlFor="amphi-capacity">
					Capacity
				</label>
				<input
					id="amphi-capacity"
					className="my-2 p-3 text-foreground bg-canvas rounded-lg shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
					onChange={(event) => {
						setCapacity(event.target.value);
						clearFieldError("capacity");
					}}
					value={capacity}
					placeholder="Capacity"
					type="number"
					min="1"
					onWheel={(event) => event.target.blur()}
				/>
				<FieldError error={fieldErrors.capacity} />
			</div>

			<div className="flex flex-wrap items-center gap-4 w-full my-2">
				<div className="flex items-center gap-2">
					<label htmlFor="amphi-rows">Number of Rows:</label>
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
						className="w-20 rounded border border-border bg-canvas px-2 py-1"
					/>
				</div>
				<div className="flex items-center gap-2">
					<label htmlFor="amphi-cols">Number of Columns:</label>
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
						className="w-20 rounded border border-border bg-canvas px-2 py-1"
					/>
				</div>
				<button
					type="button"
					onClick={clear}
					className="rounded border border-border bg-canvas px-3 py-1 text-sm font-medium hover:bg-accent"
				>
					Clear Grid
				</button>
			</div>
			<div className="w-full">
				<FieldError error={fieldErrors.nb_rows || fieldErrors.nb_columns || fieldErrors.sections} />
			</div>

			<SafeBoundary variant="section" title="Seating preview error">
				<div className="overflow-auto w-full my-4 h-full">
					<div className="flex scroll-auto m-auto flex-col flex-nowrap overflow-auto w-fit">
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
			</SafeBoundary>

			<div className="flex justify-center my-2 w-full">
				<ActionButton
					type="submit"
					loading={isPending}
					loadingText="Saving..."
					className="w-full py-2.5 font-bold uppercase"
				>
					Save
				</ActionButton>
			</div>
		</form>
	);
}
