import { useEffect, useState } from "react";
import { Checkouts } from "@/Management/Users/Users/Checkouts.jsx";
import { fetchMyCheckouts } from "@/services/students.js";

export function MyCheckouts() {
	const [student, setStudent] = useState({});

	useEffect(() => {
		fetchMyCheckouts().then((data) => setStudent(data?.student ?? {})).catch(() => {});
	}, []);

	return (
		<div className="p-4 flex flex-col bg-white shadow-lg rounded-lg">
			<h3 className=" font-semibold dark:text-white">Checkouts</h3>
			<Checkouts student={student} />
		</div>
	);
}
