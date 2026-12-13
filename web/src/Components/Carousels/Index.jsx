import React, { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Niro } from "./Niro";
import { NiroAcademy } from "./NiroAcademy";
import { NiroProfession } from "./NiroProfession";
import { NiroSchool } from "./NiroSchool";

const SLIDE_KEYS = ["niro", "academy", "profession", "school"];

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
    }, 6000);
    return () => clearInterval(timer);
  }, [paused]);

  const currentKey = SLIDE_KEYS[activeIndex];

  return (
    <section
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="relative w-full overflow-hidden border-b border-border bg-[#0b1f3a] text-white"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-15"
        style={{
          backgroundImage:
            "radial-gradient(circle at 20% 20%, rgba(59,130,246,0.45), transparent 50%), radial-gradient(circle at 85% 75%, rgba(245,158,11,0.2), transparent 45%)",
        }}
      />

      <div className="relative z-10 mx-auto max-w-7xl px-4 pb-8 pt-4 sm:px-8 lg:px-12">
        {currentKey === "niro" && <Niro t={t} />}
        {currentKey === "academy" && <NiroAcademy t={t} />}
        {currentKey === "profession" && <NiroProfession t={t} />}
        {currentKey === "school" && <NiroSchool t={t} />}

        <div className="mt-4 flex items-center justify-between gap-4 border-t border-white/10 pt-5">
          <div className="flex items-center gap-2">
            {SLIDE_KEYS.map((key, idx) => (
              <button
                key={key}
                type="button"
                aria-label={`View ${key} showcase`}
                onClick={() => setActiveIndex(idx)}
                className={`h-2.5 rounded-full transition-all duration-200 ${
                  idx === activeIndex
                    ? "w-10 bg-white"
                    : "w-2.5 bg-white/35 hover:bg-white/60"
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={prev}
              aria-label="Previous slide"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/20"
            >
              <i className="fa-solid fa-chevron-left text-xs rtl:rotate-180" />
            </button>
            <button
              type="button"
              onClick={next}
              aria-label="Next slide"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-white/20 bg-white/10 text-white transition-colors hover:bg-white/20"
            >
              <i className="fa-solid fa-chevron-right text-xs rtl:rotate-180" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
