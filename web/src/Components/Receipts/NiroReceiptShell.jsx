import { useRef } from "react";
import { useTranslation } from "react-i18next";
import Barcode from "react-barcode";
import QRCode from "react-qr-code";
import { useReactToPrint } from "react-to-print";
import { Printer } from "lucide-react";
import { NiroLogo } from "@/Components/Brand/NiroLogo";
import { ActionButton, SafeBoundary } from "@/Components/Resilience";
import { formatCurrency } from "@/utils/i18nDynamic.js";

function formatTotal(value) {
  if (typeof value === "number") {
    return formatCurrency(Number.isFinite(value) ? value : 0, "DZD");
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
  totalLabel,
  barcodeValue,
  barcodeText,
  barcodeDisplayValue = true,
  qrValue,
  footer,
  printRef,
  showPrintButton = false,
  printLabel,
  printLoading = false,
  printDisabled = false,
  onPrintClick,
  onAfterPrint,
  printActions,
  className = "",
  surfaceClassName = "",
}) {
  const { t, i18n } = useTranslation();
  const internalRef = useRef(null);
  const activeRef = printRef || internalRef;

  const triggerPrint = useReactToPrint({
    contentRef: activeRef,
    suppressErrors: true,
    onAfterPrint,
  });

  const locale = i18n.language === "ar" ? "ar-DZ" : i18n.language === "fr" ? "fr-FR" : "en-US";
  const resolvedTimestamp =
    timestamp ||
    new Date().toLocaleString(locale, {
      dateStyle: "long",
      timeStyle: "short",
    });
  const resolvedTotalLabel = totalLabel ?? t("total");
  const resolvedPrintLabel = printLabel ?? t("receiptPrint", { defaultValue: "Print" });
  const hasBarcode =
    barcodeValue !== undefined && barcodeValue !== null && String(barcodeValue).trim() !== "";
  const hasQr = qrValue !== undefined && qrValue !== null && String(qrValue).trim() !== "";
  const visibleMetadata = metadata.filter((item) => item && item.label);

  return (
    <div className={`w-full ${className}`}>
      <div
        ref={activeRef}
        className={`print-surface w-full rounded-[24px] border border-slate-200 bg-white p-6 text-slate-900 ${surfaceClassName}`}
      >
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
          <NiroLogo variant="mono" size="sm" subBrand={subBrand} />
          <div className="text-end">
            {title ? (
              <h3 className="font-display text-sm font-bold text-slate-900">
                {title}
              </h3>
            ) : null}
            <p className="text-xs text-slate-500">{resolvedTimestamp}</p>
            {reference ? (
              <p className="font-mono-num mt-0.5 text-xs font-semibold text-slate-700">
                #{reference}
              </p>
            ) : null}
          </div>
        </div>

        {subtitle ? (
          <div className="mt-3 border-b border-dashed border-slate-200 pb-3 text-center text-xs font-semibold text-slate-800">
            {subtitle}
          </div>
        ) : null}

        {visibleMetadata.length > 0 ? (
          <dl className="mt-4 grid grid-cols-1 gap-2 border-b border-slate-200 pb-4 text-xs sm:grid-cols-2">
            {visibleMetadata.map((item, idx) => (
              <div
                key={item.key ?? `${item.label}-${idx}`}
                className="flex items-center justify-between gap-2 sm:flex-col sm:items-start sm:gap-0.5"
              >
                <dt className="text-slate-500">{item.label}</dt>
                <dd className="font-mono-num font-semibold text-slate-900">
                  {item.value ?? "—"}
                </dd>
              </div>
            ))}
          </dl>
        ) : null}

        {children ? <div className="my-4 space-y-2 text-xs">{children}</div> : null}

        {total !== undefined && total !== null ? (
          <div className="mt-3 flex items-center justify-between border-t border-slate-200 pt-3">
            <span className="text-xs font-medium text-slate-500">{resolvedTotalLabel}</span>
            <span className="font-mono-num text-lg font-bold text-slate-900">
              {formatTotal(total)}
            </span>
          </div>
        ) : null}

        {hasBarcode || hasQr ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-dashed border-slate-200 pt-4">
            {hasBarcode ? (
              <SafeBoundary variant="inline" fallback={null}>
                <div className="flex justify-center overflow-hidden">
                  <Barcode
                    fontSize={12}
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
                <div className="rounded-2xl border border-slate-200 bg-white p-1.5">
                  <QRCode value={String(qrValue)} size={72} />
                </div>
              </SafeBoundary>
            ) : null}
          </div>
        ) : null}

        {footer ? (
          <div className="mt-3 border-t border-slate-200 pt-2.5 text-[11px] text-slate-500">
            {footer}
          </div>
        ) : null}
      </div>

      {showPrintButton || printActions ? (
        <div className="no-print mt-4 flex flex-wrap items-center justify-center gap-3">
          {showPrintButton ? (
            <ActionButton
              type="button"
              size="md"
              loading={printLoading}
              disabled={printDisabled}
              onClick={onPrintClick || triggerPrint}
            >
              <Printer className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{resolvedPrintLabel}</span>
            </ActionButton>
          ) : null}
          {printActions}
        </div>
      ) : null}
    </div>
  );
}
