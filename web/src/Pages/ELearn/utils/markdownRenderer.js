import { resolveELearnAssetUrl } from "@/services/elearn.js";

function escapeHtml(raw) {
  return String(raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function sanitizeHref(url) {
  const trimmed = String(url ?? "").trim();
  if (!trimmed) return "#";
  if (/^(https?:|mailto:|tel:|\/|#)/i.test(trimmed)) {
    return escapeHtml(trimmed);
  }
  return "#";
}

function renderInline(escaped) {
  let out = escaped;

  const codeSpans = [];
  out = out.replace(/`([^`]+)`/g, (_, code) => {
    const idx = codeSpans.length;
    codeSpans.push(
      `<code class="rounded-md bg-md-surface-container px-1.5 py-0.5 font-mono text-[0.85em] text-primary">${code}</code>`
    );
    return `@@NIROCODE${idx}@@`;
  });

  // Images: ![alt](url)
  out = out.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt, src) => {
    const resolved = resolveELearnAssetUrl(src.replace(/&amp;/g, "&"));
    const safeSrc = /^(https?:|data:image\/|blob:|\/)/i.test(resolved) ? escapeHtml(resolved) : "";
    if (!safeSrc) return "";
    return `<figure class="my-4 overflow-hidden rounded-2xl border border-md-outline-variant bg-md-surface-container"><img src="${safeSrc}" alt="${alt}" loading="lazy" class="max-h-[480px] w-full object-contain bg-canvas" />${alt ? `<figcaption class="px-3 py-1.5 text-xs text-muted">${alt}</figcaption>` : ""}</figure>`;
  });

  // Links: [text](url)
  out = out.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, url) => {
    const href = sanitizeHref(url.replace(/&amp;/g, "&"));
    const external = /^https?:/i.test(href);
    return `<a href="${href}"${external ? ' target="_blank" rel="noopener noreferrer"' : ""} class="font-medium text-primary underline decoration-primary/40 underline-offset-2 hover:text-primary-hover">${label}</a>`;
  });

  // Bold + italic
  out = out.replace(/\*\*\*(.+?)\*\*\*/g, "<strong><em>$1</em></strong>");
  out = out.replace(/\*\*(.+?)\*\*/g, '<strong class="font-semibold text-foreground">$1</strong>');
  out = out.replace(/__(.+?)__/g, '<strong class="font-semibold text-foreground">$1</strong>');
  out = out.replace(/\*(?!\s)(.+?)(?!\s)\*/g, "<em>$1</em>");
  out = out.replace(/~~(.+?)~~/g, "<del class=\"opacity-70\">$1</del>");

  // Restore inline code spans
  out = out.replace(/@@NIROCODE(\d+)@@/g, (_, idx) => codeSpans[Number(idx)] ?? "");

  return out;
}

function isTableSeparator(line) {
  return /^\s*\|?(\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?\s*$/.test(line);
}

function splitTableRow(line) {
  return line
    .trim()
    .replace(/^\|/, "")
    .replace(/\|$/, "")
    .split("|")
    .map((c) => c.trim());
}

/**
 * Pure zero-dependency XSS-safe Markdown-to-HTML renderer.
 * Supports headings, paragraphs, bold/italic/strike, inline & fenced code,
 * blockquotes, ordered/unordered/task lists, tables, links, and images.
 */
export function renderMarkdownToHtml(markdown) {
  const text = String(markdown ?? "").replace(/\r\n/g, "\n");
  if (!text.trim()) return "";

  const lines = text.split("\n");
  const blocks = [];
  let i = 0;

  while (i < lines.length) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Fenced code block ```lang
    if (trimmed.startsWith("```")) {
      const lang = escapeHtml(trimmed.slice(3).trim());
      const codeLines = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith("```")) {
        codeLines.push(escapeHtml(lines[i]));
        i++;
      }
      i++; // skip closing fence
      blocks.push(
        `<pre class="my-4 overflow-x-auto rounded-2xl border border-md-outline-variant bg-slate-950 p-4 font-mono text-xs leading-relaxed text-slate-100"${lang ? ` data-lang="${lang}"` : ""}><code>${codeLines.join("\n")}</code></pre>`
      );
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push('<hr class="my-6 border-md-outline-variant" />');
      i++;
      continue;
    }

    // Heading #..######
    const headingMatch = trimmed.match(/^(#{1,6})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const sizes = {
        1: "mt-6 mb-3 font-display text-2xl font-bold text-foreground",
        2: "mt-5 mb-2.5 font-display text-xl font-bold text-foreground",
        3: "mt-4 mb-2 font-display text-lg font-semibold text-foreground",
        4: "mt-3 mb-1.5 text-base font-semibold text-foreground",
        5: "mt-3 mb-1 text-sm font-semibold text-foreground",
        6: "mt-2 mb-1 text-xs font-semibold uppercase tracking-wider text-muted",
      };
      blocks.push(`<h${level} class="${sizes[level]}">${renderInline(escapeHtml(headingMatch[2]))}</h${level}>`);
      i++;
      continue;
    }

    // Blockquote >
    if (trimmed.startsWith(">")) {
      const quoteLines = [];
      while (i < lines.length && lines[i].trim().startsWith(">")) {
        quoteLines.push(renderInline(escapeHtml(lines[i].trim().replace(/^>\s?/, ""))));
        i++;
      }
      blocks.push(
        `<blockquote class="my-4 rounded-e-2xl border-s-4 border-primary bg-md-primary-container/35 px-4 py-3 text-sm text-foreground">${quoteLines.join("<br />")}</blockquote>`
      );
      continue;
    }

    // Markdown table
    if (trimmed.includes("|") && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const headers = splitTableRow(rawLine);
      i += 2; // skip header + separator
      const rows = [];
      while (i < lines.length && lines[i].trim().includes("|") && lines[i].trim() !== "") {
        rows.push(splitTableRow(lines[i]));
        i++;
      }
      const thead = `<thead><tr class="border-b border-md-outline-variant bg-md-surface-container">${headers
        .map((h) => `<th class="px-3.5 py-2.5 text-start text-xs font-semibold text-foreground">${renderInline(escapeHtml(h))}</th>`)
        .join("")}</tr></thead>`;
      const tbody = `<tbody>${rows
        .map(
          (r) =>
            `<tr class="border-b border-md-outline-variant/60 last:border-b-0">${headers
              .map((_, cIdx) => `<td class="px-3.5 py-2 text-xs text-foreground">${renderInline(escapeHtml(r[cIdx] ?? ""))}</td>`)
              .join("")}</tr>`
        )
        .join("")}</tbody>`;
      blocks.push(
        `<div class="my-4 overflow-x-auto rounded-2xl border border-md-outline-variant bg-md-surface-lowest"><table class="w-full border-collapse text-start">${thead}${tbody}</table></div>`
      );
      continue;
    }

    // Unordered or Task List
    if (/^[-*+]\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^[-*+]\s+/.test(lines[i].trim())) {
        const content = lines[i].trim().replace(/^[-*+]\s+/, "");
        const taskMatch = content.match(/^\[( |x|X)\]\s+(.+)$/);
        if (taskMatch) {
          const checked = taskMatch[1].toLowerCase() === "x";
          items.push(
            `<li class="flex items-start gap-2"><input type="checkbox" disabled ${checked ? "checked" : ""} class="mt-1 h-3.5 w-3.5 accent-primary" /><span>${renderInline(escapeHtml(taskMatch[2]))}</span></li>`
          );
        } else {
          items.push(`<li class="ms-5 list-disc">${renderInline(escapeHtml(content))}</li>`);
        }
        i++;
      }
      blocks.push(`<ul class="my-3 space-y-1.5 text-sm leading-relaxed text-foreground">${items.join("")}</ul>`);
      continue;
    }

    // Ordered List
    if (/^\d+\.\s+/.test(trimmed)) {
      const items = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        const content = lines[i].trim().replace(/^\d+\.\s+/, "");
        items.push(`<li class="ms-5 list-decimal">${renderInline(escapeHtml(content))}</li>`);
        i++;
      }
      blocks.push(`<ol class="my-3 space-y-1.5 text-sm leading-relaxed text-foreground">${items.join("")}</ol>`);
      continue;
    }

    // Paragraph (consume consecutive plain lines)
    const paraLines = [];
    while (
      i < lines.length &&
      lines[i].trim() !== "" &&
      !lines[i].trim().startsWith("```") &&
      !/^#{1,6}\s+/.test(lines[i].trim()) &&
      !lines[i].trim().startsWith(">") &&
      !/^[-*+]\s+/.test(lines[i].trim()) &&
      !/^\d+\.\s+/.test(lines[i].trim())
    ) {
      paraLines.push(renderInline(escapeHtml(lines[i])));
      i++;
    }
    blocks.push(`<p class="my-3 text-sm leading-7 text-foreground">${paraLines.join("<br />")}</p>`);
  }

  return blocks.join("\n");
}
