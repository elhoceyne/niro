import { lazy, useCallback, useEffect, useState } from "react";
import { CardLink } from "./CardLink";
import {
	ActionButton,
	CardGridSkeleton,
	FormErrorBanner,
	SafeBoundary,
	SectionLoader,
} from "@/Components/Resilience";
import { useDashboardStats } from "@/hooks/useStats.js";

const lazyNamed = (loader, exportName) =>
	lazy(() => loader().then((m) => ({ default: m[exportName] ?? m.default })));

const MODAL_COMPONENTS = {
	financials: lazyNamed(() => import("@/Management/Financials/Financials"), "Financials"),
	levels: lazyNamed(() => import("@/Management/Levels/CardLevels"), "CardLevels"),
	Exams: lazyNamed(() => import("@/Management/Exams/Exams"), "Exams"),
	users: lazyNamed(() => import("@/Management/Users/Users/CardUsers"), "CardUsers"),
	students: lazyNamed(() => import("@/Management/Users/Students/CardStudents"), "CardStudents"),
	parents: lazyNamed(() => import("@/Management/Users/Parents/CardParents"), "CardParents"),
	teachers: lazyNamed(() => import("@/Management/Users/Teachers/CardTeachers"), "CardTeachers"),
	groups: lazyNamed(() => import("@/Management/Groups/CardGroups"), "CardGroups"),
	sessions: lazyNamed(() => import("@/Management/Sessions/Sessions"), "Sessions"),
	news: lazyNamed(() => import("@/Pages/News/Posts"), "Posts"),
	attendance: lazyNamed(() => import("@/Management/Sessions/Attendance"), "Attendance"),
	library: lazyNamed(() => import("@/Pages/Library/Library"), "Library"),
};

export function FinancialCards() {
	const [modalIsOpen, setModalIsOpen] = useState(false);
	const [title, setTitle] = useState("financials");
	const { stats, isLoading, error, reload } = useDashboardStats();

	const open = (t) => {
		setTitle(t);
		setModalIsOpen(true);
	};

	const close = useCallback(() => {
		reload();
		setModalIsOpen(false);
	}, [reload]);

	useEffect(() => {
		if (!modalIsOpen) return;
		const onKeyDown = (event) => {
			if (event.key === "Escape") close();
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [modalIsOpen, close]);

	const ActiveModal = MODAL_COMPONENTS[title] || null;

	return (
		<>
			{modalIsOpen && (
				<div
					role="dialog"
					aria-modal="true"
					aria-label={title}
					className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 px-4 backdrop-blur-sm sm:px-12"
					onClick={(event) => {
						if (event.currentTarget === event.target) close();
					}}
				>
					<div
						data-aos="zoom-in-down"
						className="flex h-[calc(100vh-3rem)] w-full max-w-7xl flex-col gap-4 overflow-auto rounded-2xl border border-border bg-surface p-4 text-foreground shadow-2xl scrollbar-hide"
					>
						<div className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-surface/95 pb-2 backdrop-blur-sm">
							<h6 className="text-base font-semibold capitalize text-foreground">
								{title}
							</h6>
							<button
								className="flex h-8 w-8 items-center justify-center rounded-lg text-muted transition-colors duration-150 hover:bg-danger/10 hover:text-danger focus-visible:outline-2 focus-visible:outline-primary"
								type="button"
								aria-label="Close modal"
								onClick={close}
							>
								<i className="fa-solid fa-xmark text-base" />
							</button>
						</div>
						<div className="mb-8 p-2 sm:p-4">
							<SafeBoundary
								variant="section"
								title={`Unable to load ${title}`}
								fallback={<SectionLoader label={`Loading ${title}...`} />}
								resetKeys={[title, modalIsOpen]}
							>
								{ActiveModal ? <ActiveModal /> : null}
							</SafeBoundary>
						</div>
					</div>
				</div>
			)}

			<div className="flex flex-col gap-4">
				{error && !isLoading ? (
					<div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-danger/30 bg-danger/10 p-4">
						<FormErrorBanner message={error} className="border-0 bg-transparent p-0" />
						<ActionButton variant="secondary" onClick={reload}>
							Retry
						</ActionButton>
					</div>
				) : null}

				{isLoading ? (
					<div className="rounded-2xl bg-primary/10 p-6">
						<CardGridSkeleton count={4} />
					</div>
				) : (
					<div className="w-full rounded-2xl bg-primary px-6 py-8 sm:px-10">
						<div className="grid grid-cols-1 gap-6 sm:grid-cols-2 xl:grid-cols-4">
							<button type="button" className="text-start" onClick={() => open("financials")}>
								<CardLink
									statSubtitle="financials"
									statTitle={stats.financials}
									statIconName="fa-solid fa-hand-holding-dollar"
									statIconColor="bg-success"
								/>
							</button>
							<button type="button" className="text-start" onClick={() => open("students")}>
								<CardLink
									statSubtitle="students"
									statTitle={stats.students}
									statIconName="fa-solid fa-users"
									statIconColor="bg-secondary"
								/>
							</button>
							<button type="button" className="text-start" onClick={() => open("teachers")}>
								<CardLink
									statSubtitle="Teachers"
									statTitle={stats.teachers}
									statIconName="fa-solid fa-chalkboard-user"
									statIconColor="bg-primary"
								/>
							</button>
							<button type="button" className="text-start" onClick={() => open("groups")}>
								<CardLink
									statSubtitle="groups"
									statTitle={stats.groups}
									statIconName="fa-solid fa-user-group"
									statIconColor="bg-info"
								/>
							</button>
						</div>
					</div>
				)}
			</div>
		</>
	);
}
