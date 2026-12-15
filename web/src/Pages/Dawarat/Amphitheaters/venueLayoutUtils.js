export const VENUE_TYPES = [
  "classroom_2d",
  "lecture_hall",
  "amphitheater",
  "multi_level_theater",
  "custom",
];

export const TIER_OPTIONS = [
  { value: "standard", color: "#2563EB", labelKey: "venueTierStandard", defaultLabel: "Standard" },
  { value: "vip", color: "#D97706", labelKey: "venueTierVip", defaultLabel: "VIP Front" },
  { value: "balcony", color: "#7C3AED", labelKey: "venueTierBalcony", defaultLabel: "Balcony" },
  { value: "accessible", color: "#059669", labelKey: "venueTierAccessible", defaultLabel: "Accessible" },
];

export const ELEMENT_TYPES = [
  { value: "entrance", labelKey: "venueElEntrance", defaultLabel: "Entrance" },
  { value: "exit", labelKey: "venueElExit", defaultLabel: "Exit" },
  { value: "podium", labelKey: "venueElPodium", defaultLabel: "Podium" },
  { value: "sound_booth", labelKey: "venueElSoundBooth", defaultLabel: "AV / Sound Booth" },
  { value: "screen", labelKey: "venueElScreen", defaultLabel: "Projection Screen" },
  { value: "stairs", labelKey: "venueElStairs", defaultLabel: "Stairs" },
];

