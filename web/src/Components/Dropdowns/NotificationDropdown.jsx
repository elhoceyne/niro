import { useEffect, useLayoutEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { useState } from "react";
import notificationSound from "@/assets/audio/notification-1.wav";
import { toast } from "react-toastify";
import logo from "@/assets/img/Numidia Education Group Logo/png/primary.png";
import useEcho from "@/config/echo";
import AOS from "aos";
import { useNotifications } from "@/hooks/useNotifications.js";

const ICON = {
	warning: "fa-solid fa-exclamation text-lg text-warning",
	info: "fa-solid fa-info text-lg text-foreground",
	success: "fa-solid fa-check text-lg text-success",
	danger: "fa-solid fa-xmark text-lg text-danger",
};
const BG = {
	warning: "bg-surface",
	danger: "bg-surface",
};

const handleNewNotification = async () => {
	var audioContext = new (window.AudioContext || window.webkitAudioContext)();
	var audioElement = new Audio(notificationSound);
	audioElement.addEventListener("canplaythrough", () => {
		const audioSource = audioContext.createMediaElementSource(audioElement);
		audioSource.connect(audioContext.destination);
		audioElement.play().catch(() => {
			toast.error("Audio error, please click to grant audio permission", {
				position: "top-center",
				hideProgressBar: true,
				closeOnClick: true,
				pauseOnHover: true,
				draggable: true,
				progress: undefined,
				theme: "light",
				autoClose: false,
			});
		});
	});
	toast.info("You have new Notifications", {
		position: "top-right",
		hideProgressBar: true,
		closeOnClick: true,
		pauseOnHover: true,
		draggable: true,
		progress: undefined,
		theme: "light",
	});
	const permission = await Notification.requestPermission();
	if (permission === "granted") {
		new Notification("You Got New Notifications", { icon: logo });
	}
};

export function NotificationDropdown() {
	const echo = useEcho();
	const [dropDown, setDropdown] = useState(false);
	const dropdownRef = useRef(null);

	const { notifications, reload } = useNotifications({ onNotify: handleNewNotification });

	const handleClickOutside = (event) => {
		if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
			setDropdown(false);
		}
	};

	useEffect(() => {
		if (dropDown) {
			document.addEventListener("mousedown", handleClickOutside);
		} else {
			document.removeEventListener("mousedown", handleClickOutside);
		}
		return () => { document.removeEventListener("mousedown", handleClickOutside); };
	}, [dropDown]);

	useEffect(() => {
		const user_id = localStorage.getItem("user_id");
		if (user_id && echo) {
			const channel = echo.private(`notifications.${user_id}`).listen("NewNotifications", async () => {
				reload();
			});
			return () => {
				channel.stopListening("NewNotifications");
				echo.disconnect();
			};
		}
	}, [echo]);

	useLayoutEffect(() => {
		AOS.init();
	}, [dropDown]);

	return (
		<>
			<div className="dropdown relative">
				{dropDown && (
					<div ref={dropdownRef} data-aos="fade-up" className="bg-canvas  z-50 float-left list-none text-left rounded-lg shadow-lg dropdown-menu absolute top-full right-0 w-96 my-2 -mx-2">
						<div className=" font-bold w-full bg-canvas z-30 flex justify-between items-center p-4 rounded-t-lg">
							<label className="text-xl font-bold">Notifications</label>
							<Link to="/inbox" className={"  font-medium px-4 py-2  flex w-fit gap-2 items-center justify-center text-foreground bg-primary hover:bg-primary-hover  rounded-full "}>
								See All
								<i className="fa-solid fa-chevron-right font-base "></i>
							</Link>
						</div>
						<hr className=" w-full" />
						<div className="flex flex-col p-4 gap-2 max-h-80 overflow-auto relative w-full">
							{notifications.map((notification, id) => (
								<div key={id} className={`flex flex-row gap-2 items-center rounded-lg shadow-lg p-2 ${BG[notification.type] ?? "bg-canvas"}`}>
									<Link className={"   font-small w-full flex flex-1 flex-col  bg-transparent text-foreground"}>
										<p className=" font-medium flex gap-2 items-center">
											{ICON[notification.type] && <i className={ICON[notification.type]}></i>}
											{notification.title}
										</p>
										{notification.content}
									</Link>
									<hr />
								</div>
							))}
						</div>
					</div>
				)}
				<a className="text-foreground   cursor-pointer dropdown-toggle" onClick={() => setDropdown(!dropDown)}>
					<div className="items-center flex text-foreground text-3xl relative">
						<i className="fa-solid text-white fa-bell fa-xl"></i>
						{notifications.length > 0 ? <div className="rounded-full p-2 bg-danger  absolute top-0 right-0 z-20 -translate-y-1 translate-x-1/2"></div> : ""}
					</div>
				</a>
			</div>
		</>
	);
}
