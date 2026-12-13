import { lazy } from "react";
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
	const role = localStorage.getItem("role");
	const id = localStorage.getItem("user_id");

	if (role === "admin") {
		return null;
	}

	if (role === "student" || role === "parent" || role === "teacher") {
		return (
			<div className="space-y-6">
				<SafeBoundary
					variant="section"
					title="Schedule unavailable"
					description="Unable to load your program calendar right now."
					fallback={<CalendarSkeleton />}
				>
					<ProgramCalendar />
				</SafeBoundary>

				<SafeBoundary
					variant="section"
					title="Profile unavailable"
					description="Unable to load your account overview right now."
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
				title="Employee workspace unavailable"
				description="Unable to load the employee dashboard right now."
				fallback={<DetailSkeleton />}
			>
				<EmployeeDashboard />
			</SafeBoundary>
		);
	}

	return null;
}
