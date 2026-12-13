import React, { useEffect, useState } from "react";
import { getFileUrl } from "@/services/files.js";

export const DawaratPhotos = ({ product }) => {
  const [currentImage, setCurrentImage] = useState(0);
  const [isHoveredLeft, setIsHoveredLeft] = useState(false);
  const [isHoveredRight, setIsHoveredRight] = useState(false);

  const pictures = product?.pictures ?? [];

  useEffect(() => {
    let timeout;

    if (isHoveredRight && pictures.length > 0) {
      timeout = setTimeout(() => {
        setCurrentImage((prev) => (prev >= pictures.length - 1 ? prev : prev + 1));
      }, 1000);
    } else if (isHoveredLeft && pictures.length > 0) {
      timeout = setTimeout(() => {
        setCurrentImage((prev) => (prev <= 0 ? prev : prev - 1));
      }, 500);
    }

    return () => clearTimeout(timeout);
  }, [isHoveredLeft, isHoveredRight, currentImage, pictures.length]);

  return (
    <div className="relative transition-all duration-150 ease-linear hover:scale-105">
      {pictures.length > 0 ? (
        <>
          <img
            src={getFileUrl(pictures[currentImage]?.url)}
            alt={product?.module || "Workshop photo"}
            className="aspect-square h-full w-full rounded-lg object-cover transition-all duration-150 ease-linear"
          />
          <div
            className="absolute right-0 top-0 h-full w-1/2 cursor-grab"
            onMouseEnter={() => setIsHoveredRight(true)}
            onMouseLeave={() => setIsHoveredRight(false)}
          />
          <div
            onMouseEnter={() => setIsHoveredLeft(true)}
            onMouseLeave={() => setIsHoveredLeft(false)}
            className="absolute left-0 top-0 h-full w-1/2 cursor-grab"
          />
          <div className="absolute bottom-0 flex w-full flex-row items-center justify-center gap-2 py-2">
            {pictures.map((_, i) => (
              <div
                key={i}
                className={
                  i === currentImage
                    ? "h-2.5 w-8 rounded-full bg-surface transition-all duration-200"
                    : "h-2.5 w-2.5 rounded-full bg-surface/50 transition-all duration-200"
                }
              />
            ))}
          </div>
        </>
      ) : (
        <div className="flex aspect-square h-full w-full items-center justify-center rounded-lg border border-border bg-surface-elevated text-sm text-muted">
          No photos available
        </div>
      )}
    </div>
  );
};

export default DawaratPhotos;
