import React, { useRef } from "react";
import { IconButton } from "@/Components/UI/Primitives";

export const Chair = ({ onMouseDown, onMouseUp, onMouseEnter, onClick, row, col, chairs }) => {
	const chairRef = useRef(null);
	const cell = chairs?.[row]?.[col] ?? { selected: false, selecting: false, color: null };

	return (
		<IconButton
			ref={chairRef}
			tone={cell.selecting ? "primary" : "neutral"}
			size="lg"
			aria-label={`Row ${row + 1} Seat ${col + 1}`}
			aria-pressed={Boolean(cell.selected || cell.selecting)}
			dataLabel={`chair-r${row + 1}-c${col + 1}`}
			title={`Row ${row + 1}, Seat ${col + 1}`}
			onMouseUp={() => onMouseUp(row, col)}
			onClick={() => onClick(row, col)}
			onMouseDown={() => onMouseDown(row, col)}
			onMouseEnter={() => onMouseEnter(row, col, chairRef)}
			style={cell.color && !cell.selecting ? { backgroundColor: cell.color } : undefined}
			className={`m-0.5 h-11! w-11! text-lg! select-none ${
				cell.selecting
					? "border-2 border-primary bg-primary/20 text-primary"
					: cell.selected
						? "border-black/15 text-white dark:border-white/15"
						: "border-md-outline-variant bg-md-surface-lowest text-muted/50 hover:border-primary/40 hover:bg-md-primary-container/30 hover:text-primary/70"
			}`}
		>
			{cell.selected || cell.selecting ? (
				<i className="fa-solid fa-chair inline-flex items-center justify-center leading-none" aria-hidden="true" />
			) : null}
		</IconButton>
	);
};

export default Chair;
