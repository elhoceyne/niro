import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { Layers, Plus, Scissors, Sparkles, Trash2 } from "lucide-react";
import { useAmphitheaterMutation } from "@/hooks/useAmphitheaters.js";
import { ActionButton, FieldError, FormErrorBanner, SafeBoundary } from "@/Components/Resilience";
import { StatusBadge } from "@/Components/UI/Primitives";
import { validateSchema } from "@/utils/validation.js";
import {
  buildLegacySectionsFromLayout,
  countLayoutSeats,
  createTemplateLayout,
  ELEMENT_TYPES,
  normalizeVenueLayout,
  TIER_OPTIONS,
  VENUE_TYPES,
} from "./venueLayoutUtils";
import { VenueSeatMap } from "./VenueSeatMap";

const inputCls =
  "w-full rounded-xl border border-md-outline-variant bg-md-surface-lowest px-3 py-2 text-sm text-foreground placeholder:text-placeholder transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";

const smallInputCls =
  "w-full rounded-lg border border-md-outline-variant bg-md-surface-lowest px-2.5 py-1.5 text-xs text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20";

function buildAmphiSchema(t) {
  const req = (field) =>
    z
      .string({ error: t("valFieldRequired", { field }) })
      .trim()
      .min(1, t("valFieldRequired", { field }));

  return z.object({
    name: req(t("colName")),
    location: req(t("location")),
  });
}

function getVenueTypeLabel(type, t) {
  switch (type) {
    case "classroom_2d":
      return t("venueTypeClassroom2d", { defaultValue: "2D Classroom" });
    case "lecture_hall":
      return t("venueTypeLectureHall", { defaultValue: "Lecture Hall" });
    case "multi_level_theater":
      return t("venueTypeMultiLevel", { defaultValue: "Multi-Level Amphitheater" });
    case "custom":
      return t("venueTypeCustom", { defaultValue: "Custom Blueprint" });
    default:
      return t("venueTypeAmphitheater", { defaultValue: "Angled Amphitheater" });
  }
}

