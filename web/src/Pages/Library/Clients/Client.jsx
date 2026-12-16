import { useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import QRCode from "react-qr-code";
import { ArrowLeft, Mail, MapPin, Pencil, Phone, Printer, ShoppingBag, User } from "lucide-react";
import { ReactToPrint } from "@/Components/ReactToPrint";
import {
	ActionButton,
	DetailSkeleton,
	FormErrorBanner,
	SafeBoundary,
} from "@/Components/Resilience";
import { Dialog } from "@/Components/UI/Dialog";
import { EmptyState, StatusBadge } from "@/Components/UI/Primitives";
import { UserPrint } from "@/Management/Users/Users/UserPrint";
import { useClient } from "@/hooks/useClients.js";
import { getFileUrl } from "@/services/files.js";
import { notifySuccess } from "@/utils/feedback.js";
import { formatCurrency, translateGender } from "@/utils/i18nDynamic.js";
import { Orders } from "../Orders/Orders";
import { ClientForm } from "./ClientForm";

function formatPhones(raw) {
	if (Array.isArray(raw)) {
		return raw
			.map((p) => (typeof p === "string" ? p : p?.value))
			.filter(Boolean)
			.join(", ");
	}
	return raw ? String(raw) : "";
}

export function Client() {
	const { t } = useTranslation();
	const { id } = useParams();
	const navigate = useNavigate();
	const { client, isLoading, error, reload } = useClient(id);
	const [editOpen, setEditOpen] = useState(false);
	const [failedAvatarUrl, setFailedAvatarUrl] = useState("");
	const ClientRef = useRef(null);

	const avatarUrl = client?.profile_picture?.url
		? getFileUrl(client.profile_picture.url)
		: "";
	const showAvatar = Boolean(avatarUrl) && failedAvatarUrl !== avatarUrl;
	const clientName =
		[client?.firstname, client?.lastname].filter(Boolean).join(" ") ||
		client?.name ||
		t("unnamedClient");
	const phoneDisplay = formatPhones(client?.phone_numbers);
	const addressDisplay =
		typeof client?.address === "string"
			? client.address
			: [client?.address?.city, client?.address?.wilaya].filter(Boolean).join(", ");
	const rawOrders = Array.isArray(client?.client?.orders)
		? client.client.orders
		: Array.isArray(client?.orders)
			? client.orders
			: [];
	const orders = rawOrders.map((o) =>
		o?.client ? o : { ...o, client: { ...(client?.client || {}), user: client } }
	);
	const paidTotal = orders.reduce(
		(sum, o) => (o?.status === "paid" ? sum + (Number(o.total) || 0) : sum),
		0
	);

	return (
		<SafeBoundary title={t("unableToDisplayClientDetails")} onReset={reload}>
			<div className="flex w-full flex-col gap-6">
				<div className="flex flex-wrap items-center justify-between gap-3">
					<ActionButton
						type="button"
						dataLabel="client-back-btn"
						variant="outline"
						size="sm"
						onClick={() => navigate("/library/clients")}
					>
						<ArrowLeft className="h-3.5 w-3.5 shrink-0 rtl:rotate-180" aria-hidden="true" />
						<span>{t("backToClients")}</span>
					</ActionButton>

					{!isLoading && !error && client?.id ? (
						<div className="flex flex-wrap items-center gap-2">
							<ActionButton
								type="button"
								dataLabel="client-edit-btn"
								variant="secondary"
								size="sm"
								onClick={() => setEditOpen(true)}
							>
								<Pencil className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
								<span>{t("editClient")}</span>
							</ActionButton>
							<ReactToPrint
								trigger={() => (
									<ActionButton
										type="button"
										dataLabel="client-print-badge-btn"
										variant="outline"
										size="sm"
										aria-label={t("printClientBadge")}
										title={t("printClientBadge")}
									>
										<Printer className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
										<span>{t("printBadge")}</span>
									</ActionButton>
								)}
								onAfterPrint={() => notifySuccess(t("printingCompleted"))}
								content={() => ClientRef}
							/>
						</div>
					) : null}
				</div>

				{isLoading ? (
					<DetailSkeleton />
				) : error ? (
					<div className="flex flex-col gap-3 rounded-[24px] border border-danger/30 bg-danger/5 p-5 sm:flex-row sm:items-center sm:justify-between">
						<FormErrorBanner message={error} className="flex-1 border-0 bg-transparent p-0" />
						<ActionButton
							type="button"
							variant="secondary"
							size="sm"
							onClick={reload}
							className="shrink-0"
						>
							{t("commonRetry")}
						</ActionButton>
					</div>
				) : !client?.id ? (
					<EmptyState
						title={t("clientNotFound")}
						description={t("clientNotFoundSub")}
						actionLabel={t("backToClients")}
						onAction={() => navigate("/library/clients")}
					/>
				) : (
					<>
						<Dialog
							open={editOpen}
							onClose={() => setEditOpen(false)}
							size="md"
							dataLabel="client-edit-dialog"
							title={t("editClient")}
							closeLabel={t("close")}
						>
							<ClientForm
								action="edit"
								data={client}
								hide={() => {
									setEditOpen(false);
									reload();
								}}
							/>
						</Dialog>

						<div className="hidden">
							<div className="flex w-full flex-col gap-4" ref={ClientRef}>
								<UserPrint user={client} />
							</div>
						</div>

						<div className="flex w-full flex-col justify-between gap-5 rounded-[24px] border border-md-outline-variant bg-md-surface-lowest p-5 sm:p-6 md:flex-row md:items-start">
							<div className="flex min-w-0 flex-1 flex-col gap-4 sm:flex-row sm:items-start">
								<div className="relative aspect-square w-24 shrink-0 overflow-hidden rounded-[20px] border border-md-outline-variant bg-md-surface-container sm:w-28">
									{showAvatar ? (
										<img
											className="h-full w-full object-cover"
											src={avatarUrl}
											alt={clientName}
											onError={() => setFailedAvatarUrl(avatarUrl)}
										/>
									) : (
										<div className="flex h-full w-full items-center justify-center text-muted">
											<User className="h-8 w-8" aria-hidden="true" />
										</div>
									)}
								</div>

								<div className="flex min-w-0 flex-1 flex-col gap-3">
									<div className="flex flex-wrap items-center gap-2">
										<h1 className="font-display text-xl font-semibold capitalize tracking-tight text-foreground">
											{clientName}
										</h1>
										<StatusBadge tone="primary">{t("client")}</StatusBadge>
										{client.gender ? (
											<StatusBadge tone="neutral" className="capitalize">
												{translateGender(client.gender)}
											</StatusBadge>
										) : null}
									</div>

									<div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-muted">
										{client.email ? (
											<span className="inline-flex min-w-0 items-center gap-1.5">
												<Mail className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
												<span className="break-all text-foreground">{client.email}</span>
											</span>
										) : null}
										{phoneDisplay ? (
											<span className="inline-flex items-center gap-1.5">
												<Phone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
												<span dir="ltr" className="font-mono-num text-foreground">{phoneDisplay}</span>
											</span>
										) : null}
										{addressDisplay ? (
											<span className="inline-flex items-center gap-1.5">
												<MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
												<span className="text-foreground">{addressDisplay}</span>
											</span>
										) : null}
									</div>

									<div className="flex flex-wrap items-center gap-4 border-t border-md-outline-variant pt-3 text-xs text-muted">
										<span className="inline-flex items-center gap-1.5">
											<ShoppingBag className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
											<span>
												{t("ordersCountLabel")}{" "}
												<strong className="font-mono-num font-semibold text-foreground">
													{orders.length}
												</strong>
											</span>
										</span>
										{orders.length > 0 ? (
											<span>
												{t("paidTotalLabel")}{" "}
												<strong className="font-mono-num font-semibold text-foreground">
													{formatCurrency(paidTotal, "DZD")}
												</strong>
											</span>
										) : null}
									</div>
								</div>
							</div>

							<div className="flex shrink-0 flex-col items-center gap-1.5 self-start">
								<div className="h-24 w-24 rounded-[20px] border border-md-outline-variant bg-white p-2 sm:h-28 sm:w-28">
									<SafeBoundary variant="inline" fallback={null}>
										<QRCode value={String(client.id)} style={{ height: "100%", width: "100%" }} />
									</SafeBoundary>
								</div>
								<span className="font-mono-num text-xs font-medium text-muted">
									{t("idBadge", { id: client.id })}
								</span>
							</div>
						</div>

						<SafeBoundary title={t("unableToDisplayClientOrders")} onReset={reload}>
							<Orders data={orders} onReload={reload} />
						</SafeBoundary>
					</>
				)}
			</div>
		</SafeBoundary>
	);
}
