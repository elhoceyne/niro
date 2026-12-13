import { DEFAULT_GLOBAL_STYLES } from "./schema.js";

const SHADOW_PRESETS = {
  none: "none",
  sm: "0 1px 2px 0 rgba(15, 23, 42, 0.06)",
  md: "0 4px 12px -2px rgba(15, 23, 42, 0.1), 0 2px 4px -2px rgba(15, 23, 42, 0.06)",
  lg: "0 14px 30px -6px rgba(15, 23, 42, 0.14), 0 6px 12px -4px rgba(15, 23, 42, 0.07)",
  xl: "0 24px 48px -12px rgba(15, 23, 42, 0.2)",
};

const ANIMATION_CLASSES = new Set([
  "fade-in",
  "slide-up",
  "slide-down",
  "slide-left",
  "slide-right",
  "zoom-in",
]);

function formatBoxSide(value, unit = "px") {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "number") {
    return value === 0 ? "0" : `${value}${unit}`;
  }
  const str = String(value).trim();
  if (!str) return null;
  if (/^-?\d+(\.\d+)?$/.test(str)) {
    return Number(str) === 0 ? "0" : `${str}${unit}`;
  }
  return str;
}

export function boxToCss(box) {
  if (box === null || box === undefined || box === "") return "";
  if (typeof box === "number") return box === 0 ? "0" : `${box}px`;
  if (typeof box === "string") return box.trim();
  if (typeof box !== "object") return "";

  const unit = box.unit || "px";
  const top = formatBoxSide(box.top, unit);
  const right = formatBoxSide(box.right, unit);
  const bottom = formatBoxSide(box.bottom, unit);
  const left = formatBoxSide(box.left, unit);

  if (top === null && right === null && bottom === null && left === null) {
    return "";
  }

  return `${top ?? "0"} ${right ?? "0"} ${bottom ?? "0"} ${left ?? "0"}`;
}

function normalizeUnitValue(val, defaultUnit = "px") {
  if (val === null || val === undefined || val === "") return undefined;
  if (typeof val === "number") return val === 0 ? "0" : `${val}${defaultUnit}`;
  const str = String(val).trim();
  if (!str) return undefined;
  if (/^-?\d+(\.\d+)?$/.test(str)) {
    return Number(str) === 0 ? "0" : `${str}${defaultUnit}`;
  }
  return str;
}

function resolveMergedDeviceStyles(styles = {}, device = "desktop") {
  if (!styles || typeof styles !== "object") return {};
  const base = { ...styles };
  delete base.tablet;
  delete base.mobile;
  delete base.hover;

  if (device === "tablet" && styles.tablet && typeof styles.tablet === "object") {
    return mergeStyleLayers(base, styles.tablet);
  }

  if (device === "mobile") {
    let merged = base;
    if (styles.tablet && typeof styles.tablet === "object") {
      merged = mergeStyleLayers(merged, styles.tablet);
    }
    if (styles.mobile && typeof styles.mobile === "object") {
      merged = mergeStyleLayers(merged, styles.mobile);
    }
    return merged;
  }

  return base;
}

function mergeStyleLayers(base, override) {
  const out = { ...base };
  for (const [key, val] of Object.entries(override)) {
    if (val === undefined) continue;
    if (
      val &&
      typeof val === "object" &&
      !Array.isArray(val) &&
      base[key] &&
      typeof base[key] === "object" &&
      !Array.isArray(base[key])
    ) {
      out[key] = { ...base[key], ...val };
    } else {
      out[key] = val;
    }
  }
  return out;
}

function resolveShadow(shadow) {
  if (!shadow || shadow === "none") return shadow === "none" ? "none" : undefined;
  return SHADOW_PRESETS[shadow] || shadow;
}

function applyBackground(target, background, backgroundColor) {
  if (typeof background === "string" && background.trim()) {
    target.background = background.trim();
  } else if (background && typeof background === "object") {
    if (background.type === "gradient" && background.gradient) {
      target.background = background.gradient;
    } else {
      if (background.color) target.backgroundColor = background.color;
      if (background.image) {
        const imgUrl = background.image.startsWith("url(")
          ? background.image
          : `url("${background.image}")`;
        target.backgroundImage = imgUrl;
        target.backgroundPosition = background.position || "center center";
        target.backgroundSize = background.size || "cover";
        target.backgroundRepeat = background.repeat || "no-repeat";
      }
    }
  }

  if (backgroundColor && !target.backgroundColor) {
    target.backgroundColor = backgroundColor;
  }
}

