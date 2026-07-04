import { userAtom } from "@/Components/Atoms/AuthAtoms";
import { useAtom } from "jotai";
import React, { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import logo from "@/assets/img/Numidia Education Group Logo/png/primary.png";

export function StaffSidebar({ sidebar, setSidebar }) {
	let location = useLocation();
	const [isExpanded, setISExpanded] = useState([false, false, false, false, false]);
	const [user,] = useAtom(userAtom);
	const [permissions, setPermissions] = useState([]);
	useEffect(() => { }, [isExpanded]);

	useEffect(() => {
		setPermissions(() => {
			return user?.permissions?.map((_) => {
				return _.name;
			});
		});
	}, [user]);

	useEffect(() => {
		console.log(permissions);
	}, [permissions]);
	return (
		<>
			{sidebar === "flex" ? (
				<div
					onClick={(event) => {
						event.preventDefault();
						if (sidebar === "hidden") {
							setSidebar("flex");
						} else {
							setSidebar("hidden");
						}
					}}
					className="fixed  2xl:hidden text-foreground left-0  top-0 w-full bg-black/70 z-30  h-screen"
				></div>
			) : (
				""
			)}

			<nav data-aos={"fade-right"} className={"md:sticky fixed w-96! top-0 left-0 bg-canvas " + sidebar + "   flex-wrap  z-40   h-screen overflow-auto p-4"}>
				<div className="  flex flex-col  w-full  gap-4">
					<Link to="/" className="text-foreground  font-medium leading-relaxed flex items-center w-full justify-center  whitespace-nowrap capitalize cursor-pointer my-2">
						<img className="w-20 h-auto shadow hover:shadow-lg rounded-full" src={logo}></img>
					</Link>

					{/* Divider */}
					<hr className="w-full" />
					{/* Heading */}
					<p
						className={
							isExpanded[0]
								? "w-full font-bold rounded-lg capitalize bg-secondary-hover text-foreground p-3 cursor-pointer no-underline text-sm"
								: "w-full font-bold text-foreground  capitalize cursor-pointer no-underline text-sm"
						}
						onClick={() =>
							setISExpanded((prev) => {
								return prev.map((item, index) => (index === 0 ? !item : item));
							})
						}
					>
						<i className="fa-solid fa-house mr-4"></i>
						Main pages
					</p>
					{/* Navigation */}

					{isExpanded[0] ? (
						<ul data-aos="fade-up" className="pl-4 transition-all duration-300 md:flex-col w-full flex flex-col list-none">
							<li className="items-center">
								<Link
									className={
										" capitalize  font-medium  transition-all ease-in-out duration-300 p-3 flex items-center gap-3 text-sm " +
										(location.pathname == "/dashboard" ? "text-accent bg-primary rounded-lg " : "text-foreground hover:text-muted")
									}
									to="/dashboard"
								>
									<i className={"fa-solid text-base fa-gauge-high   " + (location.pathname == "/dashboard" ? "" : "text-accent")}></i> Dashboard
								</Link>
							</li>
							{permissions?.includes("financials") && (
								<li className="items-center">
									<Link
										className={
											" capitalize  font-medium  transition-all ease-in-out duration-300 p-3 flex items-center gap-3 text-sm " +
											(location.pathname == "/financials" ? "text-accent bg-primary rounded-lg " : "text-foreground hover:text-muted")
										}
										to="/financials"
									>
										<i className={"fa-solid text-base fa-hand-holding-dollar   " + (location.pathname == "/financials" ? "" : "text-accent")}></i> financials
									</Link>
								</li>
							)}
							{permissions?.includes("statistics") && (
								<li className="items-center">
									<Link
										className={
											" capitalize  font-medium  transition-all ease-in-out duration-300 p-3 flex items-center gap-3 text-sm " +
											(location.pathname == "/stats" ? "text-accent bg-primary rounded-lg " : "text-foreground hover:text-muted")
										}
										to="/stats"
									>
										<i className={"fa-solid text-base fa-chart-pie   " + (location.pathname == "/stats" ? "" : "text-accent")}></i> Statistics
									</Link>
								</li>
							)}
							<li className="items-center">
								<Link
									className={
										" capitalize  font-medium  transition-all ease-in-out duration-300 p-3 flex items-center gap-3 text-sm " +
										(location.pathname == "/inbox" ? "text-accent bg-primary rounded-lg " : "text-foreground hover:text-muted")
									}
									to="/inbox"
								>
									<i className={"fa-solid text-base fa-bell   " + (location.pathname == "/inbox" ? "" : "text-accent")}></i> Notifications
								</Link>
							</li>
							<li className="items-center">
								<Link
									className={
										" capitalize  font-medium  transition-all ease-in-out duration-300 p-3 flex items-center gap-3 text-sm " +
										(location.pathname == "/profile" ? "text-accent bg-primary rounded-lg " : "text-foreground hover:text-muted")
									}
									to="/profile"
								>
									<i className={"fa-solid text-base fa-circle-user   " + (location.pathname == "/profile" ? "" : "text-accent")}></i> Profile
								</Link>
							</li>

							<li className="items-center">
								<Link
									className={
										" capitalize  font-medium  transition-all ease-in-out duration-300 p-3 flex items-center gap-3 text-sm " +
										(location.pathname == "/settings" ? "text-accent bg-primary rounded-lg " : "text-foreground hover:text-muted")
									}
									to="/settings"
								>
									<i className={"fa-solid text-base fa-gear   " + (location.pathname == "/settings" ? "" : "text-accent")}></i> settings
								</Link>
							</li>
							{permissions?.includes("news") && (
								<li className="items-center">
									<Link
										className={
											" capitalize  font-medium  transition-all ease-in-out duration-300 p-3 flex items-center gap-3 text-sm " +
											(location.pathname == "/news" ? "text-accent bg-primary rounded-lg " : "text-foreground hover:text-muted")
										}
										to="/news"
									>
										<i className={"fa-solid text-base fa-newspaper   " + (location.pathname == "/news" ? "" : "text-accent")}></i> News
									</Link>
								</li>
							)}
						</ul>
					) : (
						""
					)}

					{permissions?.includes("user-management") && (
						<>
							{" "}
							<hr className="  w-full" />
							<p
								className={
									isExpanded[1]
										? "w-full rounded-lg font-bold capitalize bg-secondary-hover text-foreground p-3 cursor-pointer no-underline text-sm"
										: "w-full font-bold text-foreground  capitalize cursor-pointer no-underline text-sm"
								}
								onClick={() =>
									setISExpanded((prev) => {
										return prev.map((item, index) => (index === 1 ? !item : item));
									})
								}
							>
								<i className="fa-solid fa-user-gear mr-4"></i>
								User Management
							</p>
							{/* Navigation */}
							{isExpanded[1] ? (
								<ul data-aos="fade-up" className="pl-4 transition-all duration-300 md:flex-col w-full flex flex-col list-none">
									{permissions?.includes("users") && (
										<li className="items-center">
											<Link
												className={
													" capitalize  font-medium  transition-all ease-in-out duration-300 p-3 flex items-center gap-3 text-sm " +
													(location.pathname == "/users" ? "text-accent bg-primary rounded-lg " : "text-foreground hover:text-muted")
												}
												to="/users"
											>
												<i className={"fa-solid text-base fa-users-gear   " + (location.pathname == "/users" ? "" : "text-accent")}></i> Users
											</Link>
										</li>
									)}
									{permissions?.includes("teachers") && (
										<li className="items-center">
											<Link
												className={
													" capitalize  font-medium  transition-all ease-in-out duration-300 p-3 flex items-center gap-3 text-sm " +
													(location.pathname == "/teachers" ? "text-accent bg-primary rounded-lg " : "text-foreground hover:text-muted")
												}
												to="/teachers"
											>
												<i className={"fa-solid text-base fa-chalkboard-user   " + (location.pathname == "/teachers" ? "" : "text-accent")}></i> Teachers
											</Link>
										</li>
									)}
									{permissions?.includes("students") && (
										<li className="items-center">
											<Link
												className={
													" capitalize  font-medium  transition-all ease-in-out duration-300 p-3 flex items-center gap-3 text-sm " +
													(location.pathname == "/students" ? "text-accent bg-primary rounded-lg " : "text-foreground hover:text-muted")
												}
												to="/students"
											>
												<i className={"fa-solid text-base fa-users   " + (location.pathname == "/students" ? "" : "text-accent")}></i> Students
											</Link>
										</li>
									)}
									{permissions?.includes("parents") && (
										<li className="items-center">
											<Link
												className={
													" capitalize  font-medium  transition-all ease-in-out duration-300 p-3 flex items-center gap-3 text-sm " +
													(location.pathname == "/parents" ? "text-accent bg-primary rounded-lg " : "text-foreground hover:text-muted")
												}
												to="/parents"
											>
												<i className={"fa-solid text-base fa-person   " + (location.pathname == "/parents" ? "" : "text-accent")}></i> Parents
											</Link>
										</li>
									)}
								</ul>
							) : (
								""
							)}
						</>
					)}

					{/* Divider */}
					{permissions?.includes("department-management") && (
						<>
							{" "}
							<hr className="  w-full" />
							<p
								className={
									isExpanded[2]
										? "w-full font-bold rounded-lg capitalize bg-secondary-hover text-foreground p-3 cursor-pointer no-underline text-sm"
										: "w-full font-bold text-foreground  capitalize cursor-pointer no-underline text-sm"
								}
								onClick={() =>
									setISExpanded((prev) => {
										return prev.map((item, index) => (index === 2 ? !item : item));
									})
								}
							>
								<i className="fa-solid fa-folder-tree mr-4"></i>
								Department Management
							</p>
							{/* Navigation */}
							{isExpanded[2] ? (
								<ul data-aos="fade-up" className="pl-4 transition-all duration-300 md:flex-col w-full flex flex-col list-none">
									{permissions?.includes("groups") && (
										<li className="items-center">
											<Link
												className={
													" capitalize  font-medium  transition-all ease-in-out duration-300 p-3 flex items-center gap-3 text-sm " +
													(location.pathname == "/groups" ? "text-accent bg-primary rounded-lg " : "text-foreground hover:text-muted")
												}
												to="/groups"
											>
												<i className={"fa-solid text-base fa-users-rectangle " + (location.pathname == "/groups" ? "" : "text-accent")}></i> Groups
											</Link>
										</li>
									)}
									{permissions?.includes("levels") && (
										<li className="items-center">
											<Link
												className={
													" capitalize  font-medium  transition-all ease-in-out duration-300 p-3 flex items-center gap-3 text-sm " +
													(location.pathname == "/levels" ? "text-accent bg-primary rounded-lg " : "text-foreground hover:text-muted")
												}
												to="/levels"
											>
												<i className={"fa-solid text-base fa-layer-group   " + (location.pathname == "/levels" ? "" : "text-accent")}></i> Levels
											</Link>
										</li>
									)}

									{permissions?.includes("sessions") && (
										<li className="items-center">
											<Link
												className={
													" capitalize  font-medium  transition-all ease-in-out duration-300 p-3 flex items-center gap-3 text-sm " +
													(location.pathname == "/sessions" ? "text-accent bg-primary rounded-lg " : "text-foreground hover:text-muted")
												}
												to="/sessions"
											>
												<i className={"fa-solid text-base fa-calendar-days   " + (location.pathname == "/sessions" ? "" : "text-accent")}></i> Sessions
											</Link>
										</li>
									)}
									{permissions?.includes("attendance") && (
										<li className="items-center">
											<Link
												className={
													" capitalize  font-medium  transition-all ease-in-out duration-300 p-3 flex items-center gap-3 text-sm " +
													(location.pathname == "/attendance" ? "text-accent bg-primary rounded-lg " : "text-foreground hover:text-muted")
												}
												to="/attendance"
											>
												<i className={"fa-solid text-base fa-calendar   " + (location.pathname == "/attendance" ? "" : "text-accent")}></i> Attendance
											</Link>
										</li>
									)}
									{permissions?.includes("exams") && (
										<li className="items-center">
											<Link
												className={
													" capitalize  font-medium  transition-all ease-in-out duration-300 p-3 flex items-center gap-3 text-sm " +
													(location.pathname == "/exams" ? "text-accent bg-primary rounded-lg " : "text-foreground hover:text-muted")
												}
												to="/exams"
											>
												<i className={"fa-solid text-base fa-file-pen   " + (location.pathname == "/exams" ? "" : "text-accent")}></i> Exams
											</Link>
										</li>
									)}
								</ul>
							) : (
								""
							)}
						</>
					)}

					{/* Divider */}
					{permissions?.includes("library-management") && (
						<>
							{" "}
							<hr className="  w-full" />
							<p
								className={
									isExpanded[3]
										? "w-full font-bold rounded-lg capitalize bg-secondary-hover text-foreground p-3 cursor-pointer no-underline text-sm"
										: "w-full font-bold text-foreground  capitalize cursor-pointer no-underline text-sm"
								}
								onClick={() =>
									setISExpanded((prev) => {
										return prev.map((item, index) => (index === 3 ? !item : item));
									})
								}
							>
								<i className="fa-solid fa-book mr-4"></i>
								Library Management
							</p>
							{/* Navigation */}
							{isExpanded[3] ? (
								<ul data-aos="fade-up" className="pl-4 transition-all duration-300 md:flex-col w-full flex flex-col list-none">
									{permissions?.includes("library") && (
										<li className="items-center">
											<Link
												className={
													" capitalize  font-medium  transition-all ease-in-out duration-300 p-3 flex items-center gap-3 text-sm " +
													(location.pathname == "/library/dashboard" ? "text-accent bg-primary rounded-lg " : "text-foreground hover:text-muted")
												}
												to="/library/dashboard"
											>
												<i className={"fa-solid text-base fa-book-open   " + (location.pathname == "/library/dashboard" ? "" : "text-accent")}></i> Library
											</Link>
										</li>
									)}
									{permissions?.includes("clients") && (
										<li className="items-center">
											<Link
												className={
													" capitalize  font-medium  transition-all ease-in-out duration-300 p-3 flex items-center gap-3 text-sm " +
													(location.pathname == "/library/clients" ? "text-accent bg-primary rounded-lg " : "text-foreground hover:text-muted")
												}
												to="/library/clients"
											>
												<i className={"fa-solid text-base fa-users   " + (location.pathname == "/library/clients" ? "" : "text-accent")}></i> Clients
											</Link>
										</li>
									)}
									{permissions?.includes("orders") && (
										<li className="items-center">
											<Link
												className={
													" capitalize  font-medium  transition-all ease-in-out duration-300 p-3 flex items-center gap-3 text-sm " +
													(location.pathname == "/library/orders" ? "text-accent bg-primary rounded-lg " : "text-foreground hover:text-muted")
												}
												to="/library/orders"
											>
												<i className={"fa-solid text-base fa-file-lines   " + (location.pathname == "/library/orders" ? "" : "text-accent")}></i> Orders
											</Link>
										</li>
									)}
									{permissions?.includes("products") && (
										<li className="items-center">
											<Link
												className={
													" capitalize  font-medium  transition-all ease-in-out duration-300 p-3 flex items-center gap-3 text-sm " +
													(location.pathname == "/library/products" ? "text-accent bg-primary rounded-lg " : "text-foreground hover:text-muted")
												}
												to="/library/products"
											>
												<i className={"fa-solid text-base fa-book   " + (location.pathname == "/library/products" ? "" : "text-accent")}></i> Products
											</Link>
										</li>
									)}
								</ul>
							) : (
								""
							)}
						</>
					)}

					{/* Divider */}
					{permissions?.includes("dawarat-management") && (
						<>
							<hr className="  w-full" />

							<p
								className={
									isExpanded[4]
										? "w-full rounded-lg font-bold capitalize bg-secondary-hover text-foreground p-3 cursor-pointer no-underline text-sm"
										: "w-full font-bold text-foreground  capitalize cursor-pointer no-underline text-sm"
								}
								onClick={() =>
									setISExpanded((prev) => {
										return prev.map((item, index) => (index === 4 ? !item : item));
									})
								}
							>
								<i className="fa-solid fa-building-columns mr-4"></i>
								Dawarat Management
							</p>
							{/* Navigation */}
							{isExpanded[4] ? (
								<ul data-aos="fade-up" className="pl-4 transition-all duration-300 md:flex-col w-full flex flex-col list-none">
									{permissions?.includes("dawarat") && (
										<li className="items-center">
											<Link
												className={
													" capitalize  font-medium  transition-all ease-in-out duration-300 p-3 flex items-center gap-3 text-sm " +
													(location.pathname == "/dawarat/dashboard" ? "text-accent bg-primary rounded-lg " : "text-foreground hover:text-muted")
												}
												to="/dawarat/dashboard"
											>
												<i className={"fa-solid text-base fa-building-columns  " + (location.pathname == "/dawarat/dashboard" ? "" : "text-accent")}></i> Dawarat
											</Link>
										</li>
									)}

									{permissions?.includes("amphis") && (
										<li className="items-center">
											<Link
												className={
													" capitalize  font-medium  transition-all ease-in-out duration-300 p-3 flex items-center gap-3 text-sm " +
													(location.pathname == "/dawarat/amphitheaters" ? "text-accent bg-primary rounded-lg " : "text-foreground hover:text-muted")
												}
												to="/dawarat/amphitheaters"
											>
												<i className={"fa-solid text-base fa-people-roof   " + (location.pathname == "/dawarat/amphitheaters" ? "" : "text-accent")}></i> Amphitheatre
											</Link>
										</li>
									)}
									{permissions?.includes("students") && (
										<li className="items-center">
											<Link
												className={
													" capitalize  font-medium  transition-all ease-in-out duration-300 p-3 flex items-center gap-3 text-sm " +
													(location.pathname == "/dawarat/students" ? "text-accent bg-primary rounded-lg " : "text-foreground hover:text-muted")
												}
												to="/dawarat/students"
											>
												<i className={"fa-solid text-base fa-users   " + (location.pathname == "/dawarat/students" ? "" : "text-accent")}></i> Students
											</Link>
										</li>
									)}
									{permissions?.includes("teachers") && (
										<li className="items-center">
											<Link
												className={
													" capitalize  font-medium  transition-all ease-in-out duration-300 p-3 flex items-center gap-3 text-sm " +
													(location.pathname == "/dawarat/teachers" ? "text-accent bg-primary rounded-lg " : "text-foreground hover:text-muted")
												}
												to="/dawarat/teachers"
											>
												<i className={"fa-solid text-base fa-chalkboard-user   " + (location.pathname == "/dawarat/teachers" ? "" : "text-accent")}></i> Teachers
											</Link>
										</li>
									)}
									{permissions?.includes("groups") && (
										<li className="items-center">
											<Link
												className={
													" capitalize  font-medium  transition-all ease-in-out duration-300 p-3 flex items-center gap-3 text-sm " +
													(location.pathname == "/dawarat/groups" ? "text-accent bg-primary rounded-lg " : "text-foreground hover:text-muted")
												}
												to="/dawarat/groups"
											>
												<i className={"fa-solid text-base fa-users-rectangle  " + (location.pathname == "/dawarat/groups" ? "" : "text-accent")}></i> Dawarat Groups
											</Link>
										</li>
									)}
									{permissions?.includes("dawarat-sessions") && (
										<li className="items-center">
											<Link
												className={
													" capitalize  font-medium  transition-all ease-in-out duration-300 p-3 flex items-center gap-3 text-sm " +
													(location.pathname == "/dawarat/sessions" ? "text-accent bg-primary rounded-lg " : "text-foreground hover:text-muted")
												}
												to="/dawarat/sessions"
											>
												<i className={"fa-solid text-base fa-calendar " + (location.pathname == "/dawarat/sessions" ? "" : "text-accent")}></i> Sessions
											</Link>
										</li>
									)}
									{permissions?.includes("tickets") && (
										<li className="items-center">
											<Link
												className={
													" capitalize  font-medium  transition-all ease-in-out duration-300 p-3 flex items-center gap-3 text-sm " +
													(location.pathname == "/dawarat/tickets" ? "text-accent bg-primary rounded-lg " : "text-foreground hover:text-muted")
												}
												to="/dawarat/tickets"
											>
												<i className={"fa-solid text-base fa-ticket   " + (location.pathname == "/dawarat/tickets" ? "" : "text-accent")}></i> Tickets
											</Link>
										</li>
									)}
									{permissions?.includes("dawarat-attendance") && (
										<li className="items-center">
											<Link
												className={
													" capitalize  font-medium  transition-all ease-in-out duration-300 p-3 flex items-center gap-3 text-sm " +
													(location.pathname == "/dawarat/presences" ? "text-accent bg-primary rounded-lg " : "text-foreground hover:text-muted")
												}
												to="/dawarat/presences"
											>
												<i className={"fa-solid text-base fa-calendar-check   " + (location.pathname == "/dawarat/presences" ? "" : "text-accent")}></i> Presence
											</Link>
										</li>
									)}

									{permissions?.includes("waiting-list") && (
										<li className="items-center">
											<Link
												className={
													" capitalize  font-medium  transition-all ease-in-out duration-300 p-3 flex items-center gap-3 text-sm " +
													(location.pathname == "/dawarat/waiting-list" ? "text-accent bg-primary rounded-lg " : "text-foreground hover:text-muted")
												}
												to="/dawarat/waiting-list"
											>
												<i className={"fa-solid text-base fa-clipboard-list   " + (location.pathname == "/dawarat/waiting-list" ? "" : "text-accent")}></i> Waiting List
											</Link>
										</li>
									)}
								</ul>
							) : (
								""
							)}
						</>
					)}

					<hr className="  w-full" />

					<br />
					<br />
					<br />
				</div>
			</nav>
		</>
	);
}
