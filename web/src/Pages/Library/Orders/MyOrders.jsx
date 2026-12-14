import { useMemo, useRef, useState } from "react";
import moment from "moment/moment";
import { Printer } from "lucide-react";
import { SafeBoundary } from "@/Components/Resilience";
import { DataTable } from "@/Components/UI/DataTable";
import { Dialog } from "@/Components/UI/Dialog";
import { IconButton, StatusBadge } from "@/Components/UI/Primitives";
import { extractApiErrors } from "@/config/axios.js";
import { useMyOrders } from "@/hooks/useOrders.js";
import { fetchOrderReceipt } from "@/services/orders.js";
import { notifyError } from "@/utils/feedback.js";
import { OrderReceipt } from "./OrderReceipt";

function getStatusTone(status) {
	if (status === "paid") return "success";
	if (status === "canceled") return "danger";
	if (status === "pending") return "warning";
	return "neutral";
}

export function MyOrders() {
	const { orders, isLoading, error, reload } = useMyOrders();
	const [search, setSearch] = useState("");
	const [receiptForm, setReceiptForm] = useState(false);
	const [order, setOrder] = useState({});
	const [receipt, setReceipt] = useState({});
	const [actioningId, setActioningId] = useState(null);
	const actioningRef = useRef(null);

	const handlePrint = async (o) => {
		if (!o?.id || actioningRef.current !== null) return;
		actioningRef.current = o.id;
		setActioningId(o.id);
		try {
			const res = await fetchOrderReceipt(o.id);
			setReceipt(res?.receipt ?? {});
			setOrder(res?.order ?? o);
			setReceiptForm(true);
		} catch (err) {
			notifyError(extractApiErrors(err).message);
		} finally {
			actioningRef.current = null;
			setActioningId(null);
		}
	};

	const filteredOrders = useMemo(() => {
		const term = search.trim().toLowerCase();
		if (!term) return orders;
		return orders.filter((o) => {
			const name = (o.client?.user?.firstname || o.client?.name || "").toLowerCase();
			const phone = String(o.client?.user?.phone_numbers ?? o.client?.user?.phone_num ?? "").toLowerCase();
			const status = (o.status ?? "").toLowerCase();
			const total = String(o.total ?? "").toLowerCase();
			return name.includes(term) || phone.includes(term) || status.includes(term) || total.includes(term);
		});
	}, [orders, search]);

	const columns = useMemo(
		() => [
			{
				key: "client",
				header: "Client name",
				cellClassName: "font-semibold",
				render: (o) => o.client?.user?.firstname || o.client?.name || "—",
			},
			{
				key: "phone",
				header: "Phone number",
				mono: true,
				cellClassName: "text-muted",
				render: (o) => o.client?.user?.phone_numbers ?? o.client?.user?.phone_num ?? "—",
			},
			{
				key: "total",
				header: "Total",
				mono: true,
				cellClassName: "font-semibold",
				render: (o) => o.total ?? "—",
			},
			{
				key: "status",
				header: "Status",
				render: (o) => (
					<StatusBadge tone={getStatusTone(o.status)} className="capitalize">
						{o.status}
					</StatusBadge>
				),
			},
			{
				key: "date",
				header: "Date",
				cellClassName: "text-muted",
				render: (o) => (o.created_at ? moment(o.created_at).format("MMMM Do YYYY, h:mm") : "—"),
			},
			{
				key: "actions",
				header: "Actions",
				type: "actions",
				skeletonActions: 1,
				render: (o) =>
					o.status === "paid" ? (
						<IconButton
							tone="primary"
							size="sm"
							loading={actioningId === o.id}
							disabled={actioningId === o.id}
							onClick={() => handlePrint(o)}
							aria-label="Print receipt"
							title="Print receipt"
						>
							<Printer className="h-3.5 w-3.5" aria-hidden="true" />
						</IconButton>
					) : null,
			},
		],
		[actioningId]
	);

	return (
		<>
			<Dialog
				open={receiptForm}
				onClose={() => setReceiptForm(false)}
				size="md"
				title="Order receipt"
			>
				<SafeBoundary title="Unable to render order receipt">
					<OrderReceipt receipt={receipt} order={order} hide={() => setReceiptForm(false)} />
				</SafeBoundary>
			</Dialog>
			<SafeBoundary title="Unable to display your orders" onReset={reload}>
				<DataTable
					title="My orders"
					search={search}
					onSearchChange={setSearch}
					searchPlaceholder="Search orders..."
					searchId="my-orders-search"
					columns={columns}
					data={filteredOrders}
					rowKey={(o, idx) => o.id ?? idx}
					loading={isLoading}
					skeletonRows={6}
					error={error}
					onRetry={reload}
					emptyMessage={search.trim() ? "No matching orders found." : "No orders found."}
				/>
			</SafeBoundary>
		</>
	);
}
