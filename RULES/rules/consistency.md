# CrestFlow UI & Design Consistency Rulebook (`consistency.md`)

**MANDATORY FOR EVERY CODING AGENT** (Claude Code, Antigravity, Codex, Cursor, Ralph, or any subagent).  
This file is the **single source of truth** for workspace resolution, scaling, spacing, typography, and color consistency across **every page and component** in CrestFlow.

> **Override Rule:** No agent may alter the locked resolution, scaling constants, gaps, card sizes, font stack, or color palette unless the user **explicitly asks** for that specific change in the current prompt.

---

## 1. Locked Dashboard Resolution, Ratio & Viewport Scale

All authenticated pages run inside `WorkspaceShell` (`src/components/layout/WorkspaceShell.tsx`), which enables `useViewportScale(true)` (`src/lib/viewportScale.ts`) and applies `.cf-workspace-scaled`.

### Immutable Scale Constants (`src/lib/viewportScale.ts`)
- `BASELINE_WIDTH = 1707`
- `BASELINE_HEIGHT = 934`
- `BASELINE_SCALE = 1.2`
- `BASE_FONT_PX = 16` (`19.2px` root font-size at `1707x934`)
- `DESKTOP_MIN_WIDTH = 1024`
- `MIN_SCALE = 0.72`
- `MAX_SCALE = 1.45`

**Strict Rules:**
1. **NEVER** modify `BASELINE_WIDTH`, `BASELINE_HEIGHT`, `BASELINE_SCALE`, `BASE_FONT_PX`, `DESKTOP_MIN_WIDTH`, `MIN_SCALE`, `MAX_SCALE`, or `computeViewportScale()` in `src/lib/viewportScale.ts`.
2. **NEVER** modify `DEFAULT_LAYOUT_TUNER` in `src/lib/layoutTuner.ts` or the `.cf-workspace-scaled` scaling rules in `src/index.css`.
3. **Every page must match the Dashboard's resolution & container.** Every route rendered by `AppRouterView` (`DashboardTab`, `ClientsTab`, `InvoiceTab`, `WorkLogTab`, `ReviewsTab`, `UtilsPage`, `ProfilePage`, `BillingPage`, `PricingPage`, `PortfolioEditorPage`, `AdminTab`, and legal/settings pages) MUST use the exact same outer container structure as `DashboardTab`:
   - Class: `cf-dash-allo-inside cf-tune-dash-root p-4 md:p-8 pt-1 md:pt-2 pb-6 max-w-[1440px] mx-auto space-y-6 w-full min-w-0`
   - Do **not** invent custom `max-w-*` wrappers (e.g., `max-w-5xl`, `max-w-6xl`, `max-w-[1200px]`) that break alignment with `GlobalHeader` and `DashboardTab`.
   - At desktop (`>= 1024px`), `.cf-workspace-scaled .max-w-[1440px]` resolves to `max-width: min(98vw, calc(var(--cf-tune-max-w, 1230px) * var(--cf-ui-scale, 1.2)))` (`1476px` at `1.2x` baseline) with `padding-left` / `padding-right` = `calc(var(--cf-tune-side-px, 12px) * var(--cf-geo-scale, 1))`.

---

## 2. Locked Gaps, Padding & Card Geometry (Match Dashboard Across All Pages)

All pages must match the calibrated geometry from `DEFAULT_LAYOUT_TUNER` (`src/lib/layoutTuner.ts`), `src/index.css`, and `src/components/dashboard/dashboard-hero-kpi.css`.

