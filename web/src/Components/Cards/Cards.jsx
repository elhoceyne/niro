import { useState } from "react";
import CardLink from "./CardLink.jsx";
import { CardLevels } from "@/Management/Levels/CardLevels.jsx";
import { CardUsers } from "@/Management/Users/Users/CardUsers.jsx";
import { CardStudents } from "@/Management/Users/Students/CardStudents.jsx";
import { CardTeachers } from "@/Management/Users/Teachers/CardTeachers.jsx";
import { CardParents } from "@/Management/Users/Parents/CardParents.jsx";
import { CardGroups } from "@/Management/Groups/CardGroups.jsx";
import { Posts } from "@/Pages/News/Posts.jsx";
import { Sessions } from "@/Management/Sessions/Sessions.jsx";
import { Financials } from "@/Management/Financials/Financials.jsx";
import { Attendance } from "@/Management/Sessions/Attendance.jsx";
import { Exams } from "@/Management/Exams/Exams.jsx";
import { Dashboard } from "@/Pages/Dawarat/Dashboard.jsx";
import Library from "@/Pages/Library/Library.jsx";
import { useDashboardStats } from "@/hooks/useStats.js";

const MODAL_CONTENT = {
	financials: <Financials />,
	levels: <CardLevels />,
	Exams: <Exams />,
	users: <CardUsers />,
	students: <CardStudents />,
	parents: <CardParents />,
	teachers: <CardTeachers />,
	groups: <CardGroups />,
	sessions: <Sessions />,
	news: <Posts />,
	attendance: <Attendance />,
	dawarats: <Dashboard />,
	library: <Library />,
};

export function Cards() {
	const [modalId, setModalId] = useState(null);
	const [title, setTitle] = useState("financials");
	const { stats, reload } = useDashboardStats();

	const open = (id, t) => { setTitle(t); setModalId(id); };
	const close = () => { reload(); setModalId(null); };

	return (
		<>
			{modalId && (
				<div className="fixed bg-black/25 top-0 left-0 z-50 w-full h-screen  flex justify-center items-center px-12">
					<div
						data-aos="zoom-in"
						data-aos-duration={250}
						className="relative bg-white/70 backdrop-blur-xl w-full rounded-2xl h-[calc(100vh-3rem)]  shadow-xl  max-w-7xl  flex flex-col align-middle overflow-auto scrollbar-hide gap-4 p-4"
					>
						<div className="flex sticky top-0 right-0 flex-row-reverse items-center  justify-between ">
							<button
								className="text-center hover:text-white hover:bg-red-600 text-gray-500 w-8 h-8 rounded-full hover:shadow-lg outline-none flex items-center justify-center ease-linear transition-all duration-150"
								type="button"
								onClick={(event) => { event.preventDefault(); close(); }}
							>
								<i className="fa-solid fa-close text-base"></i>
							</button>
						</div>
						<div className="mb-8 p-4">
							{MODAL_CONTENT[title] ?? ""}
						</div>
					</div>
				</div>
			)}
			{/* Header */}
			<div className="flex flex-col">
				<div className="bg-sky-600 py-8 px-12 w-full @container relative">
					<div className="grid grid-cols-2 @6xl:grid-cols-4 gap-8">
						<div onClick={(e) => { e.preventDefault(); open(2, "library"); }}>
							<CardLink statSubtitle="departments" statTitle="Numidia Departments" statIconName="fa-solid fa-school" statIconColor="bg-blue-500" />
						</div>
						<div onClick={(e) => { e.preventDefault(); open(6, "students"); }}>
							<CardLink statSubtitle="students" statTitle={stats.students} statIconName="fa-solid fa-users" statIconColor="bg-blue-900" />
						</div>
						<div onClick={(e) => { e.preventDefault(); open(10, "sessions"); }}>
							<CardLink statSubtitle="sessions" statTitle="Groups Sessions Control" statIconName="fa-solid fa-users-rectangle" statIconColor="bg-red-500" />
						</div>
						<div onClick={(e) => { e.preventDefault(); open(11, "attendance"); }}>
							<CardLink statSubtitle="attendance" statTitle="Presence Control" statIconName="fa-solid fa-clipboard-list" statIconColor="bg-yellow-500" />
						</div>
					</div>
				</div>
				<div className="px-12  py-8 w-full @container relative">
					<div className="grid grid-cols-2 @6xl:grid-cols-4 gap-8">
						<div onClick={(e) => { e.preventDefault(); open(8, "teachers"); }}>
							<CardLink statSubtitle="Teachers" statTitle={stats.teachers} statIconName="fa-solid fa-chalkboard-user" statIconColor="bg-sky-500" />
						</div>
						<div onClick={(e) => { e.preventDefault(); open(9, "groups"); }}>
							<CardLink statSubtitle="groups" statTitle={stats.groups} statIconName="fa-solid fa-user-group" statIconColor="bg-cyan-500" />
						</div>
						<div onClick={(e) => { e.preventDefault(); open(13, "dawarats"); }}>
							<CardLink statSubtitle="Dawarat" statTitle="Dawarats Management" statIconName="fa-solid fa-book" statIconColor="bg-indigo-800" />
						</div>
						<div onClick={(e) => { e.preventDefault(); open(3, "levels"); }}>
							<CardLink statSubtitle="levels" statTitle={stats.levels} statIconName="fa-solid fa-window-restore" statIconColor="bg-slate-500" />
						</div>
					</div>
				</div>
				<div className="px-12  py-8 w-full @container relative">
					<div className="grid grid-cols-2 @6xl:grid-cols-4 gap-8">
						<div onClick={(e) => { e.preventDefault(); open(1, "financials"); }}>
							<CardLink statSubtitle="financials" statTitle={stats.financials} statIconName="fa-solid fa-hand-holding-dollar" statIconColor="bg-green-500" />
						</div>
						<div onClick={(e) => { e.preventDefault(); open(5, "users"); }}>
							<CardLink statSubtitle="users" statTitle={stats.users} statIconName="fa-solid fa-users-gear" statIconColor="bg-green-900" />
						</div>
						<div onClick={(e) => { e.preventDefault(); open(7, "parents"); }}>
							<CardLink statSubtitle="parents" statTitle={stats.parents} statIconName="fa-solid fa-person" statIconColor="bg-slate-700" />
						</div>
						<div onClick={(e) => { e.preventDefault(); open(4, "Exams"); }}>
							<CardLink statSubtitle="Exams" statTitle="Student Evaluation" statIconName="fa-solid fa-book" statIconColor="bg-indigo-800" />
						</div>
					</div>
				</div>
			</div>
		</>
	);
}
