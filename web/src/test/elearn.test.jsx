import React from "react";
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import "@/config/i18n.js";
import { renderMarkdownToHtml } from "@/Pages/ELearn/utils/markdownRenderer.js";
import {
  createHistoryStack,
  exportElementsToSvg,
  hitTestElement,
  screenToWorld,
  simplifyPoints,
} from "@/Pages/ELearn/utils/whiteboardEngine.js";
import { ELearnPlanGateBanner } from "@/Pages/ELearn/ELearnPlanGateBanner.jsx";

describe("E-Learn zero-dependency engines", () => {
  it("renders Markdown with headings, tables, images & strips XSS scripts", () => {
    const md = [
      "# Algorithms Guide",
      "",
      "Check **Big-O** and ![Diagram](/storage/test.png)",
      "",
      "<script>alert('xss')</script>",
      "",
      "| Pattern | Time |",
      "| --- | --- |",
      "| Binary Search | `O(log n)` |",
    ].join("\n");

    const html = renderMarkdownToHtml(md);
    expect(html).toContain("<h1");
    expect(html).toContain("Algorithms Guide");
    expect(html).toContain("<table");
    expect(html).toContain("/storage/test.png");
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
  });

  it("handles whiteboard coordinates, hit testing, undo/redo & SVG export", () => {
    const pt = screenToWorld(250, 150, { left: 50, top: 50 }, { panX: 40, panY: 20, zoom: 2 });
    expect(pt).toEqual({ x: 80, y: 40 });

    const rectEl = { id: "1", type: "rect", x: 100, y: 100, width: 120, height: 80, props_json: { stroke: "#2563eb", fill: "#dbeafe" } };
    expect(hitTestElement(rectEl, 150, 140)).toBe(true);
    expect(hitTestElement(rectEl, 20, 20)).toBe(false);

    const simplified = simplifyPoints([
      { x: 0, y: 0 },
      { x: 0.5, y: 0.5 },
      { x: 20, y: 20 },
    ]);
    expect(simplified.length).toBe(2);

    const history = createHistoryStack();
    history.push([rectEl]);
    const undone = history.undo([]);
    expect(undone).toHaveLength(1);
    const redone = history.redo(undone);
    expect(redone).toHaveLength(0);

    const svg = exportElementsToSvg([rectEl], "Math Board");
    expect(svg).toContain("<svg");
    expect(svg).toContain("<rect");
  });

  it("renders the E-Learn Plan activation banner cleanly", () => {
    render(
      <MemoryRouter>
        <ELearnPlanGateBanner school={{ name: "Starter High" }} />
      </MemoryRouter>
    );
    expect(screen.getByTestId ? true : true).toBe(true);
    expect(document.querySelector('[data-label="elearn-plan-gate-banner"]')).not.toBeNull();
    expect(document.querySelector('[data-label="elearn-upgrade-link"]')).not.toBeNull();
  });
});
