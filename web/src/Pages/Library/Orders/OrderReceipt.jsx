import { NiroReceiptShell } from "@/Components/Receipts/NiroReceiptShell";
import { notifySuccess } from "@/utils/feedback.js";

export function OrderReceipt({ receipt, order, hide }) {
	const totalAmount = Number(receipt?.total);

	return (
		<div className="p-4">
			<NiroReceiptShell
				title="Order Receipt"
				reference={receipt?.id}
				metadata={[
					{ label: "Client", value: order?.client?.user?.firstname || order?.client?.name || "—" },
				]}
				total={Number.isFinite(totalAmount) ? totalAmount : `${receipt?.total ?? 0}.00 DA`}
				barcodeValue={receipt?.id}
				barcodeDisplayValue={false}
				showPrintButton
				printLabel="Print"
				onAfterPrint={() => {
					hide?.();
					notifySuccess("Order Receipt Printed");
				}}
			>
				<div className="grid grid-cols-12 gap-2 border-b border-slate-200 pb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
					<span className="col-span-6">Label</span>
					<span className="col-span-3 text-center">Quantity</span>
					<span className="col-span-3 text-right">Price</span>
				</div>
				<div className="divide-y divide-slate-100">
					{order?.products?.map((product, index) => (
						<div
							key={product?.id ?? index}
							className="grid grid-cols-12 items-center gap-2 py-1.5 text-sm font-medium text-slate-800"
						>
							<span className="col-span-6 truncate">
								{product?.name || product?.product?.name || product?.title || "Product"}
							</span>
							<span className="col-span-3 text-center">{product?.qte ?? product?.pivot?.qte ?? 1}</span>
							<span className="col-span-3 text-right font-semibold">{product?.price ?? 0}.00 DA</span>
						</div>
					))}
				</div>
			</NiroReceiptShell>
		</div>
	);
}
