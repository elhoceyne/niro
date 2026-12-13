import React, { useEffect, useState } from "react";
import { getFileUrl } from "@/services/files.js";

export const ProductPhotos = ({ product }) => {
	const [currentImage, setCurrentImage] = useState(0);
	const [isHoveredLeft, setIsHoveredLeft] = useState(false);
	const [isHoveredRight, setIsHoveredRight] = useState(false);

	const pictures = product?.pictures ?? [];
	const safeIndex = currentImage < pictures.length ? currentImage : 0;

	useEffect(() => {
		let timeout;

		if (isHoveredRight && pictures.length > 0) {
			timeout = setTimeout(() => {
				setCurrentImage((prevImage) => (prevImage >= pictures.length - 1 ? prevImage : prevImage + 1));
			}, 1000);
		} else if (isHoveredLeft && pictures.length > 0) {
			timeout = setTimeout(() => {
				setCurrentImage((prevImage) => (prevImage <= 0 ? prevImage : prevImage - 1));
			}, 500);
		}

		return () => clearTimeout(timeout);
	}, [isHoveredLeft, isHoveredRight, currentImage, pictures.length]);

	return (
		<div className="relative transition-all duration-150 ease-linear hover:scale-105">
			{pictures.length > 0 ? (
				<>
					<img
						src={getFileUrl(pictures[safeIndex]?.url)}
						alt={product?.name || "Product photo"}
						className="object-cover aspect-square h-full w-full rounded-lg transition-all duration-150 ease-linear -z-10"
					/>
					<div
						className="absolute right-0 top-0 w-1/2 h-full cursor-grab"
						onMouseEnter={() => setIsHoveredRight(true)}
						onMouseLeave={() => setIsHoveredRight(false)}
					/>
					<div
						onMouseEnter={() => setIsHoveredLeft(true)}
						onMouseLeave={() => setIsHoveredLeft(false)}
						className="absolute left-0 top-0 h-full w-1/2 cursor-grab"
					/>
					<div className="absolute bottom-0 py-2 flex flex-row items-center justify-center w-full gap-2">
						{pictures.map((_, i) => (
							<div
								key={i}
								className={
									i === safeIndex
										? "bg-canvas w-10 h-4 rounded-full transition-all duration-200 ease-linear"
										: "bg-secondary-hover w-4 h-4 rounded-full transition-all duration-200 ease-linear"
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

export default ProductPhotos;
