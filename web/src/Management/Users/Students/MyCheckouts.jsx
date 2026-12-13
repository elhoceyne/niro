import { useEffect, useState } from "react";
import { FormErrorBanner, SafeBoundary, TableSkeleton } from "@/Components/Resilience";
import { extractApiErrors } from "@/config/axios.js";
import { Checkouts } from "@/Management/Users/Users/Checkouts";
import { fetchMyCheckouts } from "@/services/students.js";

export function MyCheckouts() {
	const [student, setStudent] = useState({});
	const [isLoading, setIsLoading] = useState(true);
	const [error, setError] = useState("");

	const loadCheckouts = async () => {
		setIsLoading(true);
		setError("");
		try {
			const data = await fetchMyCheckouts();
			if (Array.isArray(data)) {
				setStudent({ checkouts: data });
			} else {
				setStudent(data?.student ?? {});
			}
		} catch (err) {
			setError(extractApiErrors(err).message);
		} finally {
			setIsLoading(false);
		}
	};

	useEffect(() => {
		loadCheckouts();
	}, []);

	return (
		<SafeBoundary>
			<div className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 shadow-sm">
				<h3 className="font-semibold text-foreground">Checkouts</h3>
				<FormErrorBanner message={error} />
				{isLoading ? (
					<TableSkeleton rows={4} columns={4} />
				) : (
					<Checkouts student={student} getUser={loadCheckouts} />
				)}
			</div>
		</SafeBoundary>
	);
}