export function createTemplateLayout(templateKey = "amphitheater") {
  if (templateKey === "classroom_2d") {
    return {
      version: 1,
      venueType: "classroom_2d",
      canvasWidth: 960,
      canvasHeight: 540,
      levels: [
        {
          id: "room",
          name: "2D Classroom Grid",
          elevation: 0,
          stage: {
            x: 310,
            y: 36,
            width: 340,
            height: 54,
            shape: "rect",
            label: "Whiteboard & Teacher Desk",
            rotation: 0,
          },
          blocks: [
            {
              id: "class-main",
              name: "Classroom Desks",
              code: "C",
              tier: "standard",
              color: "#2563EB",
              x: 320,
              y: 155,
              rows: 5,
              cols: 6,
              seatGap: 48,
              rowGap: 46,
              rotation: 0,
              curve: 0,
              rowStart: 1,
              disabledSeats: [],
            },
          ],
          elements: [
            { id: "door-1", type: "entrance", label: "Classroom Door", x: 110, y: 60, width: 92, height: 30, rotation: 0 },
          ],
        },
      ],
    };
  }

  if (templateKey === "lecture_hall") {
    return {
      version: 1,
      venueType: "lecture_hall",
      canvasWidth: 960,
      canvasHeight: 580,
      levels: [
        {
          id: "hall",
          name: "Main Hall Floor",
          elevation: 0,
          stage: {
            x: 290,
            y: 36,
            width: 380,
            height: 64,
            shape: "rect",
            label: "Lecture Podium & Screen",
            rotation: 0,
          },
          blocks: [
            {
              id: "left-tier",
              name: "Left Section",
              code: "L",
              tier: "standard",
              color: "#2563EB",
              x: 110,
              y: 170,
              rows: 6,
              cols: 6,
              seatGap: 36,
              rowGap: 40,
              rotation: -8,
              curve: 0,
              rowStart: 1,
              disabledSeats: [],
            },
            {
              id: "right-tier",
              name: "Right Section",
              code: "R",
              tier: "standard",
              color: "#0F766E",
              x: 560,
              y: 170,
              rows: 6,
              cols: 6,
              seatGap: 36,
              rowGap: 40,
              rotation: 8,
              curve: 0,
              rowStart: 1,
              disabledSeats: [],
            },
          ],
          elements: [
            { id: "stairs-mid", type: "stairs", label: "Center Aisle Stairs", x: 440, y: 260, width: 80, height: 42, rotation: 0 },
            { id: "ent-rear", type: "entrance", label: "Main Entrance", x: 420, y: 500, width: 120, height: 30, rotation: 0 },
          ],
        },
      ],
    };
  }

  if (templateKey === "multi_level_theater") {
    return {
      version: 1,
      venueType: "multi_level_theater",
      canvasWidth: 960,
      canvasHeight: 600,
      levels: [
        {
          id: "ground",
          name: "Ground Orchestra",
          elevation: 0,
          stage: {
            x: 300,
            y: 36,
            width: 360,
            height: 70,
            shape: "curved",
            label: "Main Stage & Screen",
            rotation: 0,
          },
          blocks: [
            {
              id: "vip-orchestra",
              name: "VIP Orchestra",
              code: "VIP",
              tier: "vip",
              color: "#D97706",
              x: 330,
              y: 145,
              rows: 2,
              cols: 8,
              seatGap: 36,
              rowGap: 36,
              rotation: 0,
              curve: 14,
              rowStart: 1,
              disabledSeats: [],
            },
            {
              id: "left-wing",
              name: "Left Wing",
              code: "L",
              tier: "standard",
              color: "#2563EB",
              x: 85,
              y: 220,
              rows: 4,
              cols: 6,
              seatGap: 34,
              rowGap: 36,
              rotation: -22,
              curve: 12,
              rowStart: 1,
              disabledSeats: [],
            },
            {
              id: "center-orchestra",
              name: "Center Floor",
              code: "C",
              tier: "standard",
              color: "#0F766E",
              x: 330,
              y: 245,
              rows: 4,
              cols: 8,
              seatGap: 36,
              rowGap: 36,
              rotation: 0,
              curve: 18,
              rowStart: 3,
              disabledSeats: [],
            },
            {
              id: "right-wing",
              name: "Right Wing",
              code: "R",
              tier: "standard",
              color: "#2563EB",
              x: 640,
              y: 220,
              rows: 4,
              cols: 6,
              seatGap: 34,
              rowGap: 36,
              rotation: 22,
              curve: 12,
              rowStart: 1,
              disabledSeats: [],
            },
          ],
          elements: [
            { id: "el-podium", type: "podium", label: "Podium", x: 455, y: 112, width: 50, height: 24, rotation: 0 },
            { id: "el-ent-l", type: "entrance", label: "Gate A", x: 40, y: 460, width: 76, height: 28, rotation: 0 },
            { id: "el-ent-r", type: "exit", label: "Exit B", x: 844, y: 460, width: 76, height: 28, rotation: 0 },
          ],
        },
        {
          id: "balcony",
          name: "Balcony Level 2",
          elevation: 1,
          stage: {
            x: 300,
            y: 36,
            width: 360,
            height: 64,
            shape: "curved",
            label: "Stage View (Below)",
            rotation: 0,
          },
          blocks: [
            {
              id: "balcony-center",
              name: "Upper Balcony",
              code: "B",
              tier: "balcony",
              color: "#7C3AED",
              x: 315,
              y: 185,
              rows: 3,
              cols: 8,
              seatGap: 38,
              rowGap: 38,
              rotation: 0,
              curve: 20,
              rowStart: 1,
              disabledSeats: [],
            },
          ],
          elements: [
            { id: "el-av", type: "sound_booth", label: "AV & Lighting Booth", x: 410, y: 360, width: 140, height: 38, rotation: 0 },
            { id: "el-stairs-l", type: "stairs", label: "Stairs L", x: 150, y: 210, width: 64, height: 40, rotation: 0 },
            { id: "el-stairs-r", type: "stairs", label: "Stairs R", x: 745, y: 210, width: 64, height: 40, rotation: 0 },
          ],
        },
      ],
    };
  }

  // Default: curved angled amphitheater
  return {
    version: 1,
    venueType: "amphitheater",
    canvasWidth: 960,
    canvasHeight: 580,
    levels: [
      {
        id: "main",
        name: "Main Amphitheater",
        elevation: 0,
        stage: {
          x: 310,
          y: 36,
          width: 340,
          height: 66,
          shape: "curved",
          label: "Main Stage",
          rotation: 0,
        },
        blocks: [
          {
            id: "wing-l",
            name: "Left Wing",
            code: "L",
            tier: "standard",
            color: "#2563EB",
            x: 90,
            y: 190,
            rows: 5,
            cols: 5,
            seatGap: 34,
            rowGap: 36,
            rotation: -20,
            curve: 12,
            rowStart: 1,
            disabledSeats: [],
          },
          {
            id: "center",
            name: "Center Arena",
            code: "C",
            tier: "vip",
            color: "#0F766E",
            x: 335,
            y: 175,
            rows: 5,
            cols: 8,
            seatGap: 36,
            rowGap: 36,
            rotation: 0,
            curve: 18,
            rowStart: 1,
            disabledSeats: [],
          },
          {
            id: "wing-r",
            name: "Right Wing",
            code: "R",
            tier: "standard",
            color: "#2563EB",
            x: 660,
            y: 190,
            rows: 5,
            cols: 5,
            seatGap: 34,
            rowGap: 36,
            rotation: 20,
            curve: 12,
            rowStart: 1,
            disabledSeats: [],
          },
        ],
        elements: [
          { id: "ent-1", type: "entrance", label: "Entrance", x: 60, y: 460, width: 88, height: 28, rotation: 0 },
          { id: "exit-1", type: "exit", label: "Exit", x: 812, y: 460, width: 88, height: 28, rotation: 0 },
        ],
      },
    ],
  };
}

