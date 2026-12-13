import { Link } from "react-router-dom";
import {
	ActionButton,
	FormErrorBanner,
	SafeBoundary,
	TableSkeleton,
} from "@/Components/Resilience";
import { useNotifications } from "@/hooks/useProfile.js";

export function Inbox() {
	const {
		notifications,
		isLoading,
		error,
		isPending,
		deletingId,
		markAllSeen,
		clearAll,
		markSeen,
		deleteNotification,
	} = useNotifications();

	const busy = isPending || deletingId !== null;

	return (
		<SafeBoundary>
			<div className="flex flex-col gap-4">
				<div className="flex flex-wrap items-center justify-between gap-3">
					<h4 className="font-bold text-foreground">Notifications</h4>
					<div className="flex w-fit gap-3">
						<ActionButton
							type="button"
							variant="secondary"
							loading={isPending}
							disabled={busy || notifications.length === 0}
							onClick={markAllSeen}
						>
							Mark all seen
						</ActionButton>
						<ActionButton
							type="button"
							variant="danger"
							loading={isPending}
							disabled={busy || notifications.length === 0}
							onClick={clearAll}
						>
							Clear all
						</ActionButton>
					</div>
				</div>

				<FormErrorBanner message={error} />

				{isLoading ? (
					<TableSkeleton rows={4} columns={2} />
				) : notifications.length === 0 ? (
					<p className="rounded-xl border border-dashed border-border bg-surface p-6 text-center text-sm text-muted">
						No notifications.
					</p>
				) : (
					<div className="flex w-full flex-col gap-3">
						{notifications.map((notification, idx) => {
							const bgClass =
								notification.type === "warning" || notification.type === "danger"
									? "bg-surface-elevated"
									: "bg-surface";
							const iconClass =
								notification.type === "warning"
									? "fa-solid fa-exclamation text-warning"
									: notification.type === "success"
										? "fa-solid fa-check text-success"
										: notification.type === "danger"
											? "fa-solid fa-xmark text-danger"
											: "fa-solid fa-info text-info";

							return (
								<div
									key={notification.id ?? idx}
									className={`flex w-full flex-row items-center justify-between gap-4 rounded-xl border border-border p-4 shadow-sm ${bgClass}`}
								>
									<Link
										to={notification.url || "#"}
										className="flex flex-1 flex-col bg-transparent text-foreground"
									>
										<h6 className="flex items-center gap-2 font-medium text-foreground">
											<span>{notification.title}</span>
											<i className={iconClass} />
										</h6>
										<p className="text-sm text-muted">{notification.content}</p>
									</Link>
									<div className="flex shrink-0 items-center gap-2">
										{!notification.displayed ? (
											<ActionButton
												type="button"
												variant="secondary"
												disabled={busy}
												onClick={() => markSeen(notification.id)}
											>
												Mark as seen
											</ActionButton>
										) : null}
										<ActionButton
											type="button"
											variant="ghost"
											loading={deletingId === notification.id}
											disabled={busy}
											aria-label="Delete notification"
											onClick={() => deleteNotification(notification.id)}
											className="text-danger hover:bg-danger/10"
										>
											<i className="fa-solid fa-trash" />
										</ActionButton>
									</div>
								</div>
							);
						})}
					</div>
				)}
			</div>
		</SafeBoundary>
	);
}
