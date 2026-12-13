import React, { useMemo, useState } from "react";
import { COLUMN_PRESETS } from "../core/schema";
import { WIDGET_REGISTRY } from "../core/widgetRegistry";
import {
  BackgroundControl,
  BorderShadowControl,
  BoxModelControl,
  ColorPickerInput,
  ControlSection,
  CustomCssControl,
  RepeaterControl,
  ShapeDividerControl,
  TypographyControl,
} from "./StyleControls";

const ENTRANCE_ANIMATIONS = [
  { value: "", label: "None" },
  { value: "fade-in", label: "Fade In" },
  { value: "slide-up", label: "Slide Up" },
  { value: "slide-down", label: "Slide Down" },
  { value: "slide-left", label: "Slide Left" },
  { value: "slide-right", label: "Slide Right" },
  { value: "zoom-in", label: "Zoom In" },
];

const DARK_INPUT_CLS =
  "w-full rounded border border-[#353945] bg-[#16181e] px-2.5 py-1.5 text-xs text-slate-100 placeholder-slate-500 focus:border-indigo-500 focus:outline-none";

const DARK_SELECT_CLS =
  "w-full rounded border border-[#353945] bg-[#16181e] px-2.5 py-1.5 text-xs text-slate-100 focus:border-indigo-500 focus:outline-none";

function normalizePresets(raw) {
  const list = Array.isArray(raw) ? raw : [];
  return list.map((item, idx) => {
    if (Array.isArray(item)) {
      return { id: `preset-${idx}`, label: item.join("/"), widths: item };
    }
    return {
      id: item.id || item.key || `preset-${idx}`,
      label: item.label || item.name || (item.widths || []).join("/"),
      widths: item.widths || item.columns || [100],
    };
  });
}

function parseSizeValue(val) {
  if (val === undefined || val === null || val === "") return "";
  const match = String(val).match(/^(-?\d*\.?\d+)/);
  return match ? match[1] : "";
}