export function AmphiForm({ hide, data, action }) {
  const { t } = useTranslation();
  const amphiSchema = useMemo(() => buildAmphiSchema(t), [t]);

  const [name, setName] = useState("");
  const [location, setLocation] = useState("");
  const [venueType, setVenueType] = useState("amphitheater");
  const [layout, setLayout] = useState(() => createTemplateLayout("amphitheater"));
  const [activeLevelId, setActiveLevelId] = useState("main");
  const [selectedEntity, setSelectedEntity] = useState(null);
  const [paintDisabledMode, setPaintDisabledMode] = useState(false);
  const [newElementType, setNewElementType] = useState("entrance");
  const [clientErrors, setClientErrors] = useState({});
  const [clientBanner, setClientBanner] = useState("");

  const { dispatch, isPending, error: serverError, fieldErrors: serverFieldErrors } =
    useAmphitheaterMutation(action, data, hide);

  useEffect(() => {
    if (action === "edit" && data) {
      const normalized = normalizeVenueLayout(data);
      setName(data.name ?? "");
      setLocation(data.location ?? "");
      setVenueType(data.venue_type || normalized.venueType || "amphitheater");
      setLayout(normalized);
      const firstLvl = normalized.levels[0];
      setActiveLevelId(firstLvl?.id || "main");
      if (firstLvl?.blocks?.[0]) {
        setSelectedEntity({ kind: "block", levelId: firstLvl.id, id: firstLvl.blocks[0].id });
      }
    } else if (action === "add") {
      const initial = createTemplateLayout("multi_level_theater");
      setName("");
      setLocation("");
      setVenueType("multi_level_theater");
      setLayout(initial);
      setActiveLevelId(initial.levels[0].id);
      setSelectedEntity({
        kind: "block",
        levelId: initial.levels[0].id,
        id: initial.levels[0].blocks[0].id,
      });
    }
  }, [action, data]);

  const activeLevel = useMemo(
    () => layout.levels.find((l) => l.id === activeLevelId) || layout.levels[0],
    [layout.levels, activeLevelId]
  );

  const totalSeats = useMemo(() => countLayoutSeats(layout), [layout]);

  const clearFieldError = (field) => {
    if (clientErrors[field]) {
      setClientErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (clientBanner) setClientBanner("");
  };

  const applyTemplate = (tplKey) => {
    const next = createTemplateLayout(tplKey);
    setVenueType(tplKey);
    setLayout(next);
    const firstLvl = next.levels[0];
    setActiveLevelId(firstLvl.id);
    setSelectedEntity(
      firstLvl?.blocks?.[0]
        ? { kind: "block", levelId: firstLvl.id, id: firstLvl.blocks[0].id }
        : null
    );
  };

  const updateActiveLevel = (updater) => {
    setLayout((prev) => ({
      ...prev,
      levels: prev.levels.map((lvl) =>
        lvl.id === activeLevel.id ? updater(lvl) : lvl
      ),
    }));
  };

  const handleMoveEntity = ({ kind, levelId, id, x, y }) => {
    setLayout((prev) => ({
      ...prev,
      levels: prev.levels.map((lvl) => {
        if (lvl.id !== levelId) return lvl;
        if (kind === "stage" && lvl.stage) {
          return { ...lvl, stage: { ...lvl.stage, x, y } };
        }
        if (kind === "block") {
          return {
            ...lvl,
            blocks: lvl.blocks.map((b) => (b.id === id ? { ...b, x, y } : b)),
          };
        }
        if (kind === "element") {
          return {
            ...lvl,
            elements: (lvl.elements || []).map((el) => (el.id === id ? { ...el, x, y } : el)),
          };
        }
        return lvl;
      }),
    }));
  };

  const handleToggleSeatDisabled = (levelId, blockId, localCoordKey) => {
    setLayout((prev) => ({
      ...prev,
      levels: prev.levels.map((lvl) => {
        if (lvl.id !== levelId) return lvl;
        return {
          ...lvl,
          blocks: lvl.blocks.map((b) => {
            if (b.id !== blockId) return b;
            const set = new Set(b.disabledSeats || []);
            if (set.has(localCoordKey)) set.delete(localCoordKey);
            else set.add(localCoordKey);
            return { ...b, disabledSeats: Array.from(set) };
          }),
        };
      }),
    }));
  };

  const addLevel = () => {
    const idx = layout.levels.length;
    const newId = `level-${Date.now()}`;
    const newLvl = {
      id: newId,
      name: idx === 1 ? "Balcony Level 2" : `Level ${idx + 1}`,
      elevation: idx,
      stage: activeLevel?.stage
        ? { ...activeLevel.stage, label: "Stage View (Below)" }
        : { x: 310, y: 36, width: 340, height: 60, shape: "curved", label: "Stage", rotation: 0 },
      blocks: [
        {
          id: `blk-${Date.now()}`,
          name: idx === 1 ? "Balcony Center" : `Level ${idx + 1} Block`,
          code: `L${idx + 1}`,
          tier: idx > 0 ? "balcony" : "standard",
          color: "#7C3AED",
          x: 320,
          y: 180,
          rows: 3,
          cols: 8,
          seatGap: 36,
          rowGap: 36,
          rotation: 0,
          curve: 16,
          rowStart: 1,
          disabledSeats: [],
        },
      ],
      elements: [],
    };
    setLayout((prev) => ({
      ...prev,
      venueType: prev.levels.length >= 1 ? "multi_level_theater" : prev.venueType,
      levels: [...prev.levels, newLvl],
    }));
    setVenueType("multi_level_theater");
    setActiveLevelId(newId);
    setSelectedEntity({ kind: "block", levelId: newId, id: newLvl.blocks[0].id });
  };

  const removeActiveLevel = () => {
    if (layout.levels.length <= 1) return;
    const remaining = layout.levels.filter((l) => l.id !== activeLevel.id);
    setLayout((prev) => ({ ...prev, levels: remaining }));
    setActiveLevelId(remaining[0].id);
    setSelectedEntity(
      remaining[0]?.blocks?.[0]
        ? { kind: "block", levelId: remaining[0].id, id: remaining[0].blocks[0].id }
        : null
    );
  };

  const addBlock = () => {
    const count = (activeLevel?.blocks?.length || 0) + 1;
    const blockId = `blk-${Date.now()}`;
    const newBlock = {
      id: blockId,
      name: `Section ${count}`,
      code: `S${count}`,
      tier: "standard",
      color: "#2563EB",
      x: Math.min(680, 120 + (count - 1) * 140),
      y: 185,
      rows: 4,
      cols: 5,
      seatGap: 36,
      rowGap: 36,
      rotation: 0,
      curve: 0,
      rowStart: 1,
      disabledSeats: [],
    };
    updateActiveLevel((lvl) => ({ ...lvl, blocks: [...lvl.blocks, newBlock] }));
    setSelectedEntity({ kind: "block", levelId: activeLevel.id, id: blockId });
  };

  const addElement = () => {
    const elId = `el-${Date.now()}`;
    const spec = ELEMENT_TYPES.find((e) => e.value === newElementType) || ELEMENT_TYPES[0];
    const newEl = {
      id: elId,
      type: spec.value,
      label: t(spec.labelKey, { defaultValue: spec.defaultLabel }),
      x: 420,
      y: 470,
      width: 110,
      height: 30,
      rotation: 0,
    };
    updateActiveLevel((lvl) => ({ ...lvl, elements: [...(lvl.elements || []), newEl] }));
    setSelectedEntity({ kind: "element", levelId: activeLevel.id, id: elId });
  };

  const selectedBlock =
    selectedEntity?.kind === "block"
      ? activeLevel?.blocks?.find((b) => b.id === selectedEntity.id) || null
      : null;

  const selectedStage = selectedEntity?.kind === "stage" ? activeLevel?.stage || null : null;

  const selectedEl =
    selectedEntity?.kind === "element"
      ? (activeLevel?.elements || []).find((e) => e.id === selectedEntity.id) || null
      : null;

  const updateSelectedBlock = (patch) => {
    if (!selectedBlock) return;
    updateActiveLevel((lvl) => ({
      ...lvl,
      blocks: lvl.blocks.map((b) => (b.id === selectedBlock.id ? { ...b, ...patch } : b)),
    }));
  };

  const removeSelectedBlock = () => {
    if (!selectedBlock || activeLevel.blocks.length <= 1) return;
    updateActiveLevel((lvl) => ({
      ...lvl,
      blocks: lvl.blocks.filter((b) => b.id !== selectedBlock.id),
    }));
    setSelectedEntity(null);
  };

  const updateSelectedStage = (patch) => {
    if (!activeLevel?.stage) return;
    updateActiveLevel((lvl) => ({
      ...lvl,
      stage: { ...lvl.stage, ...patch },
    }));
  };

  const updateSelectedEl = (patch) => {
    if (!selectedEl) return;
    updateActiveLevel((lvl) => ({
      ...lvl,
      elements: (lvl.elements || []).map((el) =>
        el.id === selectedEl.id ? { ...el, ...patch } : el
      ),
    }));
  };

  const removeSelectedEl = () => {
    if (!selectedEl) return;
    updateActiveLevel((lvl) => ({
      ...lvl,
      elements: (lvl.elements || []).filter((el) => el.id !== selectedEl.id),
    }));
    setSelectedEntity(null);
  };

  const hasClientErrors = Object.keys(clientErrors).length > 0;
  const fieldErrors = hasClientErrors ? clientErrors : serverFieldErrors ?? {};
  const bannerError = clientBanner || (!hasClientErrors ? serverError : "");

  const handleSubmit = async (event) => {
    event.preventDefault();
    const validation = validateSchema(amphiSchema, { name, location });
    if (!validation.success) {
      setClientErrors(validation.fieldErrors);
      setClientBanner(validation.message);
      return;
    }

    if (totalSeats <= 0) {
      setClientBanner(t("amphiSelectSectionMin", { defaultValue: "Add at least one active seat." }));
      return;
    }

    const firstLvlBlocks = layout.levels[0]?.blocks || [];
    const maxRows = Math.max(1, ...firstLvlBlocks.map((b) => Number(b.rows) || 1));
    const sumCols = Math.max(1, firstLvlBlocks.reduce((s, b) => s + (Number(b.cols) || 1), 0));
    const payloadLayout = { ...layout, venueType };

    setClientErrors({});
    setClientBanner("");
    await dispatch({
      name: validation.data.name,
      location: validation.data.location,
      venue_type: venueType,
      capacity: totalSeats,
      nb_rows: maxRows,
      nb_columns: sumCols,
      layout_json: payloadLayout,
      sections: buildLegacySectionsFromLayout(payloadLayout),
    });
  };

  return (
    <SafeBoundary>
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <FormErrorBanner message={bannerError} />

        {/* Top Venue Info & Template Presets */}
        <div className="grid grid-cols-1 gap-3 rounded-2xl border border-md-outline-variant bg-md-surface-low p-3.5 md:grid-cols-12 md:items-end">
          <div className="md:col-span-3">
            <label htmlFor="amphi-name" className="mb-1 block text-xs font-medium text-foreground">
              {t("colName")}
            </label>
            <input
              id="amphi-name"
              data-label="amphi-name-input"
              type="text"
              placeholder={t("amphiNamePlaceholder")}
              className={inputCls}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                clearFieldError("name");
              }}
            />
            <FieldError error={fieldErrors.name} />
          </div>

          <div className="md:col-span-3">
            <label htmlFor="amphi-location" className="mb-1 block text-xs font-medium text-foreground">
              {t("location")}
            </label>
            <input
              id="amphi-location"
              data-label="amphi-location-input"
              type="text"
              placeholder={t("locationPlaceholder")}
              className={inputCls}
              value={location}
              onChange={(e) => {
                setLocation(e.target.value);
                clearFieldError("location");
              }}
            />
            <FieldError error={fieldErrors.location} />
          </div>

          <div className="md:col-span-3">
            <label htmlFor="amphi-venue-type" className="mb-1 block text-xs font-medium text-foreground">
              {t("venueTemplateLabel", { defaultValue: "Venue Type & Preset" })}
            </label>
            <select
              id="amphi-venue-type"
              data-label="amphi-venue-type"
              value={venueType}
              onChange={(e) => applyTemplate(e.target.value)}
              className={inputCls}
            >
              {VENUE_TYPES.map((vt) => (
                <option key={vt} value={vt}>
                  {getVenueTypeLabel(vt, t)}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 md:col-span-3">
            <StatusBadge tone="primary">
              <span className="font-mono-num">
                {t("venueActiveSeatsCount", { defaultValue: "{{count}} seats", count: totalSeats })}
              </span>
            </StatusBadge>
            <StatusBadge tone="neutral">
              <span className="font-mono-num">
                {layout.levels.length} {t("venueLevelsShort", { defaultValue: "lvl" })}
              </span>
            </StatusBadge>
          </div>
        </div>

        {/* Studio Split: Blueprint Canvas (8 cols) + Inspector Sidebar (4 cols) */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
          <div className="lg:col-span-8">
            <VenueSeatMap
              layout={layout}
              mode="build"
              activeLevelId={activeLevel?.id}
              onActiveLevelChange={(lvlId) => {
                setActiveLevelId(lvlId);
                const nextLvl = layout.levels.find((l) => l.id === lvlId);
                setSelectedEntity(
                  nextLvl?.blocks?.[0]
                    ? { kind: "block", levelId: lvlId, id: nextLvl.blocks[0].id }
                    : null
                );
              }}
              selectedEntity={selectedEntity}
              onSelectEntity={setSelectedEntity}
              onMoveEntity={handleMoveEntity}
              paintDisabledMode={paintDisabledMode}
              onToggleSeatDisabled={handleToggleSeatDisabled}
            />
          </div>

          <aside className="flex flex-col gap-3 rounded-[22px] border border-md-outline-variant bg-md-surface-low p-3.5 lg:col-span-4">
            {/* Level & Palette Controls */}
            <div className="space-y-2 border-b border-md-outline-variant pb-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-foreground">
                  {t("venueStudioControls", { defaultValue: "Studio Tools" })}
                </span>
                <ActionButton
                  type="button"
                  size="xs"
                  variant={paintDisabledMode ? "warning" : "secondary"}
                  onClick={() => setPaintDisabledMode((p) => !p)}
                  dataLabel="venue-toggle-aisle-mode"
                >
                  <Scissors className="h-3 w-3" aria-hidden="true" />
                  <span>
                    {paintDisabledMode
                      ? t("venueExitAisleMode", { defaultValue: "Done Aisles" })
                      : t("venueCarveAisles", { defaultValue: "Carve Aisles" })}
                  </span>
                </ActionButton>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <ActionButton type="button" size="xs" variant="secondary" onClick={addLevel} dataLabel="venue-add-level">
                  <Layers className="h-3 w-3" aria-hidden="true" />
                  <span>{t("venueAddLevel", { defaultValue: "+ Level / Balcony" })}</span>
                </ActionButton>
                <ActionButton type="button" size="xs" variant="secondary" onClick={addBlock} dataLabel="venue-add-block">
                  <Plus className="h-3 w-3" aria-hidden="true" />
                  <span>{t("venueAddBlock", { defaultValue: "+ Seat Block" })}</span>
                </ActionButton>
              </div>

              <div className="flex items-center gap-1.5">
                <select
                  value={newElementType}
                  onChange={(e) => setNewElementType(e.target.value)}
                  className={smallInputCls}
                >
                  {ELEMENT_TYPES.map((el) => (
                    <option key={el.value} value={el.value}>
                      {t(el.labelKey, { defaultValue: el.defaultLabel })}
                    </option>
                  ))}
                </select>
                <ActionButton type="button" size="xs" variant="secondary" onClick={addElement} className="shrink-0">
                  <Plus className="h-3 w-3" aria-hidden="true" />
                  <span>{t("add")}</span>
                </ActionButton>
              </div>
            </div>

            {/* Active Level Name & Delete */}
            {activeLevel ? (
              <div className="flex items-end gap-2 border-b border-md-outline-variant pb-3">
                <div className="min-w-0 flex-1">
                  <label className="mb-1 block text-[11px] font-medium text-muted">
                    {t("venueActiveLevelName", { defaultValue: "Active Level Name" })}
                  </label>
                  <input
                    type="text"
                    value={activeLevel.name}
                    onChange={(e) => updateActiveLevel((lvl) => ({ ...lvl, name: e.target.value }))}
                    className={smallInputCls}
                  />
                </div>
                {layout.levels.length > 1 ? (
                  <ActionButton
                    type="button"
                    size="icon-sm"
                    variant="danger-subtle"
                    aria-label={t("venueRemoveLevel", { defaultValue: "Remove active level" })}
                    tooltip={t("venueRemoveLevel", { defaultValue: "Remove active level" })}
                    onClick={removeActiveLevel}
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </ActionButton>
                ) : null}
              </div>
            ) : null}

            {/* Selected Entity Inspector */}
            {selectedBlock ? (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-foreground">
                    <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                    <span>{t("venueBlockInspector", { defaultValue: "Section Properties" })}</span>
                  </span>
                  {activeLevel.blocks.length > 1 ? (
                    <ActionButton
                      type="button"
                      size="icon-sm"
                      variant="danger-subtle"
                      aria-label={t("venueRemoveBlock", { defaultValue: "Remove selected block" })}
                      tooltip={t("venueRemoveBlock", { defaultValue: "Remove selected block" })}
                      onClick={removeSelectedBlock}
                    >
                      <Trash2 className="h-3 w-3" aria-hidden="true" />
                    </ActionButton>
                  ) : null}
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2">
                    <label className="mb-0.5 block text-[11px] text-muted">{t("colName")}</label>
                    <input
                      type="text"
                      value={selectedBlock.name}
                      onChange={(e) => updateSelectedBlock({ name: e.target.value })}
                      className={smallInputCls}
                    />
                  </div>
                  <div>
                    <label className="mb-0.5 block text-[11px] text-muted">{t("venueBlockCode", { defaultValue: "Code" })}</label>
                    <input
                      type="text"
                      maxLength={5}
                      value={selectedBlock.code}
                      onChange={(e) => updateSelectedBlock({ code: e.target.value })}
                      className={smallInputCls}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2">
                    <label className="mb-0.5 block text-[11px] text-muted">{t("venueTierLabel", { defaultValue: "Tier" })}</label>
                    <select
                      value={selectedBlock.tier}
                      onChange={(e) => {
                        const chosen = TIER_OPTIONS.find((x) => x.value === e.target.value);
                        updateSelectedBlock({
                          tier: e.target.value,
                          color: chosen ? chosen.color : selectedBlock.color,
                        });
                      }}
                      className={smallInputCls}
                    >
                      {TIER_OPTIONS.map((tier) => (
                        <option key={tier.value} value={tier.value}>
                          {t(tier.labelKey, { defaultValue: tier.defaultLabel })}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-0.5 block text-[11px] text-muted">{t("color", { defaultValue: "Color" })}</label>
                    <input
                      type="color"
                      value={selectedBlock.color}
                      onChange={(e) => updateSelectedBlock({ color: e.target.value })}
                      className="h-8 w-full cursor-pointer rounded-lg border border-md-outline-variant bg-md-surface-lowest p-0.5"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="mb-0.5 block text-[11px] text-muted">{t("rows")}</label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={selectedBlock.rows}
                      onChange={(e) => updateSelectedBlock({ rows: Math.max(1, Math.min(20, Number(e.target.value) || 1)) })}
                      className={`${smallInputCls} font-mono-num`}
                    />
                  </div>
                  <div>
                    <label className="mb-0.5 block text-[11px] text-muted">{t("columns")}</label>
                    <input
                      type="number"
                      min={1}
                      max={24}
                      value={selectedBlock.cols}
                      onChange={(e) => updateSelectedBlock({ cols: Math.max(1, Math.min(24, Number(e.target.value) || 1)) })}
                      className={`${smallInputCls} font-mono-num`}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-[11px] text-muted">
                    <span>{t("venueRotationDeg", { defaultValue: "Rotation Angle" })}</span>
                    <span className="font-mono-num font-semibold text-foreground">{selectedBlock.rotation}°</span>
                  </div>
                  <input
                    type="range"
                    min={-90}
                    max={90}
                    step={2}
                    value={selectedBlock.rotation}
                    onChange={(e) => updateSelectedBlock({ rotation: Number(e.target.value) })}
                    className="w-full accent-primary"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-[11px] text-muted">
                    <span>{t("venueCurveArc", { defaultValue: "Curved Amphitheater Arc" })}</span>
                    <span className="font-mono-num font-semibold text-foreground">{selectedBlock.curve}</span>
                  </div>
                  <input
                    type="range"
                    min={-25}
                    max={45}
                    step={2}
                    value={selectedBlock.curve}
                    onChange={(e) => updateSelectedBlock({ curve: Number(e.target.value) })}
                    className="w-full accent-primary"
                  />
                </div>
              </div>
            ) : selectedStage ? (
              <div className="space-y-2.5">
                <span className="block text-xs font-semibold text-foreground">
                  {t("venueStageInspector", { defaultValue: "Stage Properties" })}
                </span>
                <div>
                  <label className="mb-0.5 block text-[11px] text-muted">{t("colName")}</label>
                  <input
                    type="text"
                    value={selectedStage.label}
                    onChange={(e) => updateSelectedStage({ label: e.target.value })}
                    className={smallInputCls}
                  />
                </div>
                <div>
                  <label className="mb-0.5 block text-[11px] text-muted">{t("venueStageShape", { defaultValue: "Stage Shape" })}</label>
                  <select
                    value={selectedStage.shape}
                    onChange={(e) => updateSelectedStage({ shape: e.target.value })}
                    className={smallInputCls}
                  >
                    <option value="curved">{t("venueShapeCurved", { defaultValue: "Curved Stage" })}</option>
                    <option value="rect">{t("venueShapeRect", { defaultValue: "Rectangular / Board" })}</option>
                    <option value="thrust">{t("venueShapeThrust", { defaultValue: "Thrust Stage" })}</option>
                  </select>
                </div>
                <div>
                  <div className="flex justify-between text-[11px] text-muted">
                    <span>{t("venueRotationDeg", { defaultValue: "Rotation Angle" })}</span>
                    <span className="font-mono-num font-semibold text-foreground">{selectedStage.rotation || 0}°</span>
                  </div>
                  <input
                    type="range"
                    min={-45}
                    max={45}
                    step={2}
                    value={selectedStage.rotation || 0}
                    onChange={(e) => updateSelectedStage({ rotation: Number(e.target.value) })}
                    className="w-full accent-primary"
                  />
                </div>
              </div>
            ) : selectedEl ? (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-foreground">
                    {t("venueElementInspector", { defaultValue: "Venue Element" })}
                  </span>
                  <ActionButton
                    type="button"
                    size="icon-sm"
                    variant="danger-subtle"
                    aria-label={t("venueRemoveElement", { defaultValue: "Remove venue element" })}
                    tooltip={t("venueRemoveElement", { defaultValue: "Remove venue element" })}
                    onClick={removeSelectedEl}
                  >
                    <Trash2 className="h-3 w-3" aria-hidden="true" />
                  </ActionButton>
                </div>
                <div>
                  <label className="mb-0.5 block text-[11px] text-muted">{t("colName")}</label>
                  <input
                    type="text"
                    value={selectedEl.label}
                    onChange={(e) => updateSelectedEl({ label: e.target.value })}
                    className={smallInputCls}
                  />
                </div>
                <div>
                  <div className="flex justify-between text-[11px] text-muted">
                    <span>{t("venueRotationDeg", { defaultValue: "Rotation Angle" })}</span>
                    <span className="font-mono-num font-semibold text-foreground">{selectedEl.rotation || 0}°</span>
                  </div>
                  <input
                    type="range"
                    min={-90}
                    max={90}
                    step={5}
                    value={selectedEl.rotation || 0}
                    onChange={(e) => updateSelectedEl({ rotation: Number(e.target.value) })}
                    className="w-full accent-primary"
                  />
                </div>
              </div>
            ) : (
              <p className="py-3 text-center text-xs text-muted">
                {t("venueSelectBlockHint", { defaultValue: "Click any seating block, stage, or element on the canvas to edit its properties." })}
              </p>
            )}

            <div className="border-t border-md-outline-variant pt-3">
              <ActionButton
                type="submit"
                size="md"
                loading={isPending}
                loadingText={t("saving")}
                className="w-full"
                dataLabel="amphi-save"
              >
                {t("save")}
              </ActionButton>
            </div>
          </aside>
        </div>
      </form>
    </SafeBoundary>
  );
}
