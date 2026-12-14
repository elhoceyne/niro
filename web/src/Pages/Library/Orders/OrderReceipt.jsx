import { NiroReceiptShell } from "@/Components/Receipts/NiroReceiptShell";
import { notifySuccess } from "@/utils/feedback.js";

export function OrderReceipt({ receipt, order, hide }) {
	const rawTotal = receipt?.total ?? order?.total;
	const totalAmount = Number(rawTotal);
	const items = Array.isArray(order?.products) ? order.products : [];

	return (
		<div className="w-full">
			<NiroReceiptShell
				title="Order Receipt"
				reference={receipt?.id}
				metadata={[
					{ label: "Client", value: order?.client?.user?.firstname || order?.client?.name || "—" },
				]}
				total={Number.isFinite(totalAmount) ? totalAmount : `${rawTotal ?? 0}.00 DA`}
				barcodeValue={receipt?.id}
				barcodeDisplayValue={false}
				showPrintButton
				printLabel="Print"
				onAfterPrint={() => {
					hide?.();
					notifySuccess("Order Receipt Printed");
				}}
			>
				<div className="grid grid-cols-12 gap-2 border-b border-slate-200 pb-1.5 text-xs font-semibold text-slate-600">
					<span className="col-span-6">Item</span>
					<span className="col-span-3 text-center">Qty</span>
					<span className="col-span-3 text-end">Price</span>
				</div>
				<div className="divide-y divide-slate-100">
					{items.length === 0 ? (
						<p className="py-3 text-center text-xs text-slate-500">No items listed.</p>
					) : (
						items.map((product, index) => {
							const priceValue = Number(product?.price);
							return (
								<div
									key={product?.id ?? index}
									className="grid grid-cols-12 items-center gap-2 py-1.5 text-sm font-medium text-slate-800"
								>
									<span className="col-span-6 truncate">
										{product?.name || product?.product?.name || product?.title || "Product"}
									</span>
									<span className="font-mono-num col-span-3 text-center">
										{product?.qte ?? product?.pivot?.qte ?? 1}
									</span>
									<span className="font-mono-num col-span-3 text-end font-semibold">
										{Number.isFinite(priceValue)
											? `${priceValue.toFixed(2)} DA`
											: `${product?.price ?? 0}.00 DA`}
									</span>
								</div>
							);
						})
					)}
				</div>
			</NiroReceiptShell>
		</div>
	);
}
