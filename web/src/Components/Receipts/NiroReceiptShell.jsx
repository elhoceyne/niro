import { useRef } from "react";
import Barcode from "react-barcode";
import QRCode from "react-qr-code";
import moment from "moment";
import { useReactToPrint } from "react-to-print";
import { NiroLogo } from "@/Components/Brand/NiroLogo";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";

function formatTotal(value) {
	if (typeof value === "number") {
		return Number.isFinite(value) ? `${value.toFixed(2)} DA` : "0.00 DA";
	}
	return value;
}

export function NiroReceiptShell({
	title,
	subtitle,
	subBrand = "",
	timestamp,
	reference,
	metadata = [],
	children,
	total,
	totalLabel = "Total",
	barcodeValue,
	barcodeText,
	barcodeDisplayValue = true,
	qrValue,
	footer,
	printRef,
	showPrintButton = false,
	printLabel = "Print",
	printLoading = false,
	printDisabled = false,
	onPrintClick,
	onAfterPrint,
	printActions,
	className = "",
	surfaceClassName = "",
}) {
	const internalRef = useRef(null);
	const activeRef = printRef || internalRef;

	const triggerPrint = useReactToPrint({
		contentRef: activeRef,
		onAfterPrint,
	});

	const resolvedTimestamp = timestamp || moment().format("MMMM Do YYYY, h:mm");
	const hasBarcode = barcodeValue !== undefined && barcodeValue !== null && String(barcodeValue).trim() !== "";
	const hasQr = qrValue !== undefined && qrValue !== null && String(qrValue).trim() !== "";
	const visibleMetadata = metadata.filter((item) => item && item.label);

	return (
		<div className={`w-full ${className}`}>
			<div
				ref={activeRef}
				className={`print-surface w-full rounded-xl border border-slate-200 bg-white p-5 text-slate-900 shadow-sm ${surfaceClassName}`}
			>
				<div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
					<NiroLogo variant="mono" size="sm" subBrand={subBrand} />
					<div className="text-right">
						{title ? (
							<h3 className="text-base font-bold uppercase tracking-wide text-slate-900">
								{title}
							</h3>
						) : null}
						<p className="text-xs text-slate-600">{resolvedTimestamp}</p>
						{reference ? (
							<p className="mt-0.5 font-mono text-xs text-slate-500">#{reference}</p>
						) : null}
					</div>
				</div>

				{subtitle ? (
					<div className="mt-3 border-b border-dashed border-slate-200 pb-3 text-center text-sm font-medium text-slate-800">
						{subtitle}
					</div>
				) : null}

				{visibleMetadata.length > 0 ? (
					<dl className="mt-3 grid grid-cols-1 gap-1.5 border-b border-slate-200 pb-3 text-sm sm:grid-cols-2">
						{visibleMetadata.map((item, idx) => (
							<div key={item.key ?? `${item.label}-${idx}`} className="flex items-center justify-between gap-2 sm:justify-start">
								<dt className="text-slate-500">{item.label}:</dt>
								<dd className="font-medium text-slate-900">{item.value ?? "—"}</dd>
							</div>
						))}
					</dl>
				) : null}

				{children ? <div className="my-3 space-y-2 text-sm">{children}</div> : null}

				{total !== undefined && total !== null ? (
					<div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-3 text-base font-bold text-slate-900">
						<span>{totalLabel}:</span>
						<span>{formatTotal(total)}</span>
					</div>
				) : null}

				{(hasBarcode || hasQr) ? (
					<div className="mt-4 flex flex-wrap items-center justify-center gap-4 border-t border-dashed border-slate-200 pt-3">
						{hasBarcode ? (
							<SafeBoundary variant="inline" fallback={null}>
								<div className="flex justify-center overflow-hidden">
									<Barcode
										fontSize={14}
										height={30}
										width={1}
										displayValue={barcodeDisplayValue}
										text={barcodeText}
										value={String(barcodeValue)}
									/>
								</div>
							</SafeBoundary>
						) : null}
						{hasQr ? (
							<SafeBoundary variant="inline" fallback={null}>
								<div className="rounded border border-slate-200 bg-white p-1">
									<QRCode value={String(qrValue)} size={68} />
								</div>
							</SafeBoundary>
						) : null}
					</div>
				) : null}

				{footer ? <div className="mt-3 border-t border-slate-200 pt-2 text-xs text-slate-500">{footer}</div> : null}
			</div>

			{(showPrintButton || printActions) ? (
				<div className="no-print mt-4 flex flex-wrap items-center justify-center gap-3">
					{showPrintButton ? (
						<ActionButton
							type="button"
							loading={printLoading}
							disabled={printDisabled}
							onClick={onPrintClick || triggerPrint}
							className="uppercase"
						>
							<i className="fa-solid fa-print" />
							<span>{printLabel}</span>
						</ActionButton>
					) : null}
					{printActions}
				</div>
			) : null}
		</div>
	);
}
