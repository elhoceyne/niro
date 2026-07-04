import React, { useRef } from "react";

export const TicketChair = ({ onClick, row, col, chairs }) => {
	const chairRef = useRef(null);
	return (
		<div
			ref={chairRef}
			onClick={() => onClick(row, col)}
			style={{
				backgroundColor: chairs[row][col].selecting ? "#f7aa02" : chairs[row][col].color,
			}}
			className={`w-12! h-12!  text-3xl cursor-pointer rounded flex items-center justify-center select-none ${chairs[row][col].selecting ? " text-foreground" : chairs[row][col].selected ? "" : "bg-surface"
				}`}
		>
			{chairs[row][col].selected ? <i className="fa-solid fa-chair" /> : ""}
		</div>
	);
};

export default TicketChair;