export function normalizeVenueLayout(amphi) {
  const existing = amphi?.layout_json;
  if (existing && Array.isArray(existing.levels) && existing.levels.length > 0) {
    return {
      version: 1,
      venueType: amphi?.venue_type || existing.venueType || "amphitheater",
      canvasWidth: Number(existing.canvasWidth) || 960,
      canvasHeight: Number(existing.canvasHeight) || 600,
      levels: existing.levels.map((lvl, idx) => ({
        id: String(lvl.id || `lvl-${idx + 1}`),
        name: String(lvl.name || `Level ${idx + 1}`),
        elevation: Number(lvl.elevation ?? idx),
        stage: lvl.stage
          ? {
              x: Number(lvl.stage.x ?? 300),
              y: Number(lvl.stage.y ?? 36),
              width: Number(lvl.stage.width ?? 340),
              height: Number(lvl.stage.height ?? 66),
              shape: lvl.stage.shape || "curved",
              label: lvl.stage.label || "Stage",
              rotation: Number(lvl.stage.rotation ?? 0),
            }
          : null,
        blocks: Array.isArray(lvl.blocks)
          ? lvl.blocks.map((b, bIdx) => ({
              id: String(b.id || `blk-${idx + 1}-${bIdx + 1}`),
              name: String(b.name || `Section ${bIdx + 1}`),
              code: String(b.code || `S${bIdx + 1}`),
              tier: String(b.tier || "standard"),
              color: String(b.color || "#2563EB"),
              x: Number(b.x ?? 180 + bIdx * 220),
              y: Number(b.y ?? 165),
              rows: Math.max(1, Number(b.rows ?? 4)),
              cols: Math.max(1, Number(b.cols ?? 6)),
              seatGap: Math.max(24, Number(b.seatGap ?? 36)),
              rowGap: Math.max(24, Number(b.rowGap ?? 36)),
              rotation: Number(b.rotation ?? 0),
              curve: Number(b.curve ?? 0),
              rowStart: Math.max(1, Number(b.rowStart ?? 1)),
              disabledSeats: Array.isArray(b.disabledSeats) ? b.disabledSeats.map(String) : [],
            }))
          : [],
        elements: Array.isArray(lvl.elements)
          ? lvl.elements.map((el, eIdx) => ({
              id: String(el.id || `el-${idx + 1}-${eIdx + 1}`),
              type: String(el.type || "entrance"),
              label: String(el.label || el.type || "Gate"),
              x: Number(el.x ?? 80),
              y: Number(el.y ?? 440),
              width: Math.max(36, Number(el.width ?? 80)),
              height: Math.max(22, Number(el.height ?? 28)),
              rotation: Number(el.rotation ?? 0),
            }))
          : [],
      })),
    };
  }

  // Synthesize a clean 2D layout from legacy nb_rows / nb_columns / sections
  const nbRows = Math.max(1, Math.min(24, Number(amphi?.nb_rows) || 6));
  const nbCols = Math.max(1, Math.min(24, Number(amphi?.nb_columns) || 10));
  const sections = Array.isArray(amphi?.sections) ? amphi.sections : [];

  if (sections.length > 0) {
    const colors = ["#2563EB", "#0F766E", "#7C3AED", "#D97706"];
    return {
      version: 1,
      venueType: amphi?.venue_type || "classroom_2d",
      canvasWidth: 960,
      canvasHeight: Math.max(540, 180 + nbRows * 38),
      levels: [
        {
          id: "main",
          name: "Main Floor",
          elevation: 0,
          stage: {
            x: 310,
            y: 34,
            width: 340,
            height: 54,
            shape: "rect",
            label: "Stage / Whiteboard",
            rotation: 0,
          },
          blocks: sections.map((sec, sIdx) => {
            const r1 = Number(sec.starting_row ?? 0);
            const r2 = Number(sec.ending_row ?? nbRows - 1);
            const c1 = Number(sec.starting_column ?? 0);
            const c2 = Number(sec.ending_column ?? nbCols - 1);
            const rows = Math.max(1, r2 - r1 + 1);
            const cols = Math.max(1, c2 - c1 + 1);
            return {
              id: String(sec.id || `sec-${sIdx + 1}`),
              name: `Section ${sIdx + 1}`,
              code: `S${sIdx + 1}`,
              tier: sIdx === 0 ? "vip" : "standard",
              color: colors[sIdx % colors.length],
              x: Math.max(70, Math.round(480 - (nbCols * 36) / 2 + c1 * 36)),
              y: 140 + r1 * 38,
              rows,
              cols,
              seatGap: 36,
              rowGap: 36,
              rotation: 0,
              curve: 0,
              rowStart: Math.max(1, r1),
              disabledSeats: [],
            };
          }),
          elements: [],
        },
      ],
    };
  }

  return createTemplateLayout(amphi?.venue_type || "classroom_2d");
}