function applySpacing(target, styles) {
  const paddingBox = boxToCss(styles.padding);
  if (paddingBox) target.padding = paddingBox;
  if (styles.paddingTop !== undefined) target.paddingTop = normalizeUnitValue(styles.paddingTop);
  if (styles.paddingRight !== undefined)
    target.paddingRight = normalizeUnitValue(styles.paddingRight);
  if (styles.paddingBottom !== undefined)
    target.paddingBottom = normalizeUnitValue(styles.paddingBottom);
  if (styles.paddingLeft !== undefined) target.paddingLeft = normalizeUnitValue(styles.paddingLeft);

  const marginBox = boxToCss(styles.margin);
  if (marginBox) target.margin = marginBox;
  if (styles.marginTop !== undefined) target.marginTop = normalizeUnitValue(styles.marginTop);
  if (styles.marginRight !== undefined) target.marginRight = normalizeUnitValue(styles.marginRight);
  if (styles.marginBottom !== undefined)
    target.marginBottom = normalizeUnitValue(styles.marginBottom);
  if (styles.marginLeft !== undefined) target.marginLeft = normalizeUnitValue(styles.marginLeft);
}

function applyBorderAndShadow(target, styles) {
  if (styles.border && typeof styles.border === "object") {
    const { style, width, color, radius } = styles.border;
    if (style && style !== "none") {
      target.borderStyle = style;
      if (width !== undefined) target.borderWidth = boxToCss(width) || normalizeUnitValue(width);
      if (color) target.borderColor = color;
    } else if (style === "none") {
      target.borderStyle = "none";
    }
    const r = boxToCss(radius);
    if (r) target.borderRadius = r;
  }

  if (styles.borderStyle) target.borderStyle = styles.borderStyle;
  if (styles.borderWidth !== undefined) {
    target.borderWidth = boxToCss(styles.borderWidth) || normalizeUnitValue(styles.borderWidth);
  }
  if (styles.borderColor) target.borderColor = styles.borderColor;
  if (styles.borderRadius !== undefined) {
    const r = boxToCss(styles.borderRadius);
    if (r) target.borderRadius = r;
  }

  const boxShadow = resolveShadow(styles.shadow || styles.boxShadow);
  if (boxShadow) target.boxShadow = boxShadow;
}

function applyTypography(target, styles) {
  const typo = styles.typography && typeof styles.typography === "object" ? styles.typography : {};
  const color = typo.color || styles.textColor || styles.color;
  if (color) target.color = color;

  const fontFamily = typo.fontFamily || styles.fontFamily;
  if (fontFamily) target.fontFamily = fontFamily;

  const fontSize = typo.fontSize ?? styles.fontSize;
  if (fontSize !== undefined) target.fontSize = normalizeUnitValue(fontSize);

  const fontWeight = typo.fontWeight || styles.fontWeight;
  if (fontWeight) target.fontWeight = fontWeight;

  const lineHeight = typo.lineHeight ?? styles.lineHeight;
  if (lineHeight !== undefined && lineHeight !== "") target.lineHeight = lineHeight;

  const letterSpacing = typo.letterSpacing ?? styles.letterSpacing;
  if (letterSpacing !== undefined) target.letterSpacing = normalizeUnitValue(letterSpacing);

  const textAlign = typo.textAlign || styles.textAlign;
  if (textAlign) target.textAlign = textAlign;

  const textTransform = typo.textTransform || styles.textTransform;
  if (textTransform) target.textTransform = textTransform;
}

function buildVisibilityClass(styles = {}) {
  const classes = [];
  if (styles.hidden) {
    classes.push("el-hidden");
  }
  const vis = styles.visibility && typeof styles.visibility === "object" ? styles.visibility : {};
  if (vis.hideDesktop) classes.push("el-hide-desktop");
  if (vis.hideTablet) classes.push("el-hide-tablet");
  if (vis.hideMobile) classes.push("el-hide-mobile");
  return classes.join(" ");
}

function buildAnimationClass(styles = {}) {
  const anim = styles.animation;
  const animName = typeof anim === "string" ? anim : anim?.name;
  if (!animName || animName === "none") return "";
  if (ANIMATION_CLASSES.has(animName)) {
    return `el-anim-${animName}`;
  }
  return `el-anim-${String(animName).replace(/[^a-z0-9-]/gi, "")}`;
}

export function sanitizeCustomCss(rawCss, scopeSelector) {
  if (!rawCss || typeof rawCss !== "string") return "";
  let cleaned = rawCss
    .replace(/<\s*\/?\s*style[^>]*>/gi, "")
    .replace(/@import\b[^;]*;?/gi, "")
    .replace(/expression\s*\([^)]*\)/gi, "")
    .replace(/javascript\s*:/gi, "")
    .replace(/behavior\s*:\s*[^;]+;?/gi, "")
    .replace(/-moz-binding\s*:\s*[^;]+;?/gi, "")
    .trim();

  if (!cleaned) return "";
  if (scopeSelector) {
    cleaned = cleaned.replace(/\bselector\b/g, scopeSelector);
  }
  return cleaned;
}

