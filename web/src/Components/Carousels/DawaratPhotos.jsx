import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import { ChevronLeft, ChevronRight, ImageOff } from "lucide-react";
import { ActionTooltip } from "@/Components/UI/ActionTooltip";
import { IconButton } from "@/Components/UI/Primitives";
import { getFileUrl } from "@/services/files.js";

export const DawaratPhotos = ({ product }) => {
  const { t } = useTranslation();
  const [currentImage, setCurrentImage] = useState(0);
  const [failedUrls, setFailedUrls] = useState(() => new Set());

  const pictures = product?.pictures ?? product?.photos ?? [];
  const safeIndex = currentImage < pictures.length ? currentImage : 0;
  const activeUrl = pictures[safeIndex]?.url ? getFileUrl(pictures[safeIndex].url) : "";
  const isImageFailed = !activeUrl || failedUrls.has(activeUrl);

  const prevPhoto = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setCurrentImage((prev) => (prev - 1 + pictures.length) % pictures.length);
  };

  const nextPhoto = (event) => {
    event.preventDefault();
    event.stopPropagation();
    setCurrentImage((prev) => (prev + 1) % pictures.length);
  };

  return (
    <div className="group relative aspect-square h-full w-full overflow-hidden rounded-[20px] border border-md-outline-variant bg-md-surface-container">
      {pictures.length > 0 && !isImageFailed ? (
        <img
          src={activeUrl}
          alt={product?.module || product?.name || t("workshopPhotoAlt")}
          referrerPolicy="no-referrer"
          onError={() => {
            setFailedUrls((prev) => {
              const next = new Set(prev);
              next.add(activeUrl);
              return next;
            });
          }}
          className="h-full w-full object-cover transition-transform duration-200 ease-out group-hover:scale-[1.03]"
        />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 rounded-[20px] bg-md-surface-low p-4 text-center text-muted">
          <ImageOff className="h-6 w-6 opacity-60" aria-hidden="true" />
          <span className="text-xs font-medium">{t("noPhotosAvailable")}</span>
        </div>
      )}

      {pictures.length > 1 ? (
        <>
          <IconButton
            tone="neutral"
            size="sm"
            onClick={prevPhoto}
            aria-label={t("previousPhoto")}
            className="absolute start-2 top-1/2 z-10 -translate-y-1/2 bg-md-surface-lowest/95 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
          >
            <ChevronLeft className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
          </IconButton>

          <IconButton
            tone="neutral"
            size="sm"
            onClick={nextPhoto}
            aria-label={t("nextPhoto")}
            className="absolute end-2 top-1/2 z-10 -translate-y-1/2 bg-md-surface-lowest/95 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
          >
            <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" aria-hidden="true" />
          </IconButton>

          <div className="pointer-events-none absolute inset-x-0 bottom-2 flex items-center justify-center">
            <div className="pointer-events-auto flex items-center justify-center gap-1.5 rounded-full bg-slate-950/55 px-2.5 py-1.5">
              {pictures.map((_, i) => (
                <ActionTooltip
                  key={i}
                  label={t("viewPhotoNumber", { number: i + 1 })}
                >
                  <button
                    type="button"
                    aria-label={t("viewPhotoNumber", { number: i + 1 })}
                    aria-pressed={i === safeIndex}
                    onClick={(event) => {
                      event.preventDefault();
                      event.stopPropagation();
                      setCurrentImage(i);
                    }}
                    className={`h-2 rounded-full transition-[width] duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                      i === safeIndex
                        ? "w-6 bg-white"
                        : "w-2 bg-white/60 hover:bg-white/90"
                    }`}
                  />
                </ActionTooltip>
              ))}
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
};

export default DawaratPhotos;
