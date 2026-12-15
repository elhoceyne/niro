export function generateUuid() {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function screenToWorld(clientX, clientY, rect, viewport) {
  const { panX = 0, panY = 0, zoom = 1 } = viewport || {};
  return {
    x: (clientX - rect.left - panX) / zoom,
    y: (clientY - rect.top - panY) / zoom,
  };
}

export function worldToScreen(worldX, worldY, viewport) {
  const { panX = 0, panY = 0, zoom = 1 } = viewport || {};
  return {
    x: worldX * zoom + panX,
    y: worldY * zoom + panY,
  };
}

export function simplifyPoints(points, minDist = 2.5) {
  if (!Array.isArray(points) || points.length <= 2) return points || [];
  const result = [points[0]];
  let last = points[0];
  const minDistSq = minDist * minDist;
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i];
    const dx = p.x - last.x;
    const dy = p.y - last.y;
    if (dx * dx + dy * dy >= minDistSq) {
      result.push(p);
      last = p;
    }
  }
  result.push(points[points.length - 1]);
  return result;
}

export function getElementBounds(el) {
  if (!el) return { x: 0, y: 0, width: 0, height: 0 };
  if (el.type === "pen" || el.type === "highlighter") {
    const pts = el.props_json?.points || [];
    if (pts.length === 0) return { x: el.x, y: el.y, width: el.width || 10, height: el.height || 10 };
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const p of pts) {
      const px = el.x + p.x;
      const py = el.y + p.y;
      if (px < minX) minX = px;
      if (py < minY) minY = py;
      if (px > maxX) maxX = px;
      if (py > maxY) maxY = py;
    }
    return { x: minX, y: minY, width: Math.max(8, maxX - minX), height: Math.max(8, maxY - minY) };
  }

  if (el.type === "line" || el.type === "arrow") {
    const x2 = el.x + (el.width || 0);
    const y2 = el.y + (el.height || 0);
    const minX = Math.min(el.x, x2);
    const minY = Math.min(el.y, y2);
    return {
      x: minX,
      y: minY,
      width: Math.max(8, Math.abs(el.width || 0)),
      height: Math.max(8, Math.abs(el.height || 0)),
    };
  }

  const w = Number(el.width || 0);
  const h = Number(el.height || 0);
  return {
    x: w >= 0 ? el.x : el.x + w,
    y: h >= 0 ? el.y : el.y + h,
    width: Math.max(12, Math.abs(w)),
    height: Math.max(12, Math.abs(h)),
  };
}

function pointToSegmentDistSq(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return (px - x1) ** 2 + (py - y1) ** 2;
  const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
  const projX = x1 + t * dx;
  const projY = y1 + t * dy;
  return (px - projX) ** 2 + (py - projY) ** 2;
}

export function hitTestElement(el, worldX, worldY, tolerance = 8) {
  if (!el || el.is_deleted) return false;
  if (el.type === "line" || el.type === "arrow") {
    const distSq = pointToSegmentDistSq(
      worldX,
      worldY,
      el.x,
      el.y,
      el.x + (el.width || 0),
      el.y + (el.height || 0)
    );
    return distSq <= tolerance * tolerance;
  }
  const b = getElementBounds(el);
  return (
    worldX >= b.x - tolerance &&
    worldX <= b.x + b.width + tolerance &&
    worldY >= b.y - tolerance &&
    worldY <= b.y + b.height + tolerance
  );
}

export function createHistoryStack(maxDepth = 40) {
  const past = [];
  const future = [];
  return {
    push(snapshot) {
      past.push(JSON.parse(JSON.stringify(snapshot)));
      if (past.length > maxDepth) past.shift();
      future.length = 0;
    },
    undo(current) {
      if (past.length === 0) return null;
      future.push(JSON.parse(JSON.stringify(current)));
      return past.pop();
    },
    redo(current) {
      if (future.length === 0) return null;
      past.push(JSON.parse(JSON.stringify(current)));
      return future.pop();
    },
    canUndo: () => past.length > 0,
    canRedo: () => future.length > 0,
  };
}

function escapeXml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export function exportElementsToSvg(elements, title = "Whiteboard") {
  const active = (elements || []).filter((e) => !e.is_deleted);
  if (active.length === 0) {
    return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500"><title>${escapeXml(title)}</title><rect width="100%" height="100%" fill="#ffffff"/></svg>`;
  }

  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const el of active) {
    const b = getElementBounds(el);
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.width);
    maxY = Math.max(maxY, b.y + b.height);
  }
  const pad = 40;
  const vx = Math.floor(minX - pad);
  const vy = Math.floor(minY - pad);
  const vw = Math.max(200, Math.ceil(maxX - minX + pad * 2));
  const vh = Math.max(200, Math.ceil(maxY - minY + pad * 2));

  const shapes = active
    .map((el) => {
      const p = el.props_json || {};
      const stroke = escapeXml(p.stroke || "#1d4ed8");
      const fill = escapeXml(p.fill || "none");
      const sw = Number(p.strokeWidth || 2.5);

      if (el.type === "pen" || el.type === "highlighter") {
        const pts = (p.points || []).map((pt) => `${el.x + pt.x},${el.y + pt.y}`).join(" ");
        return `<polyline points="${pts}" fill="none" stroke="${stroke}" stroke-width="${el.type === "highlighter" ? sw * 4 : sw}" stroke-linecap="round" stroke-linejoin="round" opacity="${el.type === "highlighter" ? 0.35 : 1}" />`;
      }
      if (el.type === "rect" || el.type === "sticky") {
        const b = getElementBounds(el);
        const rx = el.type === "sticky" ? 8 : 10;
        const rect = `<rect x="${b.x}" y="${b.y}" width="${b.width}" height="${b.height}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" />`;
        if (p.text) {
          return `${rect}<text x="${b.x + 14}" y="${b.y + 28}" fill="#0f172a" font-size="${p.fontSize || 15}" font-family="sans-serif">${escapeXml(p.text)}</text>`;
        }
        return rect;
      }
      if (el.type === "ellipse") {
        const b = getElementBounds(el);
        return `<ellipse cx="${b.x + b.width / 2}" cy="${b.y + b.height / 2}" rx="${b.width / 2}" ry="${b.height / 2}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}" />`;
      }
      if (el.type === "line" || el.type === "arrow") {
        return `<line x1="${el.x}" y1="${el.y}" x2="${el.x + (el.width || 0)}" y2="${el.y + (el.height || 0)}" stroke="${stroke}" stroke-width="${sw}" stroke-linecap="round" />`;
      }
      if (el.type === "text") {
        return `<text x="${el.x}" y="${el.y + (p.fontSize || 18)}" fill="${stroke}" font-size="${p.fontSize || 18}" font-family="sans-serif">${escapeXml(p.text || "")}</text>`;
      }
      return "";
    })
    .join("");

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${vw}" height="${vh}" viewBox="${vx} ${vy} ${vw} ${vh}"><title>${escapeXml(title)}</title><rect x="${vx}" y="${vy}" width="${vw}" height="${vh}" fill="#ffffff"/>${shapes}</svg>`;
}
