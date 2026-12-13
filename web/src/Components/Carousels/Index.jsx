import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Niro } from "./Niro";
import { NiroAcademy } from "./NiroAcademy";
import { NiroProfession } from "./NiroProfession";
import { NiroSchool } from "./NiroSchool";

const SLIDE_KEYS = [
  { id: "niro", label: "Platform Overview" },
  { id: "school", label: "Niro School" },
  { id: "academy", label: "Niro Academy" },
  { id: "profession", label: "Niro Profession" },
];

export function Index() {
  const { t } = useTranslation();
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const prev = () => {
    setActiveIndex((idx) => (idx - 1 + SLIDE_KEYS.length) % SLIDE_KEYS.length);
  };

  const next = () => {
    setActiveIndex((idx) => (idx + 1) % SLIDE_KEYS.length);
  };

  useEffect(() => {
    if (paused) return undefined;
    const timer = setInterval(() => {
      setActiveIndex((idx) => (idx + 1) % SLIDE_KEYS.length);
    }, 6500);
    return () => clearInterval(timer);
  }, [paused]);

  const currentKey = SLIDE_KEYS[activeIndex].id;

  return (
    <section
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="w-full border-b border-border bg-surface py-12 sm:py-16"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        {currentKey === "niro" ? <Niro t={t} /> : null}
        {currentKey === "academy" ? <NiroAcademy t={t} /> : null}
        {currentKey === "profession" ? <NiroProfession t={t} /> : null}
        {currentKey === "school" ? <NiroSchool t={t} /> : null}

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-border pt-5">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-md bg-surface-elevated p-1">
            {SLIDE_KEYS.map((slide, idx) => (
              <button
                key={slide.id}
                type="button"
                aria-label={`View ${slide.label} showcase`}
                onClick={() => setActiveIndex(idx)}
                className={`rounded-sm px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  idx === activeIndex
                    ? "bg-surface text-foreground shadow-2xs"
                    : "text-muted hover:text-foreground"
                }`}
              >
                {slide.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={prev}
              aria-label="Previous slide"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-surface text-muted transition-colors hover:bg-surface-elevated hover:text-foreground"
            >
              <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
            </button>
            <button
              type="button"
              onClick={next}
              aria-label="Next slide"
              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-surface text-muted transition-colors hover:bg-surface-elevated hover:text-foreground"
            >
              <ChevronRight className="h-4 w-4 rtl:rotate-180" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