### Calibrated Dimensions (1.0x `geoScale` at `1707x934`)
| Property | Token / Class | Locked Default |
|---|---|---|
| Container max width | `--cf-tune-max-w` | `1230px` (scaled by `--cf-ui-scale: 1.2`) |
| Side padding | `--cf-tune-side-px` | `12px` (scaled by `--cf-geo-scale`) |
| Header top / bottom pad | `--cf-tune-header-pt` / `--cf-tune-header-pb` | `30px` / `20px` (scaled by `--cf-geo-scale`) |
| Page top pad | `--cf-tune-dash-pt` (`.cf-tune-dash-root`) | `12px` (scaled by `--cf-geo-scale`) |
| Grid / column gap | `--cf-tune-grid-gap` (`.cf-tune-row-1`, `.cf-tune-row-2`, `.cf-tune-kpi-grid`) | `32px` (scaled by `--cf-geo-scale`) |
| Vertical row gap | `--cf-tune-row-gap` (`.cf-tune-row-2`, `.cf-tune-row-3`) | `18px` (scaled by `--cf-geo-scale`) |
| Bubble / card padding | `--cf-tune-bubble-p` (`.cf-tune-bubble-pad`) | `26px` (scaled by `--cf-geo-scale`) |
| KPI / metric card padding | `--cf-tune-kpi-p` (`.cf-dash-kpi-card`, `.cf-dash-kpi-hero`) | `26px` (scaled by `--cf-geo-scale`) |
| KPI / metric card min-height | `--cf-tune-kpi-min-h` | `160px` (scaled by `--cf-geo-scale`) |
| Bubble / card radius | `--cf-tune-radius` | `44px` (scaled by `--cf-geo-scale`) |
| Superellipse curve | `--cf-tune-g2` | `corner-shape: superellipse(2)` |
| Chart height / bar width / cap | `chartHeight` / `barWidth` / `barCapRadius` | `270px` (scaled) / `48px` / `8px` |
| Lower panel max height | `--cf-tune-lower-h` | `230px` (scaled by `--cf-geo-scale`) |

**Strict Rules:**
1. **Reuse Dashboard card & spacing classes** (`.cf-dash-bubble`, `.cf-dash-kpi-card`, `.cf-dash-kpi-hero`, `.cf-tune-bubble-pad`, `.cf-tune-row-1`, `.cf-tune-row-2`, `.cf-tune-row-3`) on other pages instead of creating ad-hoc `rounded-xl`, `rounded-2xl`, `p-4`, or `gap-3` card styles.
2. **Scale pixel-calibrated heights** with `resolveEffectiveGeoScale(layoutTuner, viewportDims.w, viewportDims.h)` or `--cf-geo-scale` CSS `calc(...)` so every page shrinks/grows identically across browsers and viewports.
3. **Never** add custom scrollbar widths, sticky offsets, or extra outer wrappers that desynchronize horizontal alignment with `GlobalHeader`.

---

## 3. Strict Font Lock (No Other Fonts Permitted)

**Allowed Font Stack ONLY:**
`"Allo", "Inter", system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif`
- `"Allo"` is loaded via `import 'allo-font'` in `src/main.tsx`.
- `"Inter"` (weights `400`, `600`) is self-hosted in `src/index.css` (`/fonts/inter-400.woff2`, `/fonts/inter-600.woff2`).

### Locked Typography Roles (`src/components/dashboard/dashboard-hero-kpi.css`)
- **Headings (`h1`, `h2`, `h3`, `.cf-dash-hero-title`, `.cf-dash-allo-heading`):**
  - `font-family: "Allo", "Inter", system-ui, -apple-system, sans-serif;`
  - `font-weight: 700;`
  - `font-variation-settings: "ROND" var(--cf-tune-rond-head, 12);`
  - `letter-spacing: -0.025em;`
- **Subheadings (`.cf-dash-hero-sub`, `.cf-dash-allo-sub`):**
  - `font-weight: 560;`
  - `font-variation-settings: "ROND" 60;`
  - `letter-spacing: -0.01em;`
- **Body, Buttons, Inputs, Textareas, Editors (`.cf-dash-allo-inside`, `.cf-workspace-scaled button/input/textarea/.bn-container/.bn-editor`):**
  - `font-variation-settings: "ROND" var(--cf-tune-rond-body, 82);`
