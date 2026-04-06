import React, { useEffect, useState } from "react";
import Sidebar from "@/Components/Navbars/Sidebar.jsx";
import Navbar from "@/Components/Navbars/Navbar.jsx";
import FooterSmall from "@/Components/Footers/FooterSmall.jsx";
import { VerifyToken } from "@/Auth/VerifyToken.jsx";
import NavLinks from "@/Components/Navbars/NavLinks.jsx";
// Import your FooterSmall component

const DashboardLayout = (props) => {
	const [sidebar, setSidebar] = useState("hidden");
	const [role, setRole] = useState(localStorage.getItem("role"));
	useEffect(() => {
		setRole(localStorage.getItem("role"));
	}, []);

	return (
		<div className="h-screen relative w-full flex flex-row">
			<Sidebar sidebar={sidebar} setSidebar={setSidebar} />
			<div className="w-full overflow-x-hidden">
				<Navbar sidebar={sidebar} setSidebar={setSidebar} />
				{role === "admin" && props.header}
				<div className="px-12 py-4 w-full">
					{props.links?.length > 0 && <NavLinks items={props.links}></NavLinks>}
					{props.children}
					<FooterSmall />
				</div>
			</div>
			<VerifyToken />
		</div>
	);
};

export default DashboardLayout;
