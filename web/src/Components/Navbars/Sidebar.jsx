/*eslint-disable*/
import React, { useEffect } from "react";
import { Link, useLocation } from "react-router-dom";

import AdminSidebar from "./AdminSidebar.jsx";
import StudentSidebar from "./StudentSidebar.jsx";
import ParentSidebar from "./ParentSidebar.jsx";
import TeacherSidebar from "./TeacherSidebar.jsx";
import StaffSidebar from "./StaffSidebar.jsx";

export default function Sidebar({ sidebar, setSidebar }) {
	let location = useLocation();
	const role = localStorage.getItem("role");

	return (
		<>
			{role === "admin" ? (
				<AdminSidebar sidebar={sidebar} setSidebar={setSidebar} />
			) : role === "student" ? (
				<StudentSidebar sidebar={sidebar} setSidebar={setSidebar} />
			) : role === "parent" ? (
				<ParentSidebar sidebar={sidebar} setSidebar={setSidebar} />
			) : role === "teacher" ? (
				<TeacherSidebar sidebar={sidebar} setSidebar={setSidebar} />
			) : role === "employee" ? (
				<StaffSidebar sidebar={sidebar} setSidebar={setSidebar} />
			) : (
				""
			)}
		</>
	);
}
