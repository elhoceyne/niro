import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { RefreshCw } from "lucide-react";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { SectionHeader } from "@/Components/UI/Primitives";
import { extractApiErrors } from "@/config/axios.js";
import { Checkouts } from "@/Management/Users/Users/Checkouts";
import { fetchMyCheckouts } from "@/services/students.js";

export function MyCheckouts() {
	const { t } = useTranslation();
	const [student, setStudent] = useState({});
	const [isLoading, setIsLoading] = useState(true);
	const [error, setError] = useState("");
	const requestIdRef = useRef(0);

	const checkoutColumns = useMemo(
		() => [
			{ key: "group", header: t("groupName"), nowrap: false },
			{ key: "price", header: t("price"), mono: true },
			{ key: "discount", header: t("discount"), mono: true },
			{ key: "balance", header: t("balanceLabel"), mono: true },
		],
		[t]
	);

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
		<SafeBoundary title={t("unableToLoadCheckouts")} onReset={loadCheckouts}>
			<div className="w-full space-y-6">
				<SectionHeader
					title={t("checkoutsTitle")}
					subtitle={t("myCheckoutsSubtitle")}
					action={
						<ActionButton
							type="button"
							variant="secondary"
							size="sm"
							loading={isLoading}
							loadingText={t("refreshing")}
							onClick={loadCheckouts}
						>
							<RefreshCw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
							<span>{t("refresh")}</span>
						</ActionButton>
					}
				/>

				{isLoading || error ? (
					<DataTable
						columns={checkoutColumns}
						data={[]}
						loading={isLoading}
						skeletonRows={4}
						error={error}
						onRetry={loadCheckouts}
						retryLabel={t("commonRetry")}
						emptyMessage={t("noCheckoutsFound")}
					/>
				) : (
					<Checkouts student={student} getUser={loadCheckouts} />
				)}
			</div>
		</SafeBoundary>
	);
}