export function computeBlockSeats(block, level, stage) {
  const seats = [];
  const rows = Math.max(1, Number(block.rows) || 1);
  const cols = Math.max(1, Number(block.cols) || 1);
  const seatGap = Math.max(24, Number(block.seatGap) || 36);
  const rowGap = Math.max(24, Number(block.rowGap) || 36);
  const rotationDeg = Number(block.rotation) || 0;
  const curve = Number(block.curve) || 0;
  const disabledSet = new Set((block.disabledSeats || []).map(String));

  const blockWidth = (cols - 1) * seatGap;
  const blockHeight = (rows - 1) * rowGap;
  const cx = block.x + blockWidth / 2;
  const cy = block.y + blockHeight / 2;
  const rad = (rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);

  const stageCx = stage ? stage.x + stage.width / 2 : 480;
  const stageCy = stage ? stage.y + stage.height / 2 : 65;

  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      const localCoordKey = `${r}:${c}`;
      const isDisabled = disabledSet.has(localCoordKey);

      const normCol = cols > 1 ? (c / (cols - 1)) * 2 - 1 : 0; // -1 .. +1
      const arcOffset = curve !== 0 ? (1 - normCol * normCol) * curve : 0;

      const lx = c * seatGap - blockWidth / 2;
      const ly = r * rowGap - blockHeight / 2 + arcOffset;

      const x = cx + lx * cos - ly * sin;
      const y = cy + lx * sin + ly * cos;

      const rowNum = (block.rowStart || 1) + r;
      const seatNum = c + 1;
      const prefix = block.code ? `${block.code}-` : "";
      const shortCode = `${prefix}R${rowNum}S${seatNum}`;
      const seatKey = `${level.id}:${block.id}:${r}:${c}`;
      const seatLabel = `${level.name} · ${block.name} · Row ${rowNum} · Seat ${seatNum}`;

      const dx = x - stageCx;
      const dy = y - stageCy;
      const dist = Math.hypot(dx, dy);
      const angleDeg = Math.abs((Math.atan2(dx, Math.max(40, dy)) * 180) / Math.PI);

      let viewQuality = "standard_view";
      if (Number(level.elevation) > 0) {
        viewQuality = "elevated_balcony";
      } else if (r === 0 && angleDeg < 26) {
        viewQuality = "front_row";
      } else if (angleDeg < 22 && dist < 340) {
        viewQuality = "prime_center";
      } else if (angleDeg > 34) {
        viewQuality = "side_angle";
      }

      seats.push({
        seatKey,
        seatLabel,
        shortCode,
        localCoordKey,
        row: r,
        seat: c,
        rowDisplay: rowNum,
        seatDisplay: seatNum,
        x,
        y,
        disabled: isDisabled,
        tier: block.tier || "standard",
        color: block.color || "#2563EB",
        levelName: level.name,
        sectionName: block.name,
        viewQuality,
      });
    }
  }

  return { seats, center: { x: cx, y: cy }, width: blockWidth, height: blockHeight };
}

