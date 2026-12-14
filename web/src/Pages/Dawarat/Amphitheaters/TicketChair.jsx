import React from "react";
import { IconButton } from "@/Components/UI/Primitives";

export const TicketChair = ({ onClick, row, col, chairs }) => {
	const cell = chairs?.[row]?.[col] ?? { selected: false, selecting: false, color: null };

	return (
		<IconButton
			tone={cell.selecting ? "warning" : "neutral"}
			size="lg"
			aria-label={`Row ${row + 1} Seat ${col + 1}`}
			aria-pressed={Boolean(cell.selecting)}
			dataLabel={`seat-r${row + 1}-c${col + 1}`}
			data-available={cell.selected ? "true" : "false"}
			title={`Row ${row + 1}, Seat ${col + 1}`}
			disabled={!cell.selected}
			onClick={() => onClick(row, col)}
			style={
				cell.selecting
					? { backgroundColor: "#f7aa02" }
					: cell.color
						? { backgroundColor: cell.color }
						: undefined
			}
			className={`m-0.5 h-11! w-11! text-lg! select-none ${
				cell.selecting
					? "border-warning text-slate-950 ring-2 ring-warning/40"
					: cell.selected
						? "border-black/15 text-white shadow-2xs"
						: "border-border/60 bg-surface-elevated/50 text-muted/40"
			}`}
		>
			{cell.selected ? (
				<i className="fa-solid fa-chair inline-flex items-center justify-center leading-none" aria-hidden="true" />
			) : null}
		</IconButton>
	);
};

export default TicketChair;
