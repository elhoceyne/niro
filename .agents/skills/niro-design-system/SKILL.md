---
name: niro-design-system
description: Canonical UI/UX design system, typography, primitives, anti-slop rules, and testing conventions for the Niro web application.
---

# Niro Design System

Use this skill whenever designing, refactoring, or auditing UI components and pages in `/Users/macbook/Dev/niro/web/`.

## 1. Non-Negotiable Brand Identity (Locked)
- **Color tokens are locked**: Never modify or replace the existing CSS color variables in `web/src/index.css` (`:root`, `[data-theme="light"]`, `[data-theme="dark"]`). Always use semantic theme tokens (`bg-surface`, `bg-surface-elevated`, `bg-background`, `text-foreground`, `text-muted`, `border-border`, `bg-primary`, etc.) rather than hardcoded hex/palette gradients.
- **Brand logos are locked**: Never alter `NiroBrand` (`web/src/Components/Brand/NiroBrand.jsx`) or `NiroLogo` (`web/src/Components/Brand/NiroLogo.jsx`). Keep `dir="ltr"` and zero `<text>` SVG elements inside logo marks as enforced by unit tests.

## 2. Typography System
- **Display headings (`--font-display`, `h1`–`h4`, `.font-display`)**: `'Newsreader', 'IBM Plex Sans Arabic', Georgia, serif` (editorial clarity; Arabic RTL falls back cleanly to `'IBM Plex Sans Arabic'`).
- **Body & UI copy (`--font-sans`)**: `'IBM Plex Sans', 'IBM Plex Sans Arabic', system-ui, -apple-system, sans-serif`.
- **Tabular numerals (`--font-mono`, `.font-mono-num`)**: `'IBM Plex Mono', ui-monospace, SFMono-Regular, monospace` with `font-variant-numeric: tabular-nums`.
- Do not introduce `Inter`, `Plus Jakarta Sans`, `Bricolage Grotesque`, or `JetBrains Mono`.
- Include `@media (prefers-reduced-motion: reduce)` handling in global CSS.

## 3. Shared UI Primitives (No One-Off Tables or Modals)
- **Tables**: Always use `DataTable` (`web/src/Components/UI/DataTable.jsx`) and table primitives from `web/src/Components/UI/Primitives.jsx`. Never build standalone hardcoded `<table>` markup for data views.
- **Modals**: Always use `Dialog` (`web/src/Components/UI/Dialog.jsx`) with its tested size tokens (`DIALOG_SIZES`) and `fixedHeight` stability (`h-[min(85vh,800px)]`) so modals never jump or resize after async fetches.
- **Buttons**: Always use `ActionButton` and `IconButton` with centered icon alignment and clear contrast against `bg-surface` / `bg-surface-elevated`.

## 4. Anti-Slop Rules
- **No decorative gradients**: Do not use `bg-gradient-to-*` washes or glowing blur blobs on surfaces, cards, photo placeholders, or overlays. Use crisp `bg-surface`, `bg-surface-elevated`, or solid translucent scrims (`bg-slate-950/75`).
- **No micro-eyebrow / middle-dot chrome**: Avoid `uppercase tracking-wide` table headers, tiny pill eyebrows (`rounded-full` category chips), and `·` separator dots between links or metadata items. Prefer sentence-case labels, clean spacing (`gap-4` / `gap-5`), and typographic accents (`border-s-2 border-primary ps-3`).
- **Restrained surfaces & borders**: Prefer `rounded-lg` and hairline `border border-border` without generic `shadow-2xs` card bloat or uniform rounded-xl SaaS card grids. Use list dividers, asymmetric splits, or flat structured rows where appropriate.
- **Keep test selectors intact**: Preserve all `data-label` attributes on tables, dialogs, buttons, and interactive controls for Playwright and Vitest predictability.