export function countLayoutSeats(layout) {
  if (!layout?.levels) return 0;
  return layout.levels.reduce((sumLvl, lvl) => {
    const blocks = lvl.blocks || [];
    return (
      sumLvl +
      blocks.reduce((sumBlk, b) => {
        const disabled = Array.isArray(b.disabledSeats) ? b.disabledSeats.length : 0;
        return sumBlk + Math.max(0, (Number(b.rows) || 1) * (Number(b.cols) || 1) - disabled);
      }, 0)
    );
  }, 0);
}

export function summarizeVenueLayout(amphi) {
  const layout = normalizeVenueLayout(amphi);
  const levels = layout.levels || [];
  let blocksCount = 0;
  let vipSeats = 0;
  let hasRotationOrCurve = false;

  for (const lvl of levels) {
    for (const blk of lvl.blocks || []) {
      blocksCount += 1;
      const active = Math.max(0, blk.rows * blk.cols - (blk.disabledSeats?.length || 0));
      if (blk.tier === "vip") vipSeats += active;
      if (Math.abs(Number(blk.rotation) || 0) > 0 || Math.abs(Number(blk.curve) || 0) > 0) {
        hasRotationOrCurve = true;
      }
    }
  }

  return {
    venueType: layout.venueType || amphi?.venue_type || "amphitheater",
    totalSeats: countLayoutSeats(layout) || Number(amphi?.capacity || 0),
    levelsCount: levels.length,
    blocksCount,
    vipSeats,
    hasRotationOrCurve,
  };
}

export function buildLegacySectionsFromLayout(layout) {
  const firstLevel = layout?.levels?.[0];
  const blocks = firstLevel?.blocks || [];
  if (blocks.length === 0) {
    return [{ starting_row: 0, ending_row: 4, starting_column: 0, ending_column: 5 }];
  }
  let colOffset = 0;
  return blocks.map((b) => {
    const rows = Math.max(1, Number(b.rows) || 1);
    const cols = Math.max(1, Number(b.cols) || 1);
    const sec = {
      starting_row: 0,
      ending_row: rows - 1,
      starting_column: colOffset,
      ending_column: colOffset + cols - 1,
    };
    colOffset += cols;
    return sec;
  });
}
