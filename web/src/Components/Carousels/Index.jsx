import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { IconButton, SegmentedTabs } from "@/Components/UI/Primitives";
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
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className="w-full border-b border-md-outline-variant bg-md-surface-low py-12 sm:py-16"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        {currentKey === "niro" ? <Niro t={t} /> : null}
        {currentKey === "academy" ? <NiroAcademy t={t} /> : null}
        {currentKey === "profession" ? <NiroProfession t={t} /> : null}
        {currentKey === "school" ? <NiroSchool t={t} /> : null}

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-md-outline-variant pt-5">
          <SegmentedTabs
            items={SLIDE_KEYS}
            activeId={currentKey}
            onChange={(id) => {
              const nextIdx = SLIDE_KEYS.findIndex((slide) => slide.id === id);
              if (nextIdx !== -1) setActiveIndex(nextIdx);
            }}
          />

          <div className="flex items-center gap-1.5">
            <IconButton
              tone="neutral"
              size="md"
              onClick={prev}
              aria-label="Previous slide"
            >
              <ChevronLeft className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
            </IconButton>
            <IconButton
              tone="neutral"
              size="md"
              onClick={next}
              aria-label="Next slide"
            >
              <ChevronRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
            </IconButton>
          </div>
        </div>
      </div>
    </section>
  );
}
