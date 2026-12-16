import React, { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActionButton } from "@/Components/Resilience";
import { IconButton } from "@/Components/UI/Primitives";
import { WIDGET_LIST, WIDGET_REGISTRY } from "../core/widgetRegistry";

const CATEGORY_ORDER = ["basic", "pro", "dynamic"];

const CATEGORY_LABEL_KEYS = {
  basic: "builderCatBasic",
  pro: "builderCatPro",
  dynamic: "builderCatDynamicCampus",
};

function normalizeCategory(raw) {
  const val = String(raw || "basic").toLowerCase();
  if (val.includes("dynamic") || val.includes("campus")) return "dynamic";
  if (val.includes("pro")) return "pro";
  return "basic";
}

function resolveWidgetIcon(widget) {
  if (widget?.faIcon) return widget.faIcon;
  const icon = String(widget?.icon || "").toLowerCase();
  if (icon.startsWith("fa-")) return `fa-solid ${icon}`;
  const map = {
    heading: "fa-solid fa-heading",
    type: "fa-solid fa-heading",
    text: "fa-solid fa-align-left",
    alignleft: "fa-solid fa-align-left",
    image: "fa-regular fa-image",
    video: "fa-solid fa-play",
    button: "fa-solid fa-square-check",
    spacer: "fa-solid fa-arrows-up-down",
    divider: "fa-solid fa-minus",
    hero: "fa-solid fa-panorama",
    sparkles: "fa-solid fa-wand-magic-sparkles",
    "feature-card": "fa-solid fa-star",
    "icon-box": "fa-solid fa-shapes",
    counter: "fa-solid fa-arrow-up-9-1",
    testimonial: "fa-solid fa-quote-left",
    "pricing-card": "fa-solid fa-tags",
    faq: "fa-regular fa-circle-question",
    accordion: "fa-solid fa-bars-staggered",
    tabs: "fa-solid fa-folder-tree",
    gallery: "fa-solid fa-grip",
    "contact-form": "fa-regular fa-envelope",
    "social-icons": "fa-solid fa-share-nodes",
    map: "fa-solid fa-location-dot",
    html: "fa-solid fa-code",
    "live-departments": "fa-solid fa-building-columns",
    "live-groups": "fa-solid fa-users-rectangle",
    "live-teachers": "fa-solid fa-chalkboard-user",
    "live-dawarat": "fa-solid fa-calendar-check",
    "live-library": "fa-solid fa-book-open",
  };
  return map[widget?.type] || map[icon] || "fa-solid fa-cubes";
}