export function compileElementStyles(styles = {}, device = "desktop") {
  const merged = resolveMergedDeviceStyles(styles, device);
  const style = {};

  applyBackground(style, merged.background, merged.backgroundColor);
  applySpacing(style, merged);
  applyBorderAndShadow(style, merged);
  applyTypography(style, merged);

  if (merged.opacity !== undefined && merged.opacity !== "") {
    style.opacity = Number(merged.opacity);
  }
  if (merged.zIndex !== undefined && merged.zIndex !== "") {
    style.zIndex = Number(merged.zIndex);
  }
  if (merged.minHeight !== undefined) style.minHeight = normalizeUnitValue(merged.minHeight);
  if (merged.maxWidth !== undefined) style.maxWidth = normalizeUnitValue(merged.maxWidth);
  if (merged.width !== undefined) style.width = normalizeUnitValue(merged.width);
  if (merged.height !== undefined) style.height = normalizeUnitValue(merged.height);
  if (merged.overflow) style.overflow = merged.overflow;
  if (merged.backdropFilter) style.backdropFilter = merged.backdropFilter;

  const anim = merged.animation;
  if (anim && typeof anim === "object") {
    if (anim.duration) style.animationDuration = `${anim.duration}ms`;
    if (anim.delay) style.animationDelay = `${anim.delay}ms`;
  }

  for (const key of Object.keys(style)) {
    if (style[key] === undefined) {
      delete style[key];
    }
  }

  const visibilityClass = buildVisibilityClass(merged);
  const animationClass = buildAnimationClass(merged);
  const customCss = typeof merged.customCss === "string" ? merged.customCss : "";

  return {
    style,
    visibilityClass,
    animationClass,
    customCss,
  };
}

function camelToKebab(str) {
  return str.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);
}

function styleObjectToCssText(styleObj) {
  const entries = Object.entries(styleObj).filter(
    ([, v]) => v !== undefined && v !== null && v !== ""
  );
  if (entries.length === 0) return "";
  return entries.map(([k, v]) => `${camelToKebab(k)}: ${v};`).join(" ");
}

function compileDeltaRules(nodeStyles = {}, device) {
  const devicePatch = nodeStyles?.[device];
  if (!devicePatch || typeof devicePatch !== "object") return "";
  const { style } = compileElementStyles(devicePatch, "desktop");
  return styleObjectToCssText(style);
}

function compileHoverCss(selector, hoverStyles) {
  if (!hoverStyles || typeof hoverStyles !== "object") return "";
  const hoverObj = {};
  if (hoverStyles.backgroundColor) hoverObj.backgroundColor = hoverStyles.backgroundColor;
  if (hoverStyles.color) hoverObj.color = hoverStyles.color;
  if (hoverStyles.borderColor) hoverObj.borderColor = hoverStyles.borderColor;
  if (hoverStyles.opacity !== undefined && hoverStyles.opacity !== "") {
    hoverObj.opacity = hoverStyles.opacity;
  }
  const shadow = resolveShadow(hoverStyles.shadow || hoverStyles.boxShadow);
  if (shadow) hoverObj.boxShadow = shadow;

  const transforms = [];
  if (hoverStyles.scale) transforms.push(`scale(${hoverStyles.scale})`);
  if (hoverStyles.translateY) transforms.push(`translateY(${normalizeUnitValue(hoverStyles.translateY)})`);
  if (hoverStyles.transform) transforms.push(hoverStyles.transform);
  if (transforms.length > 0) hoverObj.transform = transforms.join(" ");

  const hoverCss = styleObjectToCssText(hoverObj);
  if (!hoverCss) return "";

  const duration = hoverStyles.transitionDuration || 220;
  return `${selector} { transition: all ${duration}ms cubic-bezier(0.4, 0, 0.2, 1); }\n${selector}:hover { ${hoverCss} }`;
}

function collectNodes(sections = []) {
  const nodes = [];
  for (const sec of sections) {
    if (!sec) continue;
    nodes.push({ kind: "section", node: sec });
    const cols = Array.isArray(sec.columns) ? sec.columns : [];
    for (const col of cols) {
      if (!col) continue;
      nodes.push({ kind: "column", node: col });
      const widgets = Array.isArray(col.widgets) ? col.widgets : [];
      for (const widget of widgets) {
        if (!widget) continue;
        nodes.push({ kind: "widget", node: widget });
      }
    }
  }
  return nodes;
}

