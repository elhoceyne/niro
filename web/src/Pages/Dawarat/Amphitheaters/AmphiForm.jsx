import { useEffect, useRef, useState } from "react";
import { Chair } from "./Chair";
import chroma from "chroma-js";
import { Loading } from "@/Components/Loaders/Loading";
import { useAmphitheaterMutation } from "@/hooks/useAmphitheaters.js";

export function AmphiForm({ hide, data, action }) {
	const [name, setName] = useState("");
	const [location, setLocation] = useState("");
	const [capacity, setCapacity] = useState();
	const [nbRows, setNbRows] = useState(10);
	const [nbColumns, setNbColumns] = useState(20);
	const [sections, setSections] = useState([]);
	const [chairs, setChairs] = useState(
		Array.from({ length: 10 }, () =>
			Array.from({ length: 20 }, () => ({ selected: false, selecting: false, color: null }))
		)
	);

	const { dispatch, isPending } = useAmphitheaterMutation(action, data, hide);

	const isSelecting = useRef(false);
	const selectionStart = useRef({ row: null, col: null });

	const handleMouseDown = (row, col) => {
		isSelecting.current = true;
		selectionStart.current = { row, col };
		toggleChair(row, col);
	};

	const handleMouseEnter = (row, col, chairRef) => {
		if (isSelecting.current) {
			selectChairsInRange(selectionStart.current, { row, col });
			chairRef.current.scrollIntoView({ behavior: "smooth", block: "center", inline: "center" });
		}
	};

	const handleMouseUp = (row, col) => {
		if (isSelecting.current) {
			if (checkSection(row, col)) {
				isSelecting.current = false;
			} else {
				setSections((prev) => [
					...prev,
					{
						ending_row: Math.max(row, selectionStart.current.row),
						ending_column: Math.max(col, selectionStart.current.col),
						starting_row: Math.min(row, selectionStart.current.row),
						starting_column: Math.min(col, selectionStart.current.col),
					},
				]);
				isSelecting.current = false;
			}
			setChairs((prev) =>
				prev.map((r, rowIndex) =>
					r.map((_, colIndex) => ({
						selecting: false,
						selected: prev[rowIndex][colIndex].selected,
						color: prev[rowIndex][colIndex].color,
					}))
				)
			);
		}
	};

	const toggleChair = (row, col) => {
		setChairs((prev) => {
			const updated = [...prev];
			updated[row] = [...updated[row]];
			updated[row][col] = { ...updated[row][col], selecting: true };
			return updated;
		});
	};

	const checkSection = (row, col) => {
		for (let i = Math.min(row, selectionStart.current.row); i <= Math.max(row, selectionStart.current.row); i++) {
			for (let j = Math.min(col, selectionStart.current.col); j <= Math.max(col, selectionStart.current.col); j++) {
				if (chairs[i][j].selected) return true;
			}
		}
		return false;
	};

	const selectChairsInRange = (start, end) => {
		setChairs((prev) =>
			prev.map((row, rowIndex) =>
				row.map((_, colIndex) => ({
					selecting:
						rowIndex >= Math.min(start.row, end.row) &&
						rowIndex <= Math.max(start.row, end.row) &&
						colIndex >= Math.min(start.col, end.col) &&
						colIndex <= Math.max(start.col, end.col),
					selected: prev[rowIndex][colIndex].selected,
					color: prev[rowIndex][colIndex].color,
				}))
			)
		);
	};

	const clear = () => {
		setChairs(Array.from({ length: nbRows }, () =>
			Array.from({ length: nbColumns }, () => ({ selected: false, selecting: false, color: null }))
		));
		setSections([]);
		isSelecting.current = false;
		selectionStart.current = { row: null, col: null };
	};

	useEffect(() => {
		const updated = Array.from({ length: nbRows }, () =>
			Array.from({ length: nbColumns }, () => ({ selected: false, selecting: false, color: null }))
		);
		setSections((prev) =>
			prev
				.map((section) => {
					const isOutside = section.starting_row >= nbRows || section.ending_row >= nbRows || section.starting_column >= nbColumns || section.ending_column >= nbColumns;
					if (isOutside) {
						if (section.starting_row > nbRows || section.starting_column > nbColumns) return null;
						return { ...section, ending_row: Math.min(section.ending_row, nbRows - 1), ending_column: Math.min(section.ending_column, nbColumns - 1) };
					}
					return section;
				})
				.filter(Boolean)
		);
		setChairs(updated);
	}, [nbColumns, nbRows]);

	useEffect(() => {
		const updated = Array.from({ length: nbRows }, () =>
			Array.from({ length: nbColumns }, () => ({ selected: false, selecting: false, color: null }))
		);
		const randomHue = Math.random() * (230 - 120) + 120;
		sections.forEach((section) => {
			const c = chroma.hsl(randomHue, 0.8, 0.45).hex().toUpperCase();
			for (let i = section.starting_row; i <= section.ending_row; i++) {
				for (let j = section.starting_column; j <= section.ending_column; j++) {
					if (i < nbRows && j < nbColumns) {
						updated[i][j].color = chairs[i]?.[j]?.color ?? c;
						updated[i][j].selected = true;
					}
				}
			}
		});
		setChairs(updated);
	}, [sections]);

	useEffect(() => {
		if (action === "edit") {
			setName(data?.name ?? "");
			setCapacity(data?.capacity);
			setLocation(data?.location ?? "");
			setSections(data?.sections ?? []);
		}
	}, []);

	return (
		<div className="flex flex-col items-center px-8">
			<div className="my-2 w-full ">
				<label className="block uppercase text-foreground  font-bold ">Name</label>
				<input
					className="my-2 p-3   text-foreground bg-canvas rounded-lg  shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
					onChange={(event) => { setName(event.target.value); }}
					value={name}
					placeholder="Name"
					type="text"
				></input>
			</div>
			<div className="my-2 w-full">
				<label className="block uppercase text-foreground  font-bold ">Location</label>
				<input
					className="my-2 p-3   text-foreground bg-canvas rounded-lg  shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
					onChange={(event) => { setLocation(event.target.value); }}
					value={location}
					placeholder="Location"
					type="text"
				></input>
			</div>
			<div className="my-2 w-full">
				<label className="block uppercase text-foreground  font-bold ">Capacity</label>
				<input
					className="my-2 p-3   text-foreground bg-canvas rounded-lg  shadow focus:outline-none focus:ring w-full ease-linear transition-all duration-150"
					onChange={(event) => { setCapacity(event.target.value); }}
					value={capacity}
					placeholder="Capacity"
					type="number"
					onWheel={(event) => event.target.blur()}
				></input>
			</div>
			<div className="flex flex-row items-center gap-4">
				<label>Number of Rows:</label>
				<input type="number" onWheel={(e) => e.target.blur()} min={1} value={nbRows} onChange={(e) => setNbRows(parseInt(e.target.value))} className="w-16 border" />
				<label>Number of Columns:</label>
				<input type="number" onWheel={(e) => e.target.blur()} min={1} value={nbColumns} onChange={(e) => setNbColumns(parseInt(e.target.value))} className="w-16 border" />
				<label>Clear</label>
				<button onClick={clear} className="w-16 border">X</button>
			</div>
			<div className="overflow-auto w-full my-4 h-full">
				<div className="flex scroll-auto m-auto flex-col flex-nowrap overflow-auto w-fit ">
					{chairs.map((row, rowIndex) => (
						<div key={rowIndex} className="flex">
							{row.map((col, colIndex) => (
								<Chair
									key={colIndex}
									row={rowIndex}
									col={colIndex}
									onClick={() => { }}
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
			<div className="flex justify-center my-2 w-full">
				<button
					className=" text-foreground w-full py-2 bg-primary bg-primary font-bold uppercase  px-4  rounded-lg shadow hover:shadow-md outline-none focus:outline-none  ease-linear transition-all duration-150"
					type="button"
					onClick={() => dispatch({ name, location, capacity, nb_columns: nbColumns, nb_rows: nbRows, sections })}
					disabled={isPending}
				>
					{isPending ? <Loading width="20px" height={"20px"} color="white" weight={"2px"}></Loading> : ""}
					Save
				</button>
			</div>
		</div>
	);
}
