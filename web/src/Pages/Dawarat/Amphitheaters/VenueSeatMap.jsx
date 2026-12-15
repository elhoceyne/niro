import { useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Compass,
  DoorOpen,
  Layers,
  Mic2,
  Monitor,
  Move,
  RotateCcw,
  Scissors,
  Sparkles,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { ActionTooltip } from "@/Components/UI/ActionTooltip";
import { StatusBadge } from "@/Components/UI/Primitives";
import { computeBlockSeats } from "./venueLayoutUtils";

function isSeatBooked(seatObj, bookedSeats = []) {
  for (const b of bookedSeats) {
    if (b?.status === "canceled") continue;
    if (b?.seat_key && b.seat_key === seatObj.seatKey) return true;
    if (
      b?.row !== null &&
      b?.row !== undefined &&
      b?.seat !== null &&
      b?.seat !== undefined &&
      Number(b.row) === Number(seatObj.row) &&
      Number(b.seat) === Number(seatObj.seat) &&
      !b?.seat_key
    ) {
      return true;
    }
  }
  return false;
}

function getElementIcon(type) {
  switch (type) {
    case "sound_booth":
      return Mic2;
    case "screen":
      return Monitor;
    case "stairs":
      return Layers;
    case "podium":
      return Compass;
    default:
      return DoorOpen;
  }
}

export function VenueSeatMap({
  layout,
  mode = "book", // "book" | "build"
  bookedSeats = [],
  selectedSeatKey = null,
  onSelectSeat,
  onClearSeat,
  pricePerSeat = null,
  // Build mode props
  activeLevelId,
  onActiveLevelChange,
  selectedEntity, // { kind: "block"|"stage"|"element", levelId, id }
  onSelectEntity,
  onMoveEntity,
  paintDisabledMode = false,
  onToggleSeatDisabled,
}) {
  const { t } = useTranslation();
  const svgRef = useRef(null);
  const dragRef = useRef(null);

  const levels = useMemo(() => layout?.levels || [], [layout?.levels]);
  const [internalLevelId, setInternalLevelId] = useState(levels[0]?.id || "main");
  const currentLevelId = activeLevelId || internalLevelId || levels[0]?.id;
  const activeLevel = useMemo(
    () => levels.find((l) => l.id === currentLevelId) || levels[0] || null,
    [levels, currentLevelId]
  );

  const [zoom, setZoom] = useState(1);
  const [hoveredSeat, setHoveredSeat] = useState(null);

  const canvasW = Number(layout?.canvasWidth) || 960;
  const canvasH = Number(layout?.canvasHeight) || 600;

  const setLevel = (id) => {
    if (onActiveLevelChange) {
      onActiveLevelChange(id);
    } else {
      setInternalLevelId(id);
    }
  };

  // Compute seats + availability across every level for level pills
  const levelStats = useMemo(() => {
    return levels.map((lvl) => {
      let total = 0;
      let booked = 0;
      for (const blk of lvl.blocks || []) {
        const { seats } = computeBlockSeats(blk, lvl, lvl.stage);
        for (const s of seats) {
          if (s.disabled) continue;
          total += 1;
          if (isSeatBooked(s, bookedSeats)) booked += 1;
        }
      }
      return { id: lvl.id, name: lvl.name, total, free: Math.max(0, total - booked) };
    });
  }, [levels, bookedSeats]);

  // Compute rendered blocks & seats for activeLevel
  const renderedBlocks = useMemo(() => {
    if (!activeLevel) return [];
    return (activeLevel.blocks || []).map((block) => {
      const { seats, center, width, height } = computeBlockSeats(
        block,
        activeLevel,
        activeLevel.stage
      );
      const enriched = seats.map((s) => ({
        ...s,
        booked: !s.disabled && isSeatBooked(s, bookedSeats),
      }));
      return { block, seats: enriched, center, width, height };
    });
  }, [activeLevel, bookedSeats]);

  const activeSelectedSeat = useMemo(() => {
    if (!selectedSeatKey) return null;
    for (const lvl of levels) {
      for (const blk of lvl.blocks || []) {
        const { seats } = computeBlockSeats(blk, lvl, lvl.stage);
        const found = seats.find((s) => s.seatKey === selectedSeatKey);
        if (found) return found;
      }
    }
    return null;
  }, [levels, selectedSeatKey]);

  const inspectedSeat = hoveredSeat || activeSelectedSeat;

  // Pointer drag helpers in build mode
  const toSvgCoords = (clientX, clientY) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    const scaleX = canvasW / Math.max(1, rect.width);
    const scaleY = canvasH / Math.max(1, rect.height);
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    };
  };

  const startDrag = (event, kind, item) => {
    if (mode !== "build" || paintDisabledMode) return;
    event.stopPropagation();
    const pt = toSvgCoords(event.clientX, event.clientY);
    onSelectEntity?.({ kind, levelId: activeLevel.id, id: item.id || "stage" });
    dragRef.current = {
      kind,
      levelId: activeLevel.id,
      id: item.id || "stage",
      startX: pt.x,
      startY: pt.y,
      origX: Number(item.x || 0),
      origY: Number(item.y || 0),
    };
  };

  const handleSvgPointerMove = (event) => {
    if (mode !== "build" || !dragRef.current) return;
    const pt = toSvgCoords(event.clientX, event.clientY);
    const dx = Math.round(pt.x - dragRef.current.startX);
    const dy = Math.round(pt.y - dragRef.current.startY);
    const nextX = Math.max(10, Math.min(canvasW - 80, dragRef.current.origX + dx));
    const nextY = Math.max(10, Math.min(canvasH - 60, dragRef.current.origY + dy));
    onMoveEntity?.({
      kind: dragRef.current.kind,
      levelId: dragRef.current.levelId,
      id: dragRef.current.id,
      x: nextX,
      y: nextY,
    });
  };

  const endDrag = () => {
    dragRef.current = null;
  };

  const viewQualityLabel = (q) => {
    switch (q) {
      case "front_row":
        return t("venueViewFrontRow", { defaultValue: "Front Row Sightline" });
      case "prime_center":
        return t("venueViewPrimeCenter", { defaultValue: "Prime Center View" });
      case "elevated_balcony":
        return t("venueViewBalcony", { defaultValue: "Elevated Balcony View" });
      case "side_angle":
        return t("venueViewSideAngle", { defaultValue: "Side Wing Angle" });
      default:
        return t("venueViewStandard", { defaultValue: "Clear Sightline" });
    }
  };

  if (!activeLevel) return null;

  const stage = activeLevel.stage;
  const stageCenter = stage
    ? { x: stage.x + stage.width / 2, y: stage.y + stage.height / 2 }
    : { x: canvasW / 2, y: 60 };

  return (
    <div
      data-label="venue-seat-map"
      className="flex flex-col gap-3 rounded-[22px] border border-md-outline-variant bg-md-surface-lowest p-3.5"
    >
      {/* Top Toolbar: Level Tabs + Zoom Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-md-outline-variant pb-2.5">
        <div
          role="tablist"
          aria-label={t("venueLevelsAria", { defaultValue: "Venue levels" })}
          className="flex flex-wrap items-center gap-1.5"
        >
          {levelStats.map((ls) => {
            const active = ls.id === activeLevel.id;
            return (
              <button
                key={ls.id}
                type="button"
                role="tab"
                aria-selected={active}
                data-label={`venue-level-${ls.id}`}
                onClick={() => setLevel(ls.id)}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium whitespace-nowrap transition-[border-radius,background-color,color] active:rounded-xl ${
                  active
                    ? "border-primary bg-primary text-on-primary shadow-xs"
                    : "border-md-outline-variant bg-md-surface-low text-foreground hover:bg-md-surface-high"
                }`}
              >
                <Layers className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>{ls.name}</span>
                <span
                  className={`font-mono-num rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                    active ? "bg-white/20 text-white" : "bg-md-surface-container text-muted"
                  }`}
                >
                  {mode === "book" ? `${ls.free}/${ls.total}` : ls.total}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          {mode === "build" ? (
            <span className="hidden items-center gap-1 rounded-full border border-md-outline-variant bg-md-surface-low px-2.5 py-1 text-[11px] font-medium text-muted sm:inline-flex">
              {paintDisabledMode ? (
                <>
                  <Scissors className="h-3 w-3 text-warning" aria-hidden="true" />
                  <span>{t("venueClickSeatsAisle", { defaultValue: "Click seats to toggle aisles" })}</span>
                </>
              ) : (
                <>
                  <Move className="h-3 w-3 text-primary" aria-hidden="true" />
                  <span>{t("venueDragToArrange", { defaultValue: "Drag blocks & stage" })}</span>
                </>
              )}
            </span>
          ) : null}

          <div className="inline-flex items-center gap-1 rounded-full border border-md-outline-variant bg-md-surface-low p-0.5">
            <ActionTooltip label={t("zoomOut", { defaultValue: "Zoom out" })}>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(0.75, +(z - 0.15).toFixed(2)))}
                aria-label={t("zoomOut", { defaultValue: "Zoom out" })}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full text-foreground hover:bg-md-surface-high"
              >
                <ZoomOut className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </ActionTooltip>
            <span className="font-mono-num min-w-[42px] text-center text-[11px] font-semibold text-foreground">
              {Math.round(zoom * 100)}%
            </span>
            <ActionTooltip label={t("zoomIn", { defaultValue: "Zoom in" })}>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(1.6, +(z + 0.15).toFixed(2)))}
                aria-label={t("zoomIn", { defaultValue: "Zoom in" })}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full text-foreground hover:bg-md-surface-high"
              >
                <ZoomIn className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </ActionTooltip>
            <ActionTooltip label={t("resetZoom", { defaultValue: "Reset zoom" })}>
              <button
                type="button"
                onClick={() => setZoom(1)}
                aria-label={t("resetZoom", { defaultValue: "Reset zoom" })}
                className="inline-flex h-7 w-7 items-center justify-center rounded-full text-muted hover:bg-md-surface-high hover:text-foreground"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </ActionTooltip>
          </div>
        </div>
      </div>

      {/* Main SVG Architectural Canvas */}
      <div className="relative w-full overflow-auto rounded-2xl border border-md-outline-variant bg-slate-950/[0.025] dark:bg-slate-950/60">
        <div
          style={{ width: `${Math.round(zoom * 100)}%`, minWidth: "100%" }}
          className="transition-[width] duration-150"
        >
          <svg
            ref={svgRef}
            viewBox={`0 0 ${canvasW} ${canvasH}`}
            onPointerMove={handleSvgPointerMove}
            onPointerUp={endDrag}
            onPointerLeave={endDrag}
            className="block h-auto w-full select-none"
            role="img"
            aria-label={t("venueSeatMapAria", { defaultValue: "Interactive venue seating map" })}
          >
            <defs>
              <pattern id="venue-dot-grid" width="24" height="24" patternUnits="userSpaceOnUse">
                <circle cx="1.5" cy="1.5" r="1" fill="currentColor" opacity="0.11" />
              </pattern>
              <linearGradient id="stage-grad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#1e293b" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#0f172a" stopOpacity="0.98" />
              </linearGradient>
            </defs>

            {/* Subtle architectural blueprint grid */}
            <rect width={canvasW} height={canvasH} fill="url(#venue-dot-grid)" className="text-muted" />

            {/* Subtle stage spotlight cone */}
            {stage ? (
              <path
                d={`M ${stage.x + 20} ${stage.y + stage.height} L ${Math.max(40, stage.x - 240)} ${canvasH - 25} L ${Math.min(canvasW - 40, stage.x + stage.width + 240)} ${canvasH - 25} L ${stage.x + stage.width - 20} ${stage.y + stage.height} Z`}
                fill="#3b82f6"
                opacity="0.045"
                pointerEvents="none"
              />
            ) : null}

            {/* Stage / Whiteboard Rendering */}
            {stage ? (
              <g
                onPointerDown={(e) => startDrag(e, "stage", stage)}
                onClick={(e) => {
                  if (mode === "build") {
                    e.stopPropagation();
                    onSelectEntity?.({ kind: "stage", levelId: activeLevel.id, id: "stage" });
                  }
                }}
                transform={`rotate(${Number(stage.rotation) || 0} ${stage.x + stage.width / 2} ${stage.y + stage.height / 2})`}
                className={mode === "build" ? "cursor-grab active:cursor-grabbing" : ""}
              >
                {stage.shape === "curved" ? (
                  <path
                    d={`M ${stage.x} ${stage.y + 12} Q ${stage.x + stage.width / 2} ${stage.y - 10} ${stage.x + stage.width} ${stage.y + 12} L ${stage.x + stage.width} ${stage.y + stage.height - 14} Q ${stage.x + stage.width / 2} ${stage.y + stage.height + 22} ${stage.x} ${stage.y + stage.height - 14} Z`}
                    fill="url(#stage-grad)"
                    stroke={
                      mode === "build" && selectedEntity?.kind === "stage" ? "#f59e0b" : "#3b82f6"
                    }
                    strokeWidth={mode === "build" && selectedEntity?.kind === "stage" ? 3 : 1.5}
                  />
                ) : (
                  <rect
                    x={stage.x}
                    y={stage.y}
                    width={stage.width}
                    height={stage.height}
                    rx={stage.shape === "thrust" ? 20 : 12}
                    fill="url(#stage-grad)"
                    stroke={
                      mode === "build" && selectedEntity?.kind === "stage" ? "#f59e0b" : "#3b82f6"
                    }
                    strokeWidth={mode === "build" && selectedEntity?.kind === "stage" ? 3 : 1.5}
                  />
                )}
                <text
                  x={stage.x + stage.width / 2}
                  y={stage.y + stage.height / 2 + 4}
                  textAnchor="middle"
                  fill="#f8fafc"
                  fontSize="13"
                  fontWeight="700"
                  letterSpacing="0.06em"
                >
                  {(stage.label || "STAGE").toUpperCase()}
                </text>
              </g>
            ) : null}

            {/* Architectural Venue Elements (Entrances, Exits, AV Booth, Podium, Stairs) */}
            {(activeLevel.elements || []).map((el) => {
              const isSelectedEl =
                mode === "build" &&
                selectedEntity?.kind === "element" &&
                selectedEntity?.id === el.id;
              const toneColor =
                el.type === "exit"
                  ? "#ef4444"
                  : el.type === "entrance"
                    ? "#10b981"
                    : el.type === "sound_booth"
                      ? "#8b5cf6"
                      : "#64748b";
              const ElIcon = getElementIcon(el.type);
              void ElIcon;
              return (
                <g
                  key={el.id}
                  onPointerDown={(e) => startDrag(e, "element", el)}
                  onClick={(e) => {
                    if (mode === "build") {
                      e.stopPropagation();
                      onSelectEntity?.({ kind: "element", levelId: activeLevel.id, id: el.id });
                    }
                  }}
                  transform={`rotate(${Number(el.rotation) || 0} ${el.x + el.width / 2} ${el.y + el.height / 2})`}
                  className={mode === "build" ? "cursor-grab active:cursor-grabbing" : ""}
                >
                  <rect
                    x={el.x}
                    y={el.y}
                    width={el.width}
                    height={el.height}
                    rx={8}
                    fill={toneColor}
                    fillOpacity="0.16"
                    stroke={isSelectedEl ? "#f59e0b" : toneColor}
                    strokeWidth={isSelectedEl ? 2.5 : 1.25}
                    strokeDasharray={el.type === "stairs" ? "4 2" : undefined}
                  />
                  <text
                    x={el.x + el.width / 2}
                    y={el.y + el.height / 2 + 4}
                    textAnchor="middle"
                    fill={toneColor}
                    fontSize="11"
                    fontWeight="700"
                  >
                    {el.label}
                  </text>
                </g>
              );
            })}

            {/* Sightline Ray from Stage to Inspected/Selected Seat */}
            {mode === "book" && inspectedSeat && inspectedSeat.levelName === activeLevel.name ? (
              <line
                x1={stageCenter.x}
                y1={stageCenter.y}
                x2={inspectedSeat.x}
                y2={inspectedSeat.y}
                stroke="#f59e0b"
                strokeWidth="1.75"
                strokeDasharray="6 4"
                opacity="0.7"
                pointerEvents="none"
              />
            ) : null}

            {/* Rotated & Curved Seating Blocks */}
            {renderedBlocks.map(({ block, seats, center }) => {
              const isSelectedBlk =
                mode === "build" &&
                selectedEntity?.kind === "block" &&
                selectedEntity?.id === block.id;
              const labelY = Math.min(...seats.map((s) => s.y)) - 22;

              return (
                <g key={block.id}>
                  {/* Block Header Pill & Drag Handle */}
                  <g
                    onPointerDown={(e) => startDrag(e, "block", block)}
                    onClick={(e) => {
                      if (mode === "build") {
                        e.stopPropagation();
                        onSelectEntity?.({ kind: "block", levelId: activeLevel.id, id: block.id });
                      }
                    }}
                    className={mode === "build" ? "cursor-grab active:cursor-grabbing" : ""}
                  >
                    <rect
                      x={center.x - 74}
                      y={labelY - 13}
                      width="148"
                      height="20"
                      rx="10"
                      fill={isSelectedBlk ? "#f59e0b" : block.color}
                      fillOpacity={isSelectedBlk ? "0.95" : "0.14"}
                      stroke={isSelectedBlk ? "#f59e0b" : block.color}
                      strokeWidth={isSelectedBlk ? 2 : 1}
                    />
                    <text
                      x={center.x}
                      y={labelY + 1}
                      textAnchor="middle"
                      fill={isSelectedBlk ? "#0f172a" : block.color}
                      fontSize="10.5"
                      fontWeight="700"
                    >
                      {block.name} ({block.rows * block.cols - (block.disabledSeats?.length || 0)})
                    </text>
                  </g>

                  {/* Seats */}
                  {seats.map((seatObj) => {
                    const isSelectedSeat = selectedSeatKey === seatObj.seatKey;
                    if (seatObj.disabled && mode === "book") {
                      return null;
                    }

                    let fill = seatObj.color;
                    let stroke = "rgba(255,255,255,0.45)";
                    let opacity = 1;
                    let textFill = "#ffffff";

                    if (seatObj.disabled) {
                      fill = "#94a3b8";
                      stroke = "#64748b";
                      opacity = 0.28;
                      textFill = "#475569";
                    } else if (seatObj.booked) {
                      fill = "#475569";
                      stroke = "#334155";
                      opacity = 0.45;
                      textFill = "#e2e8f0";
                    } else if (isSelectedSeat) {
                      fill = "#f59e0b";
                      stroke = "#0f172a";
                      textFill = "#0f172a";
                    }

                    const handleSeatClick = (e) => {
                      e.stopPropagation();
                      if (mode === "build") {
                        if (paintDisabledMode) {
                          onToggleSeatDisabled?.(activeLevel.id, block.id, seatObj.localCoordKey);
                        } else {
                          onSelectEntity?.({ kind: "block", levelId: activeLevel.id, id: block.id });
                        }
                        return;
                      }
                      if (seatObj.booked || seatObj.disabled) return;
                      if (isSelectedSeat) {
                        onClearSeat?.();
                      } else {
                        onSelectSeat?.(seatObj);
                      }
                    };

                    return (
                      <g
                        key={seatObj.seatKey}
                        data-label={`venue-seat-${seatObj.seatKey}`}
                        data-seat-id={`seat-r${seatObj.row + 1}-c${seatObj.seat + 1}`}
                        data-available={!seatObj.booked && !seatObj.disabled ? "true" : "false"}
                        data-booked={seatObj.booked ? "true" : "false"}
                        data-disabled={seatObj.disabled ? "true" : "false"}
                        role={mode === "book" ? "button" : undefined}
                        aria-label={seatObj.seatLabel}
                        aria-pressed={isSelectedSeat || undefined}
                        aria-disabled={seatObj.booked || seatObj.disabled || undefined}
                        onClick={handleSeatClick}
                        onMouseEnter={() => mode === "book" && !seatObj.disabled && setHoveredSeat(seatObj)}
                        onMouseLeave={() => mode === "book" && setHoveredSeat(null)}
                        className={
                          seatObj.booked && mode === "book"
                            ? "cursor-not-allowed"
                            : "cursor-pointer transition-transform"
                        }
                        opacity={opacity}
                      >
                        {/* Seat Backrest Accent */}
                        <rect
                          x={seatObj.x - 11}
                          y={seatObj.y - 12}
                          width="22"
                          height="5"
                          rx="2.5"
                          fill={fill}
                          stroke={stroke}
                          strokeWidth={isSelectedSeat ? 1.5 : 0.7}
                        />
                        {/* Seat Cushion Body */}
                        <rect
                          x={seatObj.x - 13}
                          y={seatObj.y - 7}
                          width="26"
                          height="20"
                          rx="6"
                          fill={fill}
                          stroke={stroke}
                          strokeWidth={isSelectedSeat ? 2 : 1}
                        />
                        {seatObj.booked ? (
                          <text
                            x={seatObj.x}
                            y={seatObj.y + 7}
                            textAnchor="middle"
                            fill={textFill}
                            fontSize="11"
                            fontWeight="800"
                          >
                            ×
                          </text>
                        ) : (
                          <text
                            x={seatObj.x}
                            y={seatObj.y + 6}
                            textAnchor="middle"
                            fill={textFill}
                            fontSize="9"
                            fontWeight="700"
                          >
                            {seatObj.disabled ? "—" : `${seatObj.rowDisplay}.${seatObj.seatDisplay}`}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </g>
              );
            })}
          </svg>
        </div>
      </div>

      {/* Legend + Boarding Pass Seat Summary */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded bg-blue-600" />
            <span>{t("venueLegendAvailable", { defaultValue: "Available" })}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded bg-amber-600" />
            <span>{t("venueTierVip", { defaultValue: "VIP Front" })}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded border border-slate-900 bg-amber-400" />
            <span>{t("venueLegendSelected", { defaultValue: "Selected" })}</span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-3 w-3 rounded bg-slate-500 opacity-50" />
            <span>{t("venueLegendBooked", { defaultValue: "Booked" })}</span>
          </span>
        </div>

        {mode === "book" && inspectedSeat ? (
          <div
            data-label="venue-seat-boarding-card"
            className="flex flex-wrap items-center gap-2 rounded-2xl border border-primary/30 bg-md-primary-container/60 px-3 py-1.5 text-xs text-md-on-primary-container"
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-primary" aria-hidden="true" />
            <span className="font-semibold">{inspectedSeat.seatLabel}</span>
            <StatusBadge tone={inspectedSeat.tier === "vip" ? "warning" : "primary"}>
              {viewQualityLabel(inspectedSeat.viewQuality)}
            </StatusBadge>
            {pricePerSeat !== null && Number(pricePerSeat) > 0 ? (
              <span className="font-mono-num font-bold text-primary">
                {Number(pricePerSeat).toLocaleString()} DZD
              </span>
            ) : null}
            {activeSelectedSeat && onClearSeat ? (
              <button
                type="button"
                onClick={onClearSeat}
                className="rounded-full bg-md-surface-lowest px-2 py-0.5 text-[11px] font-medium text-foreground hover:bg-danger/10 hover:text-danger"
              >
                {t("clear", { defaultValue: "Clear" })}
              </button>
            ) : null}
          </div>
        ) : mode === "book" ? (
          <span className="text-[11px] text-muted">
            {t("venueClickSeatHint", { defaultValue: "Click any available seat to reserve your exact place" })}
          </span>
        ) : null}
      </div>
    </div>
  );
}

export default VenueSeatMap;
