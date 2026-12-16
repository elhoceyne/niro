import { useTranslation } from "react-i18next";
import { NiroReceiptShell } from "@/Components/Receipts/NiroReceiptShell";
import { notifySuccess } from "@/utils/feedback.js";
import { formatCurrency } from "@/utils/i18nDynamic.js";

export function OrderReceipt({ receipt, order, hide }) {
	const { t, i18n } = useTranslation();
	const dateLocale =
		i18n.language === "ar" ? "ar-DZ" : i18n.language === "fr" ? "fr-FR" : "en-US";
	const rawTotal = receipt?.total ?? order?.total;
	const totalAmount = Number(rawTotal);
	const items = Array.isArray(order?.products) ? order.products : [];
	const timestamp = new Date().toLocaleString(dateLocale, {
		dateStyle: "medium",
		timeStyle: "short",
	});

	return (
		<div className="w-full">
			<NiroReceiptShell
				title={t("orderReceiptTitle")}
				timestamp={timestamp}
				reference={receipt?.id}
				metadata={[
					{
						label: t("client"),
						value:
							[order?.client?.user?.firstname, order?.client?.user?.lastname]
								.filter(Boolean)
								.join(" ") ||
							order?.client?.name ||
							"—",
					},
				]}
				total={
					Number.isFinite(totalAmount)
						? formatCurrency(totalAmount, "DZD")
						: formatCurrency(rawTotal ?? 0, "DZD")
				}
				totalLabel={t("total")}
				barcodeValue={receipt?.id}
				barcodeDisplayValue={false}
				showPrintButton
				printLabel={t("print")}
				onAfterPrint={() => {
					hide?.();
					notifySuccess(t("orderReceiptPrinted"));
				}}
			>
				<div className="grid grid-cols-12 gap-2 border-b border-slate-200 pb-1.5 text-xs font-semibold text-slate-600">
					<span className="col-span-6">{t("item")}</span>
					<span className="col-span-3 text-center">{t("qtyShort")}</span>
					<span className="col-span-3 text-end">{t("price")}</span>
				</div>
				<div className="divide-y divide-slate-100">
					{items.length === 0 ? (
						<p className="py-3 text-center text-xs text-slate-500">{t("noItemsListed")}</p>
					) : (
						items.map((product, index) => {
							const rawUnitPrice = product?.pivot?.price ?? product?.price;
							const priceValue = Number(rawUnitPrice);
							return (
								<div
									key={product?.id ?? index}
									className="grid grid-cols-12 items-center gap-2 py-1.5 text-sm font-medium text-slate-800"
								>
									<span className="col-span-6 truncate">
										{product?.name || product?.product?.name || product?.title || t("product")}
									</span>
									<span className="font-mono-num col-span-3 text-center">
										{product?.qte ?? product?.pivot?.qte ?? 1}
									</span>
									<span className="font-mono-num col-span-3 text-end font-semibold">
										{rawUnitPrice !== null && rawUnitPrice !== undefined && rawUnitPrice !== "" && Number.isFinite(priceValue)
											? formatCurrency(priceValue, "DZD")
											: formatCurrency(rawUnitPrice ?? 0, "DZD")}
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
