import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { NiroLogo } from "@/Components/Brand/NiroLogo";

const SLIDES = [
  { icon: "fa-solid fa-book-open", alt: "Niro Library shelves and academic resources" },
  { icon: "fa-solid fa-book", alt: "Textbooks and study guides for every grade" },
  { icon: "fa-solid fa-layer-group", alt: "Language and exam preparation kits" },
];

export function PublicLibrary() {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const { t } = useTranslation();

  useEffect(() => {
    if (paused) return undefined;
    const timer = setInterval(() => {
      setCurrentIndex((prev) => (prev + 1) % SLIDES.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [paused]);

  const active = SLIDES[currentIndex];

  return (
    <section
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="relative w-full overflow-hidden bg-[#0b1f3a] px-4 py-10 text-white sm:px-8 lg:px-12 lg:py-14"
    >
      <div className="mx-auto grid max-w-7xl items-center gap-8 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-6">
          <NiroLogo variant="white" size="sm" subBrand="Library" />
          <h1 className="font-display text-3xl font-bold leading-tight tracking-tight text-white sm:text-4xl">
            {t("libraryTitle")}
          </h1>
          <p className="max-w-xl text-base leading-relaxed text-slate-200">
            {t("libraryDetail")}
          </p>
          <div className="flex items-center gap-2 pt-2">
            {SLIDES.map((slide, index) => (
              <button
                key={slide.alt}
                type="button"
                aria-label={`Show library slide ${index + 1}`}
                onClick={() => setCurrentIndex(index)}
                className={`h-2.5 rounded-full transition-all duration-200 ${
                  index === currentIndex
                    ? "w-8 bg-white"
                    : "w-2.5 bg-white/35 hover:bg-white/60"
                }`}
              />
            ))}
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="overflow-hidden rounded-2xl border border-white/15 bg-white/5 p-2 shadow-xl">
            <div className="flex aspect-16/10 w-full flex-col items-center justify-center gap-3 rounded-xl border border-white/10 bg-gradient-to-br from-white/10 via-violet-500/15 to-sky-400/10 p-6 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/20 bg-white/10 text-violet-200">
                <i className={`${active.icon} text-xl`} />
              </span>
              <span className="text-sm font-medium text-slate-200">{active.alt}</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
