import { useCallback, useEffect, useRef, useState } from "react";
import { RefreshCw } from "lucide-react";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { SectionHeader } from "@/Components/UI/Primitives";
import { extractApiErrors } from "@/config/axios.js";
import { Checkouts } from "@/Management/Users/Users/Checkouts";
import { fetchMyCheckouts } from "@/services/students.js";

const CHECKOUT_COLUMNS = [
	{ key: "group", header: "Group Name", nowrap: false },
	{ key: "price", header: "Price", mono: true },
	{ key: "discount", header: "Discount", mono: true },
	{ key: "balance", header: "Balance", mono: true },
];

export function MyCheckouts() {
	const [student, setStudent] = useState({});
	const [isLoading, setIsLoading] = useState(true);
	const [error, setError] = useState("");
	const requestIdRef = useRef(0);

	const loadCheckouts = useCallback(async () => {
		const requestId = ++requestIdRef.current;
		setIsLoading(true);
		setError("");
		try {
			const data = await fetchMyCheckouts();
			if (requestId !== requestIdRef.current) return;
			if (Array.isArray(data)) {
				setStudent({ checkouts: data });
			} else {
				setStudent(data?.student ?? {});
			}
		} catch (err) {
			if (requestId !== requestIdRef.current) return;
			setError(extractApiErrors(err).message);
		} finally {
			if (requestId === requestIdRef.current) {
				setIsLoading(false);
			}
		}
	}, []);

	useEffect(() => {
		loadCheckouts();
		return () => {
			requestIdRef.current += 1;
		};
	}, [loadCheckouts]);

	return (
		<SafeBoundary title="Unable to load checkouts" onReset={loadCheckouts}>
			<div className="w-full space-y-6">
				<SectionHeader
					title="Checkouts"
					subtitle="Review your course tuition balances, applied discounts, and payment status."
					action={
						<ActionButton
							type="button"
							variant="secondary"
							size="sm"
							loading={isLoading}
							loadingText="Refreshing..."
							onClick={loadCheckouts}
						>
							<RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
							<span>Refresh</span>
						</ActionButton>
					}
				/>

				{isLoading || error ? (
					<DataTable
						columns={CHECKOUT_COLUMNS}
						data={[]}
						loading={isLoading}
						skeletonRows={4}
						error={error}
						onRetry={loadCheckouts}
						emptyMessage="No checkouts found."
					/>
				) : (
					<Checkouts student={student} getUser={loadCheckouts} />
				)}
			</div>
		</SafeBoundary>
	);
}