function DynamicWidgetControl({ control, value, allSettings, onChange }) {
  if (typeof control.condition === "function" && !control.condition(allSettings)) {
    return null;
  }
  if (control.showWhen && typeof control.showWhen === "object") {
    const matches = Object.entries(control.showWhen).every(
      ([k, expected]) => allSettings?.[k] === expected
    );
    if (!matches) return null;
  }

  const key = control.key || control.name;
  const label = control.label || key;
  const type = String(control.type || "text").toLowerCase();
  const currentVal = value !== undefined ? value : control.defaultValue ?? "";

  if (type === "toggle" || type === "boolean" || type === "checkbox") {
    return (
      <label className="flex cursor-pointer items-center justify-between gap-2 py-1">
        <span className="text-[11px] font-medium text-slate-300">{label}</span>
        <button
          type="button"
          role="switch"
          aria-checked={Boolean(currentVal)}
          onClick={() => onChange(key, !currentVal)}
          className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
            currentVal ? "bg-indigo-600" : "bg-[#353945]"
          }`}
        >
          <span
            className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
              currentVal ? "translate-x-4.5" : "translate-x-1"
            }`}
          />
        </button>
      </label>
    );
  }

  if (type === "select" || type === "radio") {
    const options = control.options || [];
    return (
      <div className="space-y-1">
        <label className="block text-[11px] font-medium text-slate-300">{label}</label>
        <select
          value={currentVal}
          onChange={(e) => onChange(key, e.target.value)}
          className={DARK_SELECT_CLS}
        >
          {options.map((opt) => {
            const optVal = typeof opt === "object" ? opt.value : opt;
            const optLbl = typeof opt === "object" ? opt.label : opt;
            return (
              <option key={String(optVal)} value={optVal}>
                {optLbl}
              </option>
            );
          })}
        </select>
      </div>
    );
  }

  if (type === "alignment" || type === "align") {
    const options = control.options || ["left", "center", "right"];
    const iconMap = {
      left: "fa-align-left",
      center: "fa-align-center",
      right: "fa-align-right",
      justify: "fa-align-justify",
    };
    return (
      <div className="space-y-1">
        <label className="block text-[11px] font-medium text-slate-300">{label}</label>
        <div className="grid grid-cols-3 gap-1">
          {options.map((opt) => {
            const optVal = typeof opt === "object" ? opt.value : opt;
            return (
              <button
                key={optVal}
                type="button"
                onClick={() => onChange(key, optVal)}
                className={`flex h-7 items-center justify-center rounded border text-xs transition-colors ${
                  currentVal === optVal
                    ? "border-indigo-500 bg-indigo-600/20 text-indigo-300"
                    : "border-[#353945] bg-[#16181e] text-slate-400 hover:text-slate-200"
                }`}
              >
                <i className={`fa-solid ${iconMap[optVal] || "fa-align-left"}`} />
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (type === "color") {
    return (
      <ColorPickerInput
        label={label}
        value={currentVal}
        onChange={(val) => onChange(key, val)}
      />
    );
  }

  if (type === "range" || type === "slider") {
    const min = control.min ?? 0;
    const max = control.max ?? 100;
    const step = control.step ?? 1;
    const numVal = Number(currentVal || min);
    return (
      <div className="space-y-1">
        <div className="flex items-center justify-between text-[11px]">
          <span className="font-medium text-slate-300">{label}</span>
          <span className="font-mono text-slate-400">
            {numVal}
            {control.unit || ""}
          </span>
        </div>
        <input
          type="range"
          min={min}
          max={max}
          step={step}
          value={numVal}
          onChange={(e) => onChange(key, Number(e.target.value))}
          className="w-full accent-indigo-500"
        />
      </div>
    );
  }

  if (type === "number") {
    return (
      <div className="space-y-1">
        <label className="block text-[11px] font-medium text-slate-300">{label}</label>
        <input
          type="number"
          min={control.min}
          max={control.max}
          step={control.step}
          value={currentVal}
          placeholder={control.placeholder || ""}
          onChange={(e) =>
            onChange(key, e.target.value === "" ? "" : Number(e.target.value))
          }
          className={DARK_INPUT_CLS}
        />
      </div>
    );
  }

  if (type === "textarea" || type === "richtext" || type === "code" || type === "html") {
    return (
      <div className="space-y-1">
        <label className="block text-[11px] font-medium text-slate-300">{label}</label>
        <textarea
          rows={control.rows || (type === "code" || type === "html" ? 5 : 3)}
          value={currentVal}
          placeholder={control.placeholder || ""}
          onChange={(e) => onChange(key, e.target.value)}
          className={`${DARK_INPUT_CLS} ${
            type === "code" || type === "html" ? "font-mono text-[11px]" : ""
          }`}
        />
      </div>
    );
  }

  if (type === "repeater" || type === "array" || type === "list") {
    return (
      <RepeaterControl
        label={label}
        items={Array.isArray(currentVal) ? currentVal : []}
        itemFields={control.itemFields || control.fields || []}
        itemLabelKey={control.itemLabelKey || "title"}
        defaultItem={control.defaultItem || {}}
        onChange={(nextItems) => onChange(key, nextItems)}
      />
    );
  }

  if (type === "tags" || type === "string-list") {
    return (
      <RepeaterControl
        label={label}
        items={Array.isArray(currentVal) ? currentVal : []}
        itemFields={[]}
        onChange={(nextItems) => onChange(key, nextItems)}
      />
    );
  }

  return (
    <div className="space-y-1">
      <label className="block text-[11px] font-medium text-slate-300">{label}</label>
      <input
        type={type === "url" || type === "link" ? "url" : "text"}
        value={currentVal}
        placeholder={control.placeholder || (type === "image" ? "https://..." : "")}
        onChange={(e) => onChange(key, e.target.value)}
        className={DARK_INPUT_CLS}
      />
      {type === "image" && currentVal && (
        <div className="mt-1 overflow-hidden rounded border border-[#353945] bg-[#16181e]">
          <img
            src={currentVal}
            alt={label}
            className="h-24 w-full object-cover"
            onError={(e) => {
              e.currentTarget.style.display = "none";
            }}
          />
        </div>
      )}
    </div>
  );
}

export function InspectorPanel({
  selectedNode,
  selectedType,
  device = "desktop",
  onDeviceChange,
  onUpdateNode,
  onApplyColumnPreset,
  onDuplicate,
  onDelete,
  onBackToElements,
}) {
  const [activeTab, setActiveTab] = useState("content");

  const widgetDef = useMemo(() => {
    if (selectedType !== "widget" || !selectedNode?.type) return null;
    return WIDGET_REGISTRY[selectedNode.type] || null;
  }, [selectedType, selectedNode?.type]);

  const columnPresets = useMemo(() => normalizePresets(COLUMN_PRESETS), []);

  if (!selectedNode || !selectedType) {
    return (
      <div className="flex h-full flex-col items-center justify-center bg-[#1e2128] px-6 text-center text-slate-400">
        <i className="fa-solid fa-arrow-pointer mb-3 text-2xl text-slate-600" />
        <p className="text-xs font-semibold text-slate-200">No Element Selected</p>
        <p className="mt-1 text-[11px] text-slate-500">
          Click any section, column, or widget on the canvas to inspect and customize it.
        </p>
        {onBackToElements && (
          <button
            type="button"
            onClick={onBackToElements}
            className="mt-4 rounded-md bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-500"
          >
            Browse Elements
          </button>
        )}
      </div>
    );
  }

  const settings = selectedNode.settings || {};
  const styles = selectedNode.styles || {};

  const updateSettings = (patch) => {
    onUpdateNode?.(selectedNode.id, selectedType, {
      settings: { ...settings, ...patch },
    });
  };

  const updateStyles = (patch) => {
    onUpdateNode?.(selectedNode.id, selectedType, {
      styles: { ...styles, ...patch },
    });
  };

  const headerTitle =
    selectedType === "section"
      ? "Edit Section"
      : selectedType === "column"
      ? "Edit Column"
      : `Edit ${widgetDef?.name || widgetDef?.label || selectedNode.type || "Widget"}`;

  const visibility = styles.visibility || {};
  const toggleVisibility = (visKey) => {
    updateStyles({
      visibility: {
        ...visibility,
        [visKey]: !visibility[visKey],
      },
    });
  };

  const tabs = [
    { id: "content", label: "Content", icon: "fa-solid fa-sliders" },
    { id: "style", label: "Style", icon: "fa-solid fa-paintbrush" },
    { id: "advanced", label: "Advanced", icon: "fa-solid fa-gear" },
  ];

  return (
    <div className="flex h-full flex-col bg-[#1e2128] text-slate-200">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#2d313d] px-3 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          {onBackToElements && (
            <button
              type="button"
              onClick={onBackToElements}
              title="Back to Elements"
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-slate-400 hover:bg-[#2c303b] hover:text-white"
            >
              <i className="fa-solid fa-grip text-xs" />
            </button>
          )}
          <span className="truncate text-xs font-bold text-white">{headerTitle}</span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onDuplicate?.(selectedNode.id, selectedType)}
            title="Duplicate"
            className="rounded p-1.5 text-[11px] text-slate-400 hover:bg-[#2c303b] hover:text-white"
          >
            <i className="fa-regular fa-copy" />
          </button>
          <button
            type="button"
            onClick={() => onDelete?.(selectedNode.id, selectedType)}
            title="Delete"
            className="rounded p-1.5 text-[11px] text-rose-400 hover:bg-rose-500/15"
          >
            <i className="fa-solid fa-trash" />
          </button>
        </div>
      </div>

      {/* 3 Elementor Tabs */}
      <div className="grid grid-cols-3 border-b border-[#2d313d] bg-[#16181e]">
        {tabs.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex flex-col items-center justify-center gap-1 border-b-2 py-2 text-[10px] font-semibold uppercase tracking-wider transition-colors ${
                active
                  ? "border-indigo-500 bg-[#1e2128] text-indigo-300"
                  : "border-transparent text-slate-400 hover:text-slate-200"
              }`}
            >
              <i className={`${tab.icon} text-xs`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto">
        {activeTab === "content" && (
          <>
            {selectedType === "widget" && (
              <ControlSection title="Widget Content" icon="fa-solid fa-cube">
                {!widgetDef?.controls || widgetDef.controls.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    This widget uses global defaults. Customize styling in the Style tab.
                  </p>
                ) : (
                  <div className="space-y-3">
                    {widgetDef.controls.map((ctrl) => {
                      const key = ctrl.key || ctrl.name;
                      return (
                        <DynamicWidgetControl
                          key={key}
                          control={ctrl}
                          value={settings[key]}
                          allSettings={settings}
                          onChange={(k, v) => updateSettings({ [k]: v })}
                        />
                      );
                    })}
                  </div>
                )}
              </ControlSection>
            )}

            {selectedType === "section" && (
              <>
                <ControlSection title="Column Structure" icon="fa-solid fa-table-columns">
                  <div className="grid grid-cols-4 gap-1.5">
                    {columnPresets.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        title={preset.label}
                        onClick={() =>
                          onApplyColumnPreset?.(selectedNode.id, preset.widths)
                        }
                        className="flex h-8 items-center gap-0.5 rounded border border-[#353945] bg-[#16181e] p-1 transition-colors hover:border-indigo-500 hover:bg-[#262932]"
                      >
                        {preset.widths.map((w, i) => (
                          <span
                            key={i}
                            style={{ width: `${w}%` }}
                            className="h-full rounded-[2px] bg-slate-500/70"
                          />
                        ))}
                      </button>
                    ))}
                  </div>
                </ControlSection>

                <ControlSection title="Section Layout" icon="fa-solid fa-arrows-left-right">
                  <div className="space-y-1">
                    <label className="block text-[11px] font-medium text-slate-300">
                      Content Width
                    </label>
                    <select
                      value={settings.layout || "contained"}
                      onChange={(e) => updateSettings({ layout: e.target.value })}
                      className={DARK_SELECT_CLS}
                    >
                      <option value="contained">Boxed (Contained)</option>
                      <option value="full_width">Full Width</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-medium text-slate-300">Column Gap</span>
                      <span className="font-mono text-slate-400">
                        {parseSizeValue(settings.gap || "24px") || 24}px
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="64"
                      step="4"
                      value={Number(parseSizeValue(settings.gap || "24px") || 24)}
                      onChange={(e) => updateSettings({ gap: `${e.target.value}px` })}
                      className="w-full accent-indigo-500"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="block text-[11px] font-medium text-slate-300">
                      Height
                    </label>
                    <select
                      value={settings.heightMode || "default"}
                      onChange={(e) => {
                        const mode = e.target.value;
                        updateSettings({
                          heightMode: mode,
                          minHeight:
                            mode === "fit"
                              ? "100vh"
                              : mode === "custom"
                              ? settings.minHeight || "420px"
                              : "",
                        });
                      }}
                      className={DARK_SELECT_CLS}
                    >
                      <option value="default">Default (Auto)</option>
                      <option value="fit">Fit to Screen (100vh)</option>
                      <option value="custom">Min Height</option>
                    </select>
                  </div>

                  {settings.heightMode === "custom" && (
                    <div className="space-y-1">
                      <label className="block text-[11px] font-medium text-slate-300">
                        Min Height (px)
                      </label>
                      <input
                        type="number"
                        min="80"
                        value={parseSizeValue(settings.minHeight || "420px")}
                        onChange={(e) =>
                          updateSettings({
                            minHeight: e.target.value ? `${e.target.value}px` : "",
                          })
                        }
                        className={DARK_INPUT_CLS}
                      />
                    </div>
                  )}

                  <div className="space-y-1">
                    <label className="block text-[11px] font-medium text-slate-300">
                      Vertical Align
                    </label>
                    <select
                      value={settings.verticalAlign || "top"}
                      onChange={(e) => updateSettings({ verticalAlign: e.target.value })}
                      className={DARK_SELECT_CLS}
                    >
                      <option value="top">Top</option>
                      <option value="center">Middle</option>
                      <option value="bottom">Bottom</option>
                      <option value="stretch">Stretch</option>
                    </select>
                  </div>
                </ControlSection>
              </>
            )}

            {selectedType === "column" && (
              <ControlSection title="Column Layout" icon="fa-solid fa-table-columns">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-medium text-slate-300">Column Width (%)</span>
                    <span className="font-mono text-slate-400">
                      {Math.round(selectedNode.width ?? 100)}%
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min="10"
                      max="100"
                      value={Math.round(selectedNode.width ?? 100)}
                      onChange={(e) =>
                        onUpdateNode?.(selectedNode.id, "column", {
                          width: Number(e.target.value),
                        })
                      }
                      className="flex-1 accent-indigo-500"
                    />
                    <input
                      type="number"
                      min="10"
                      max="100"
                      value={Math.round(selectedNode.width ?? 100)}
                      onChange={(e) =>
                        onUpdateNode?.(selectedNode.id, "column", {
                          width: Math.max(10, Math.min(100, Number(e.target.value) || 10)),
                        })
                      }
                      className="w-16 rounded border border-[#353945] bg-[#16181e] px-2 py-1 text-center text-xs text-slate-100"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-slate-300">
                    Vertical Alignment
                  </label>
                  <select
                    value={settings.verticalAlign || "flex-start"}
                    onChange={(e) => updateSettings({ verticalAlign: e.target.value })}
                    className={DARK_SELECT_CLS}
                  >
                    <option value="flex-start">Top</option>
                    <option value="center">Middle</option>
                    <option value="flex-end">Bottom</option>
                    <option value="stretch">Stretch</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-slate-300">
                    Horizontal Alignment
                  </label>
                  <select
                    value={settings.horizontalAlign || "stretch"}
                    onChange={(e) => updateSettings({ horizontalAlign: e.target.value })}
                    className={DARK_SELECT_CLS}
                  >
                    <option value="stretch">Default (Stretch)</option>
                    <option value="flex-start">Start</option>
                    <option value="center">Center</option>
                    <option value="flex-end">End</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-slate-300">
                    Widgets Space (px)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="100"
                    value={parseSizeValue(settings.widgetGap || "16px")}
                    onChange={(e) =>
                      updateSettings({
                        widgetGap: e.target.value === "" ? "" : `${e.target.value}px`,
                      })
                    }
                    className={DARK_INPUT_CLS}
                  />
                </div>
              </ControlSection>
            )}
          </>
        )}

        {activeTab === "style" && (
          <>
            <BackgroundControl styles={styles} onChange={updateStyles} />
            <TypographyControl
              styles={styles}
              onChange={updateStyles}
              device={device}
              onDeviceChange={onDeviceChange}
            />
            <BorderShadowControl styles={styles} onChange={updateStyles} />
            {selectedType === "section" && (
              <ShapeDividerControl settings={settings} onChange={updateSettings} />
            )}
          </>
        )}

        {activeTab === "advanced" && (
          <>
            <ControlSection title="Spacing (Margin & Padding)" icon="fa-solid fa-expand">
              <BoxModelControl
                label="Margin"
                prefix="margin"
                styles={styles}
                onChange={updateStyles}
                device={device}
                onDeviceChange={onDeviceChange}
              />
              <div className="border-t border-[#2d313d] pt-3">
                <BoxModelControl
                  label="Padding"
                  prefix="padding"
                  styles={styles}
                  onChange={updateStyles}
                  device={device}
                  onDeviceChange={onDeviceChange}
                />
              </div>
            </ControlSection>

            <ControlSection title="Attributes & Motion" icon="fa-solid fa-bolt">
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-slate-300">
                    Z-Index
                  </label>
                  <input
                    type="number"
                    value={styles.zIndex ?? ""}
                    placeholder="auto"
                    onChange={(e) =>
                      updateStyles({
                        zIndex: e.target.value === "" ? "" : Number(e.target.value),
                      })
                    }
                    className={DARK_INPUT_CLS}
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-[11px] font-medium text-slate-300">
                    CSS ID / Anchor
                  </label>
                  <input
                    type="text"
                    value={settings.anchor || settings.cssId || ""}
                    placeholder="e.g. admissions"
                    onChange={(e) =>
                      updateSettings({ anchor: e.target.value, cssId: e.target.value })
                    }
                    className={DARK_INPUT_CLS}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-slate-300">
                  CSS Classes
                </label>
                <input
                  type="text"
                  value={settings.cssClasses || ""}
                  placeholder="custom-class another-class"
                  onChange={(e) => updateSettings({ cssClasses: e.target.value })}
                  className={DARK_INPUT_CLS}
                />
              </div>

              <div className="space-y-1">
                <label className="block text-[11px] font-medium text-slate-300">
                  Entrance Animation
                </label>
                <select
                  value={styles.animation || ""}
                  onChange={(e) => updateStyles({ animation: e.target.value })}
                  className={DARK_SELECT_CLS}
                >
                  {ENTRANCE_ANIMATIONS.map((anim) => (
                    <option key={anim.label} value={anim.value}>
                      {anim.label}
                    </option>
                  ))}
                </select>
              </div>
            </ControlSection>

            <ControlSection title="Responsive Visibility" icon="fa-regular fa-eye">
              {[
                { key: "hideDesktop", label: "Hide on Desktop", icon: "fa-desktop" },
                { key: "hideTablet", label: "Hide on Tablet", icon: "fa-tablet-screen-button" },
                { key: "hideMobile", label: "Hide on Mobile", icon: "fa-mobile-screen-button" },
              ].map((item) => (
                <label
                  key={item.key}
                  className="flex cursor-pointer items-center justify-between py-1"
                >
                  <span className="flex items-center gap-2 text-[11px] text-slate-300">
                    <i className={`fa-solid ${item.icon} w-4 text-slate-400`} />
                    <span>{item.label}</span>
                  </span>
                  <input
                    type="checkbox"
                    checked={Boolean(visibility[item.key])}
                    onChange={() => toggleVisibility(item.key)}
                    className="h-3.5 w-3.5 accent-indigo-500"
                  />
                </label>
              ))}
            </ControlSection>

            <CustomCssControl
              value={styles.customCss || settings.customCss || ""}
              onChange={(val) => updateStyles({ customCss: val })}
            />
          </>
        )}
      </div>
    </div>
  );
}

export default InspectorPanel;
