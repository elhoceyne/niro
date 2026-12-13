import React from "react";

export const SHAPE_DIVIDERS = {
  none: {
    id: "none",
    label: "None",
    viewBox: "0 0 1200 120",
    paths: [],
  },
  waves: {
    id: "waves",
    label: "Waves",
    viewBox: "0 0 1200 120",
    paths: [
      {
        d: "M0,0V46.29c47.79,22.2,103.59,32.17,158,28,70.36-5.37,136.33-33.31,206.8-37.5C438.64,32.43,512.34,53.67,583,72.05c69.27,18,138.3,24.88,209.4,13.08,36.15-6,69.85-17.84,104.45-29.34C989.49,25,1113-14.29,1200,52.47V120H0Z",
        opacity: 1,
      },
    ],
    invertPaths: [
      {
        d: "M0,0V15.81C13,36.92,27.64,56.86,47.69,72.05,99.41,111.27,165,111,224.58,91.58c31.15-10.15,60.09-26.07,89.67-39.8,40.92-19,84.73-46,130.83-49.67,36.26-2.85,70.9,9.42,98.6,31.56,31.77,25.39,62.32,62,103.63,73,40.44,10.79,81.35-6.69,119.13-24.28s75.16-39,116.92-43.05c59.73-5.85,113.28,22.88,168.9,38.84,30.2,8.66,59,6.17,87.09-7.5,22.43-10.89,48-26.93,60.65-49.24V120H0Z",
        opacity: 1,
      },
    ],
  },
  curve: {
    id: "curve",
    label: "Curve",
    viewBox: "0 0 1200 120",
    paths: [
      {
        d: "M600,112.77C268.63,112.77,0,65.52,0,7.23V120H1200V7.23C1200,65.52,931.37,112.77,600,112.77Z",
        opacity: 1,
      },
    ],
    invertPaths: [
      {
        d: "M0,120V0C0,0,296,95,600,95S1200,0,1200,0v120Z",
        opacity: 1,
      },
    ],
  },
  tilt: {
    id: "tilt",
    label: "Tilt",
    viewBox: "0 0 1200 120",
    paths: [
      {
        d: "M1200,0L0,120H1200Z",
        opacity: 1,
      },
    ],
    invertPaths: [
      {
        d: "M0,0L1200,120H0Z",
        opacity: 1,
      },
    ],
  },
  mountains: {
    id: "mountains",
    label: "Mountains",
    viewBox: "0 0 1200 120",
    paths: [
      {
        d: "M0,120L240,36L460,96L740,18L980,88L1200,28V120Z",
        opacity: 0.35,
      },
      {
        d: "M0,120L180,58L410,104L660,38L920,98L1200,48V120Z",
        opacity: 1,
      },
    ],
    invertPaths: [
      {
        d: "M0,0L240,84L460,24L740,102L980,32L1200,92V120H0Z",
        opacity: 1,
      },
    ],
  },
  triangle: {
    id: "triangle",
    label: "Triangle",
    viewBox: "0 0 1200 120",
    paths: [
      {
        d: "M600,20L0,120H1200Z",
        opacity: 1,
      },
    ],
    invertPaths: [
      {
        d: "M0,0L600,100L1200,0V120H0Z",
        opacity: 1,
      },
    ],
  },
  drops: {
    id: "drops",
    label: "Drops",
    viewBox: "0 0 1200 120",
    paths: [
      {
        d: "M0,120V60C60,60,90,10,150,10S240,60,300,60,390,10,450,10,540,60,600,60,690,10,750,10,840,60,900,60,990,10,1050,10,1140,60,1200,60V120Z",
        opacity: 1,
      },
    ],
    invertPaths: [
      {
        d: "M0,120V20C60,20,90,90,150,90S240,20,300,20,390,90,450,90,540,20,600,20,690,90,750,90,840,20,900,20,990,90,1050,90,1140,20,1200,20V120Z",
        opacity: 1,
      },
    ],
  },
  book: {
    id: "book",
    label: "Book",
    viewBox: "0 0 1200 120",
    paths: [
      {
        d: "M600,88C430,88,220,24,0,0V120H1200V0C980,24,770,88,600,88Z",
        opacity: 1,
      },
    ],
    invertPaths: [
      {
        d: "M600,24C430,24,220,88,0,112V120H1200V112C980,88,770,24,600,24Z",
        opacity: 1,
      },
    ],
  },
};

export function ShapeDivider({
  type = "none",
  color = "#ffffff",
  height = 64,
  flip = false,
  invert = false,
  position = "bottom",
  className = "",
}) {
  const shape = SHAPE_DIVIDERS[type];
  if (!type || type === "none" || !shape || !shape.paths?.length) {
    return null;
  }

  const activePaths = invert && shape.invertPaths?.length ? shape.invertPaths : shape.paths;
  const parsedHeight = Number(height);
  const safeHeight = Number.isFinite(parsedHeight) && parsedHeight > 0 ? parsedHeight : 64;

  const transforms = [];
  if (position === "top") transforms.push("rotate(180deg)");
  if (flip) transforms.push("scaleX(-1)");

  const wrapperStyle = {
    position: "absolute",
    left: 0,
    right: 0,
    [position === "top" ? "top" : "bottom"]: 0,
    width: "100%",
    height: `${safeHeight}px`,
    overflow: "hidden",
    lineHeight: 0,
    pointerEvents: "none",
    zIndex: 1,
    transform: transforms.length > 0 ? transforms.join(" ") : undefined,
  };

  const svgStyle = {
    position: "relative",
    display: "block",
    width: "calc(100% + 1.3px)",
    height: `${safeHeight}px`,
  };

  return React.createElement(
    "div",
    {
      className: `el-shape-divider el-shape-divider-${position} ${className}`.trim(),
      style: wrapperStyle,
      "aria-hidden": "true",
    },
    React.createElement(
      "svg",
      {
        viewBox: shape.viewBox,
        preserveAspectRatio: "none",
        style: svgStyle,
        xmlns: "http://www.w3.org/2000/svg",
      },
      activePaths.map((path, index) =>
        React.createElement("path", {
          key: `${type}-${index}`,
          d: path.d,
          fill: color || "#ffffff",
          fillOpacity: path.opacity ?? 1,
        })
      )
    )
  );
}
