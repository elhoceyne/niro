---
name: niro-design-system
description: Canonical Material Design 3 Expressive UI/UX design system, Google Sans Flex typography, tonal container roles, primitives, and testing conventions for the Niro web application.
---

# Niro Design System (Material Design 3 Expressive)

Use this skill whenever designing, refactoring, or auditing UI components and pages in `/Users/macbook/Dev/niro/web/`.

## 1. Material Design 3 Color & Tonal Surface System
- **Seed & Brand Fidelity**: Keep Niro's blue brand seed (`#1d4ed8` light / `#2563eb` dark) alongside semantic theme tokens (`bg-surface`, `bg-surface-elevated`, `bg-canvas`, `text-foreground`, `text-muted`, `border-border`, `bg-primary`).
- **Tonal Surface Containers**: Express hierarchy through Material 3 tonal container separation instead of heavy shadows or dark SaaS chrome:
  - `bg-md-surface` (`#fafbff` light / `#0b0f17` dark) — canvas
  - `bg-md-surface-lowest` (`#ffffff` / `#0f141e`) — crisp elevated cards / inputs
  - `bg-md-surface-low` (`#f3f6fc` / `#131823`) — drawers, footers, secondary sections
  - `bg-md-surface-container` (`#edf1fa` / `#1b212e`) — standard tonal containers, table headers
  - `bg-md-surface-high` (`#e5ebf6` / `#232a39`) & `bg-md-surface-highest` (`#dce3f2` / `#2c3547`) — hover state layers & interactive chrome
  - `bg-md-primary-container` / `text-md-on-primary-container` — tonal featured highlights & icons
  - `bg-md-secondary-container` / `text-md-on-secondary-container` — tonal action buttons, active nav pills, filter chips
  - `border-md-outline-variant` — clean subtle outlines (`1px solid`)
- **Brand logos are locked**: Never alter `NiroBrand` (`web/src/Components/Brand/NiroBrand.jsx`) or `NiroLogo` (`web/src/Components/Brand/NiroLogo.jsx`). Keep `dir="ltr"` and zero `<text>` SVG elements inside logo marks as enforced by unit tests. Footer uses `NiroLogo` (`NIRO.` wordmark) only.

## 2. Material 3 Expressive Typography
- **Exclusive Display & Body Font (`--font-display`, `--font-sans`)**: `'Google Sans Flex', 'Noto Sans Arabic', system-ui, -apple-system, sans-serif`.
- **Expressive Variable Axes on Display Headings**: Apply `font-optical-sizing: auto` globally, high optical-size axes (`opsz` 96 / `ROND` 24 on `h1.font-display`, `opsz` 48 / `ROND` 16 on `h2.font-display`), and **reserve `font-bold` (700) strictly for large display text (`>= text-2xl` / `text-3xl`)**; use lighter weights (`font-medium` / `530–560`) at small sizes (`text-xs`–`text-lg`) so `Google Sans Flex` never looks chunky or fat.
- **RTL Arabic fallback**: `html[dir='rtl']` falls back cleanly to `'Noto Sans Arabic', 'Google Sans Flex', system-ui, sans-serif` (with `font-variation-settings: normal` on headings).
- **Tabular numerals (`.font-mono-num`)**: `'Google Sans Flex'` with `font-variant-numeric: tabular-nums; font-feature-settings: "tnum" 1;`.
- Never introduce `Inter`, `Newsreader`, `IBM Plex`, `Plus Jakarta Sans`, `Poppins`, or `JetBrains Mono`.
- Include `@media (prefers-reduced-motion: reduce)` handling in global CSS.

## 3. Shape Scale & Interactive Controls (Material 3 Expressive)
- **Buttons, Pills, Badges, Segmented Tabs & Search Bars**: Stadium pills (`rounded-full`) with expressive press morphing (`active:rounded-xl`) on buttons. Clear filled (`bg-primary text-on-primary`), tonal (`bg-md-secondary-container text-md-on-secondary-container`), and outlined (`border border-md-outline-variant bg-md-surface-lowest`) styles.
- **Cards & Tonal Containers**: Extra-large corner radii (`rounded-[24px]` / `rounded-[28px]` for hero panels, dialogs, auth sheets; `rounded-[20px]` for tables, KPI stat cards, and compact panels).
- **Form Inputs & Selects**: Clean `rounded-xl` or `rounded-2xl` outlined fields with `border-md-outline-variant bg-md-surface-lowest` and `focus:border-primary focus:ring-2 focus:ring-primary/15`.
- **Shared UI Primitives**: Always use `DataTable` (`web/src/Components/UI/DataTable.jsx`), `Primitives.jsx`, `Dialog.jsx` (preserving fixed dimensions `h-[min(85vh,800px)]` & `w-[min(...,calc(100vw-2rem))]`), `ActionButton`, and `IconButton` (preserving `h-8 w-8 p-0` for `size="icon"` and `inline-flex items-center justify-center`).

## 4. Cleanliness & Testing Integrity
- **No decorative gradient washes or glowing blur blobs**: Keep surfaces crisp M3 tonal containers or crisp bordered panels.
- **Sentence-case scannable UI**: Avoid cramped all-caps chrome (`uppercase tracking-widest`), `·` separator dots, and cluttered inline chrome.
- **Keep test selectors intact**: Preserve all `data-label` attributes on tables, dialogs, buttons, navigation items, and interactive controls for Playwright and Vitest predictability.
