import { lazy } from "react";
import { useAtomValue } from "jotai";
import { useTranslation } from "react-i18next";
import { userAtom } from "@/Components/Atoms/AuthAtoms";
import {
	CalendarSkeleton,
	DetailSkeleton,
	SafeBoundary,
} from "@/Components/Resilience";

const EmployeeDashboard = lazy(() =>
	import("./EmployeeDashboard").then((m) => ({ default: m.EmployeeDashboard }))
);
const ProgramCalendar = lazy(() =>
	import("@/Management/Sessions/ProgramCalendar").then((m) => ({
		default: m.ProgramCalendar,
	}))
);
const User = lazy(() =>
	import("@/Management/Users/Users/User").then((m) => ({ default: m.User }))
);

export function Dashboard() {
	const { t } = useTranslation();
	const user = useAtomValue(userAtom);
	const role = user?.role || localStorage.getItem("role");
	const id = user?.id || localStorage.getItem("user_id");

	if (role === "admin") {
		return null;
	}

	if (role === "student" || role === "parent" || role === "supervisor" || role === "teacher") {
		return (
			<div className="min-w-0 space-y-6">
				<SafeBoundary
					variant="section"
					title={t("scheduleUnavailable")}
					description={t("scheduleUnavailableDesc")}
					fallback={<CalendarSkeleton />}
				>
					<div className="w-full min-w-0 overflow-x-auto">
						<ProgramCalendar />
					</div>
				</SafeBoundary>

				<SafeBoundary
					variant="section"
					title={t("profileUnavailable")}
					description={t("profileUnavailableDesc")}
					fallback={<DetailSkeleton />}
					resetKeys={[id]}
				>
					<User userId={id} />
				</SafeBoundary>
			</div>
		);
	}

	if (role === "employee") {
		return (
			<SafeBoundary
				variant="section"
				title={t("employeeWorkspaceUnavailable")}
				description={t("employeeWorkspaceUnavailableDesc")}
				fallback={<DetailSkeleton />}
			>
				<EmployeeDashboard />
			</SafeBoundary>
		);
	}

	return null;
}