export function ElementsPanel({ onAppendWidget, onSwitchToGlobal }) {
  const { t } = useTranslation();
  const [search, setSearch] = useState("");
  const [collapsedGroups, setCollapsedGroups] = useState({});

  const widgets = useMemo(() => {
    const list = Array.isArray(WIDGET_LIST)
      ? WIDGET_LIST
      : Object.values(WIDGET_REGISTRY || {}).filter((w) => !w?.isAlias);

    const query = search.trim().toLowerCase();
    return list
      .filter((w) => w && w.type)
      .filter((w) => {
        if (!query) return true;
        const localizedLabel = t(`builderWidget_${w.type}`, {
          defaultValue: w.label || w.name || w.type,
        });
        const catKey = normalizeCategory(w.category);
        const localizedCat = t(CATEGORY_LABEL_KEYS[catKey]);
        return (
          w.type.toLowerCase().includes(query) ||
          (w.label || w.name || "").toLowerCase().includes(query) ||
          localizedLabel.toLowerCase().includes(query) ||
          (w.category || "").toLowerCase().includes(query) ||
          localizedCat.toLowerCase().includes(query) ||
          (w.keywords || []).some((kw) => kw.toLowerCase().includes(query))
        );
      });
  }, [search, t]);

  const grouped = useMemo(() => {
    const buckets = {
      basic: [],
      pro: [],
      dynamic: [],
    };
    widgets.forEach((w) => {
      const cat = normalizeCategory(w.category);
      buckets[cat].push(w);
    });
    return CATEGORY_ORDER.map((cat) => ({
      category: cat,
      label: t(CATEGORY_LABEL_KEYS[cat]),
      items: buckets[cat],
    })).filter((g) => g.items.length > 0);
  }, [widgets, t]);

  const toggleGroup = (category) => {
    setCollapsedGroups((prev) => ({ ...prev, [category]: !prev[category] }));
  };

  return (
    <div data-label="builder-elements-panel" className="flex h-full flex-col bg-[#1e2128] text-slate-200">
      <div className="flex items-center justify-between border-b border-[#2d313d] px-3.5 py-2.5">
        <span className="text-xs font-semibold text-slate-100">
          {t("builderElements")}
        </span>
        {onSwitchToGlobal && (
          <IconButton
            size="sm"
            tone="neutral"
            onClick={onSwitchToGlobal}
            aria-label={t("builderSiteSettings")}
            className="border-transparent! bg-transparent! text-slate-400! hover:border-[#353945]! hover:bg-[#2c303b]! hover:text-slate-100!"
          >
            <i className="fa-solid fa-sliders text-xs" aria-hidden="true" />
          </IconButton>
        )}
      </div>

      <div className="border-b border-[#2d313d] p-2.5">
        <div className="relative">
          <i
            className="fa-solid fa-magnifying-glass pointer-events-none absolute start-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-500"
            aria-hidden="true"
          />
          <input
            type="text"
            data-label="builder-elements-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("builderSearchWidgetPlaceholder")}
            aria-label={t("builderSearchWidgetsAria")}
            className="w-full rounded-full border border-[#353945] bg-[#16181e] py-1.5 ps-8 pe-7 text-xs text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
          />
          {search && (
            <IconButton
              size="sm"
              tone="neutral"
              onClick={() => setSearch("")}
              aria-label={t("builderClearSearch")}
              className="absolute! end-1.5 top-1/2 -translate-y-1/2 h-5! w-5! border-transparent! bg-transparent! text-slate-400! hover:bg-[#2c303b]! hover:text-slate-200!"
            >
              <i className="fa-solid fa-xmark text-xs" aria-hidden="true" />
            </IconButton>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-2.5 py-2">
        {grouped.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500">
            {t("builderNoWidgetsMatch", { query: search })}
          </div>
        ) : (
          <div className="space-y-3">
            {grouped.map((group) => {
              const isCollapsed = Boolean(collapsedGroups[group.category]);
              return (
                <div key={group.category}>
                  <ActionButton
                    variant="ghost"
                    size="xs"
                    aria-expanded={!isCollapsed}
                    onClick={() => toggleGroup(group.category)}
                    className="mb-1.5 w-full justify-between! border-0! px-1.5! py-1! text-xs! font-semibold text-slate-300! hover:bg-[#262932]! hover:text-slate-100!"
                  >
                    <span className="flex items-center gap-1.5">
                      <i
                        className={`fa-solid text-xs ${
                          isCollapsed ? "fa-caret-right rtl:rotate-180" : "fa-caret-down"
                        }`}
                        aria-hidden="true"
                      />
                      <span>{group.label}</span>
                    </span>
                    <span className="rounded-full bg-[#262932] px-2 py-0.5 text-xs text-slate-400">
                      {group.items.length}
                    </span>
                  </ActionButton>

                  {!isCollapsed && (
                    <div className="grid grid-cols-2 gap-2">
                      {group.items.map((w) => {
                        const widgetLabel = t(`builderWidget_${w.type}`, {
                          defaultValue: w.label || w.name || w.type,
                        });
                        return (
                          <ActionButton
                            key={w.type}
                            variant="secondary"
                            size="sm"
                            dataLabel={`builder-widget-card-${w.type}`}
                            draggable
                            onDragStart={(e) => {
                              e.dataTransfer.setData("niro/widget-type", w.type);
                              e.dataTransfer.setData("text/plain", w.type);
                              e.dataTransfer.effectAllowed = "copy";
                            }}
                            onClick={() => onAppendWidget?.(w.type)}
                            title={t("builderDragOrClickWidget", { name: widgetLabel })}
                            className="group relative h-auto! flex-col! gap-2! rounded-2xl! border-[#2f3441]! bg-[#262932]! px-2! py-3! text-center whitespace-normal! hover:border-indigo-500/70! hover:bg-[#2d313d]! active:scale-[0.98]"
                          >
                            {group.category === "dynamic" && (
                              <span className="absolute end-1.5 top-1.5 rounded-full bg-emerald-500/20 px-1.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                                {t("builderLiveBadge")}
                              </span>
                            )}
                            {group.category === "pro" && (
                              <span className="absolute end-1.5 top-1.5 rounded-full bg-indigo-500/20 px-1.5 py-0.5 text-[11px] font-semibold text-indigo-300">
                                {t("builderProBadge")}
                              </span>
                            )}
                            <i
                              className={`${resolveWidgetIcon(
                                w
                              )} text-lg text-slate-300 transition-colors group-hover:text-indigo-400`}
                              aria-hidden="true"
                            />
                            <span className="line-clamp-1 text-xs font-medium text-slate-200">
                              {widgetLabel}
                            </span>
                          </ActionButton>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="border-t border-[#2d313d] px-3 py-2 text-xs text-slate-400">
        {t("builderElementsFooterHint")}
      </div>
    </div>
  );
}

export default ElementsPanel;
