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
	library: <Library />,
};

export function FinancialCards() {
	const [modalIsOpen, setModalIsOpen] = useState(false);
	const [title, setTitle] = useState("financials");
	const { stats, reload } = useDashboardStats();

	const open = (t) => { setTitle(t); setModalIsOpen(true); };
	const close = () => { reload(); setModalIsOpen(false); };

	return (
		<>
			{modalIsOpen && (
				<div className="fixed bg-black/25 top-0 left-0 z-50 w-full h-screen  flex justify-center items-center px-12">
					<div
						data-aos="zoom-in-down"
						className=" bg-slate-50/80 backdrop-blur-lg w-full rounded-lg h-[calc(100vh-3rem)]  flex flex-col align-middle overflow-auto scrollbar-hide gap-4 p-4"
					>
						<div className="flex flex-row-reverse items-center  justify-between ">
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
			<div className="flex flex-col  gap-4">
				<div className="bg-sky-600 px-12 py-8 w-full">
					<div className="grid grid-cols-2 xl:grid-cols-4 gap-8">
						<div onClick={(e) => { e.preventDefault(); open("financials"); }}>
							<CardLink statSubtitle="financials" statTitle={stats.financials} statIconName="fa-solid fa-hand-holding-dollar" statIconColor="bg-green-500" />
						</div>
						<div onClick={(e) => { e.preventDefault(); open("students"); }}>
							<CardLink statSubtitle="students" statTitle={stats.students} statIconName="fa-solid fa-users" statIconColor="bg-blue-900" />
						</div>
						<div onClick={(e) => { e.preventDefault(); open("teachers"); }}>
							<CardLink statSubtitle="Teachers" statTitle={stats.teachers} statIconName="fa-solid fa-chalkboard-user" statIconColor="bg-sky-500" />
						</div>
						<div onClick={(e) => { e.preventDefault(); open("groups"); }}>
							<CardLink statSubtitle="groups" statTitle={stats.groups} statIconName="fa-solid fa-user-group" statIconColor="bg-cyan-500" />
						</div>
					</div>
				</div>
			</div>
		</>
	);
}