export function buildResponsiveCss(sections = [], globalStyles = {}) {
  const gs = { ...DEFAULT_GLOBAL_STYLES, ...(globalStyles || {}) };
  const btnRadius =
    gs.buttonStyle === "pill"
      ? "9999px"
      : gs.buttonStyle === "square"
        ? "4px"
        : gs.borderRadius || "12px";

  const chunks = [];

  chunks.push(`
.el-page-root {
  --el-primary: ${gs.primaryColor};
  --el-secondary: ${gs.secondaryColor};
  --el-bg: ${gs.backgroundColor};
  --el-surface: ${gs.surfaceColor};
  --el-text: ${gs.textColor};
  --el-muted: ${gs.mutedTextColor};
  --el-heading-font: "${gs.headingFont}", system-ui, -apple-system, sans-serif;
  --el-body-font: "${gs.bodyFont}", system-ui, -apple-system, sans-serif;
  --el-radius: ${gs.borderRadius};
  --el-container-width: ${gs.containerMaxWidth};
  --el-btn-radius: ${btnRadius};
  background-color: var(--el-bg);
  color: var(--el-text);
  font-family: var(--el-body-font);
}
.el-page-root h1, .el-page-root h2, .el-page-root h3, .el-page-root h4, .el-page-root h5, .el-page-root h6 {
  font-family: var(--el-heading-font);
}
.el-container {
  max-width: var(--el-container-width);
  margin-left: auto;
  margin-right: auto;
  width: 100%;
}
.el-hidden { display: none !important; }
@media (min-width: 1025px) {
  .el-hide-desktop { display: none !important; }
}
@media (min-width: 768px) and (max-width: 1024px) {
  .el-hide-tablet { display: none !important; }
}
@media (max-width: 767px) {
  .el-hide-mobile { display: none !important; }
}
@keyframes elFadeIn { from { opacity: 0; } to { opacity: 1; } }
@keyframes elSlideUp { from { opacity: 0; transform: translateY(18px); } to { opacity: 1; transform: translateY(0); } }
@keyframes elSlideDown { from { opacity: 0; transform: translateY(-18px); } to { opacity: 1; transform: translateY(0); } }
@keyframes elSlideLeft { from { opacity: 0; transform: translateX(18px); } to { opacity: 1; transform: translateX(0); } }
@keyframes elSlideRight { from { opacity: 0; transform: translateX(-18px); } to { opacity: 1; transform: translateX(0); } }
@keyframes elZoomIn { from { opacity: 0; transform: scale(0.95); } to { opacity: 1; transform: scale(1); } }
.el-anim-fade-in { animation: elFadeIn 450ms ease-out both; }
.el-anim-slide-up { animation: elSlideUp 500ms ease-out both; }
.el-anim-slide-down { animation: elSlideDown 500ms ease-out both; }
.el-anim-slide-left { animation: elSlideLeft 500ms ease-out both; }
.el-anim-slide-right { animation: elSlideRight 500ms ease-out both; }
.el-anim-zoom-in { animation: elZoomIn 450ms ease-out both; }
`.trim());

  const tabletRules = [];
  const mobileRules = [];
  const customRules = [];

  for (const { kind, node } of collectNodes(sections)) {
    if (!node?.id) continue;
    const selector = `[data-el-id="${node.id}"]`;
    const styles = node.styles || {};

    const { style } = compileElementStyles(styles, "desktop");
    const baseCss = styleObjectToCssText(style);
    if (baseCss) {
      chunks.push(`${selector} { ${baseCss} }`);
    }

    if (kind === "column" && node.width) {
      tabletRules.push(`${selector} { flex-basis: ${node.width}%; max-width: ${node.width}%; }`);
      mobileRules.push(`${selector} { flex-basis: 100%; max-width: 100%; width: 100%; }`);
    }

    const hoverBlock = compileHoverCss(selector, styles.hover);
    if (hoverBlock) {
      chunks.push(hoverBlock);
    }

    const tabletCss = compileDeltaRules(styles, "tablet");
    if (tabletCss) {
      tabletRules.push(`${selector} { ${tabletCss} }`);
    }

    const mobileCss = compileDeltaRules(styles, "mobile");
    if (mobileCss) {
      mobileRules.push(`${selector} { ${mobileCss} }`);
    }

    const sanitizedCustom = sanitizeCustomCss(styles.customCss, selector);
    if (sanitizedCustom) {
      customRules.push(sanitizedCustom);
    }
  }

  if (tabletRules.length > 0) {
    chunks.push(`@media (max-width: 1024px) {\n  ${tabletRules.join("\n  ")}\n}`);
  }

  if (mobileRules.length > 0) {
    chunks.push(`@media (max-width: 767px) {\n  ${mobileRules.join("\n  ")}\n}`);
  }

  if (customRules.length > 0) {
    chunks.push(customRules.join("\n"));
  }

  return chunks.join("\n");
}
