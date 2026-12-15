import React, { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { IconButton, SegmentedTabs } from "@/Components/UI/Primitives";
import { Niro } from "./Niro";
import { NiroAcademy } from "./NiroAcademy";
import { NiroProfession } from "./NiroProfession";
import { NiroSchool } from "./NiroSchool";

export function Index() {
  const { t } = useTranslation();
  const [activeIndex, setActiveIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const slideKeys = useMemo(
    () => [
      { id: "niro", label: t("platformOverview") },
      { id: "school", label: t("school") },
      { id: "academy", label: t("niroAcademy") },
      { id: "profession", label: t("niroProfession") },
    ],
    [t]
  );

  const prev = () => {
    setActiveIndex((idx) => (idx - 1 + slideKeys.length) % slideKeys.length);
  };

  const next = () => {
    setActiveIndex((idx) => (idx + 1) % slideKeys.length);
  };

  useEffect(() => {
    if (paused) return undefined;
    const timer = setInterval(() => {
      setActiveIndex((idx) => (idx + 1) % slideKeys.length);
    }, 6500);
    return () => clearInterval(timer);
  }, [paused, slideKeys.length]);

  const currentKey = slideKeys[activeIndex].id;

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
            items={slideKeys}
            activeId={currentKey}
            onChange={(id) => {
              const nextIdx = slideKeys.findIndex((slide) => slide.id === id);
              if (nextIdx !== -1) setActiveIndex(nextIdx);
            }}
          />

          <div className="flex items-center gap-1.5">
            <IconButton
              tone="neutral"
              size="md"
              onClick={prev}
              aria-label={t("previousSlide")}
            >
              <ChevronLeft className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
            </IconButton>
            <IconButton
              tone="neutral"
              size="md"
              onClick={next}
              aria-label={t("nextSlide")}
            >
              <ChevronRight className="h-4 w-4 rtl:rotate-180" aria-hidden="true" />
            </IconButton>
          </div>
        </div>
      </div>
    </section>
  );
}