- **KPI / Table Numerals (`.cf-dash-allo-num`, `.cf-num-anim-root`):**
  - `font-weight: 760;`
  - `font-variation-settings: "ROND" 45;`
  - `font-variant-numeric: tabular-nums;`
  - `line-height: 1.05;`
  - `letter-spacing: -0.02em;`

**Strict Rules:**
1. **NO OTHER FONTS.** Do not add, import, or reference any other font family (e.g., `Anton`, `JetBrains Mono`, `DM Serif Display`, `Spectral`, `Poppins`, `Roboto`, or new Google Fonts / `@font-face` rules) unless explicitly requested by the user.
2. Do not hardcode `font-mono` expecting a monospace font—`--font-sans`, `--font-display`, and `--font-mono` in `src/index.css` are locked to the `Inter` / `Allo` stack. Use `tabular-figures` / `font-variant-numeric: tabular-nums` for aligned numbers.

---

## 4. Strict Color Palette Lock (No Other Colors Permitted)

The **single source of truth** for all colors is `src/styles/tokens.css` (Variation 5: Light Monochrome Studio) and `src/index.css` (`@theme` with `--color-*: initial`).

### Approved Primitive Palette (`src/styles/tokens.css`)
| Primitive Variable | Hex | Purpose |
|---|---|---|
| `--c-bg` | `#FFFFFF` | App background, secondary button bg, input bg |
| `--c-surface` | `#F7F7F8` | Card / bubble / table header / hover surface |
| `--c-surface-2` | `#EFEFF1` | Pill hover, draft badge, subtle chip surface |
| `--c-border` | `#E4E4E7` | Default 1px borders and table dividers |
| `--c-border-str` | `#D4D4D8` | Strong borders and scrollbar thumb |
| `--c-ink` | `#111111` | Primary text, hero card bg, primary button bg, active pill bg |
| `--c-ink-hover` | `#27272A` | Primary button hover bg |
| `--c-muted` | `#52525B` | Secondary text, inactive pills, table headers |
| `--c-subtle` | `#71717A` | Input placeholders and subtle metadata |
| `--c-red` | `#E1002D` | Critical actions, overdue badges, input errors |

**Strict Rules:**
1. **NO OTHER COLORS.** Never introduce new hex values, RGB/HSL values, or Tailwind default palette classes (`bg-blue-*`, `text-emerald-*`, `bg-amber-*`, `bg-zinc-*`, `#0B0B0E`, `#E0002B`, `#FFC145`, `#2DD4A0`, etc.) unless the user explicitly asks for them.
2. **Use semantic tokens only** in components (`bg-bg-app`, `bg-bg-surface`, `bg-bg-surface-raised`, `text-text-primary`, `text-text-secondary`, `border-border-default`, `bg-btn-primary-bg`, `text-btn-primary-fg`, `bg-badge-overdue-bg`, etc.). Never hardcode raw hex values in `.tsx` files.
3. **Maintain contrast:** Never pair dark text on dark surfaces or light text on light surfaces. On `--c-ink` (`#111111`) or `--c-red` (`#E1002D`) backgrounds, text must be `#FFFFFF` (`--c-bg` / `--text-on-accent`).

---

## 5. Multi-Agent Verification Gate (Required Before Finishing Any UI Task)

Before any agent marks a UI task complete, it must verify and report:
1. **Resolution & Scale Lock:** `src/lib/viewportScale.ts` and `src/lib/layoutTuner.ts` constants are untouched; page uses `.max-w-[1440px]` + `.cf-tune-dash-root` parity.
2. **Gaps & Geometry Parity:** Cards, grids, padding, and radii match Section 2 (`32px` grid gap, `18px` row gap, `26px` card padding, `44px` superellipse radius).
3. **Font Lock:** Zero unapproved fonts added; only `Allo` / `Inter` stack used.
4. **Color Lock:** Zero unapproved colors or raw hexes added; only `src/styles/tokens.css` tokens used.
5. **Automated Checks:** Run `npm run lint`, `npm run check:colors`, `npm run check:contrast`, `npm run check:rules`, and `npm run build`.
