import { useEffect, useState } from "react";
import { Checkouts } from "@/Management/Users/Users/Checkouts";
import { fetchMyCheckouts } from "@/services/students.js";

export function MyCheckouts() {
	const [student, setStudent] = useState({});

	useEffect(() => {
		fetchMyCheckouts().then((data) => setStudent(data?.student ?? {})).catch(() => { });
	}, []);

	return (
		<div className="p-4 flex flex-col bg-canvas shadow-lg rounded-lg">
			<h3 className=" font-semibold text-foreground">Checkouts</h3>
			<Checkouts student={student} />
		</div>
	);
}
