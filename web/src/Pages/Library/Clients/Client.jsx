import { useRef } from "react";
import { useParams } from "react-router-dom";
import QRCode from "react-qr-code";
import { ReactToPrint } from "@/Components/ReactToPrint";
import { DetailSkeleton, SafeBoundary } from "@/Components/Resilience";
import { UserPrint } from "@/Management/Users/Users/UserPrint";
import { useClient } from "@/hooks/useClients.js";
import { getFileUrl } from "@/services/files.js";
import { notifySuccess } from "@/utils/feedback.js";
import { Orders } from "../Orders/Orders";

export function Client() {
	const { id } = useParams();
	const { client, isLoading, reload } = useClient(id);
	const ClientRef = useRef();

	const avatarUrl = client?.profile_picture?.url
		? getFileUrl(client.profile_picture.url)
		: "";

	return (
		<SafeBoundary title="Unable to display client details" onReset={reload}>
			{isLoading ? (
				<DetailSkeleton />
			) : (
				<>
					<div className="hidden">
						<div className="flex flex-col w-full gap-4" ref={ClientRef}>
							<UserPrint user={client} />
						</div>
					</div>
					<div className="flex md:flex-row flex-col-reverse p-4 bg-canvas shadow-lg rounded-lg bg-surface justify-between gap-4 w-full">
						<div className="flex flex-row gap-4">
							<div className="relative w-32 aspect-square">
								{avatarUrl ? (
									<img
										className="w-full aspect-square rounded-lg shadow object-cover cursor-pointer"
										src={avatarUrl}
										alt={client?.name || "Client profile"}
									/>
								) : (
									<div className="flex h-full w-full items-center justify-center rounded-lg border border-border bg-surface-elevated text-2xl text-muted">
										<i className="fa-solid fa-user" />
									</div>
								)}
							</div>
							<div className="flex flex-col font-light text-foreground">
								<h6 className="text-foreground font-medium font-mono capitalize">
									{client.name}
									<ReactToPrint
										trigger={() => (
											<button
												type="button"
												className="ml-4 px-2 placeholder-accent text-foreground bg-canvas rounded-lg shadow bg-surface w-fit ease-linear transition-all duration-150"
											>
												<i className="fa-solid fa-print" />
											</button>
										)}
										onAfterPrint={() => notifySuccess("Printing completed successfully")}
										content={() => ClientRef}
									/>
								</h6>
								<p>
									{client.email} / {client.phone_numbers}
								</p>
								<p className="capitalize">Client</p>
							</div>
						</div>
						<div className="md:w-32 aspect-square w-full">
							{client.id ? (
								<SafeBoundary variant="inline" fallback={null}>
									<QRCode value={String(client.id)} style={{ height: "100%", width: "100%" }} />
								</SafeBoundary>
							) : null}
						</div>
					</div>
					{client?.client?.orders && (
						<SafeBoundary title="Unable to display client orders" onReset={reload}>
							<Orders data={client.client.orders} onReload={reload} />
						</SafeBoundary>
					)}
				</>
			)}
		</SafeBoundary>
	);
}
