import { Link } from "react-router-dom";
import { useNotifications } from "@/hooks/useProfile.js";

export function Inbox() {
	const { notifications, markAllSeen, clearAll, markSeen } = useNotifications();

	return (
		<div className="flex flex-col">
			<div className="flex flex-row justify-between items-center">
				<h4 className="font-bold">Notifications</h4>
				<div className="flex gap-4 w-fit">
					<button onClick={markAllSeen} className="px-4 py-2 font-medium rounded-lg bg-canvas bg-surface  border-accent">
						Mark all seen
					</button>
					<button onClick={clearAll} className="px-4 py-2 font-medium rounded-lg bg-canvas bg-surface  border-accent">
						Clear all
					</button>
				</div>
			</div>
			<div className="w-full flex flex-col gap-4">
				{notifications.map((notification, id) => {
					const bgClass =
						notification.type === "warning" ? "bg-surface" :
							notification.type === "danger" ? "bg-surface" : "bg-canvas";
					const iconClass =
						notification.type === "warning" ? "fa-solid fa-exclamation text-warning" :
							notification.type === "success" ? "fa-solid fa-check text-success" :
								notification.type === "danger" ? "fa-solid fa-xmark text-danger" :
									"fa-solid fa-info text-foreground";

					return (
						<div key={id} className={`flex flex-row justify-between items-center rounded-lg shadow w-full p-4 ${bgClass}`}>
							<Link className={" font-small w-full flex flex-1 flex-col bg-transparent text-foreground"}>
								<h6 className=" font-medium flex gap-2 items-center">
									{notification.title}
									<i className={iconClass}></i>
								</h6>
								{notification.content}
							</Link>
							{!notification.displayed ? (
								<button
									className=" rounded-lg px-4 py-2 bg-canvas bg-surface  border-accent"
									onClick={(event) => {
										event.preventDefault();
										markSeen(notification.id);
									}}
								>
									mark as seen
								</button>
							) : (
								""
							)}
						</div>
					);
				})}
			</div>
		</div>
	);
}
