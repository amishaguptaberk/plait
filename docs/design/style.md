# PLAIT member app style

The look we're after: a bright, calm health journal. A white canvas, soft blue-gray cards, near-black tight headings, quiet gray supporting text, and color used only to carry data.

This adapts a style reference taken from the Bevel marketing site (light theme) to PLAIT's mobile member app. We take the qualities only: whitespace, type rhythm, soft surfaces, restrained color. We use no Bevel name, logo, device renders or imagery. The PLAIT wordmark and logo mark stay.

The reference values were measured on a desktop landing page. Every size below is scaled for a 390px-wide phone screen, so don't copy the 64–80px display sizes into the app.

## Color

### Shell (almost entirely monochrome)

| Token | Value | Use |
|---|---|---|
| `--paper` | `#ffffff` | Page canvas, navigation, sheets |
| `--cloud` | `#ebf0f8` | Cards, inset surfaces, secondary buttons, icon fills |
| `--ink` | `#222326` | Headings, metric values, primary text |
| `--charcoal` | `#1f2025` | Primary pill buttons, dark blocks, PLAIT mark |
| `--body` | `#747679` | Supporting copy, helper text, units, timestamps |
| `--hairline` | `#e3e8f0` | Dividers inside lists only (cards have no border) |
| `--sky` | `linear-gradient(#d2e5ff, #fff9ee)` | Top-of-screen atmosphere on Today and Profile headers only |

### Strand accents (data only)

PLAIT's four strands keep their agreed hues (Move teal, Mend lilac, Mind rose, Maintain amber), tuned to the same soft, luminous saturation as the reference's metric colors.

| Strand | Token | Value | Tint (12% on white) |
|---|---|---|---|
| Move | `--move` | `#1fb8a6` | `#e4f6f4` |
| Mend | `--mend` | `#b9a6ff` | `#f4f1ff` |
| Mind | `--mind` | `#f4849f` | `#feeef2` |
| Maintain | `--maintain` | `#ffb52e` | `#fff5e2` |

Rules:
- Strand colors appear only in rings, chart lines, chart points, progress pips, small dots and tints. Never use them as a page background, a button fill or body text.
- Color is never the only signal. Every ring, chip and series also carries its strand name or icon in `--ink`.
- Numbers and labels on tints stay `--ink`. Strand colors fall below 4.5:1 contrast on white, so they are never used for text.

## Type

Use the system font, falling back to Inter: `-apple-system, BlinkMacSystemFont, "Inter", "Segoe UI", sans-serif`. Three weights only: 400, 500 and 600. Never set anything heavier than 600.

| Role | Size / line height | Weight | Tracking |
|---|---|---|---|
| Screen title | 34 / 36 | 600 | -1.0px (≈ -0.03em) |
| Metric value | 40 / 40, tabular numerals | 600 | -1.2px |
| Card heading | 22 / 24 | 600 | -0.4px |
| Section label | 17 / 20 | 600 | -0.2px |
| Body | 17 / 24 | 400 | 0 |
| Supporting (`--body`) | 15 / 21 | 400 | 0 |
| Button / nav | 16 / 22 | 500 | 0 |
| Caption, units, source line | 12 / 14 | 400 | 0 |

- Headings are tight and compact, so they read like product labels. Supporting copy is soft gray with generous line height, and never black or bold.
- Metric value and unit sit on one baseline, with the unit in `--body` 15/21 (for example "**42** ng/mL").

## Space and shape

- 8px base grid. Screen side padding 20px. Gap between elements 16px. Gap between sections 40px (scaled from the reference's 80px desktop rhythm).
- Cards: `--cloud`, radius 24px, padding 20px, no border, no shadow.
- Pills and chips: radius 9999px. Buttons: radius 128px, height 48px, padding 12px 20px.
  - Primary: `--charcoal` fill with `--cloud` label.
  - Secondary: `--cloud` fill with `--ink` label.
  - No square buttons.
- Images and document page previews: radius 16px, lifted with `0 0 16px -8px rgba(0,0,0,.25)`. That is the only shadow outside sheets.
- Bottom sheets: `--paper`, top radius 32px, shadow `0 2px 16px rgba(0,0,0,.15)`.
- Floating tab bar: `--paper` at 88% opacity, 16px backdrop blur, radius 32px, inset 12px from the screen edges.

## Motion (the "smooth" part)

- Every transition is interruptible and uses ease-out curves. Nothing bounces on data.
  - Taps and state changes: 160ms.
  - Cards and list insertions: 240ms.
  - Sheets: a spring with no overshoot, about 300ms.
- Rings and charts draw in once on first view (500ms ease-out) and never replay on re-render.
- A newly confirmed observation fades its point into the chart (240ms), so the "chart updates after confirmation" moment is visible.
- Pressing a pill scales it to 0.97. Nothing scales on hover.
- `prefers-reduced-motion`: drop every transform and keep only 120ms opacity fades.

## PLAIT-specific components

- **Strand ring:** four thin arcs, 6px stroke on a `--cloud` track, one per strand. It shows the self-reported starting score and always carries the label "Self-reported starting score · [date]" under it. There is no other summary ring or overall health score.
- **Metric card:** label (section label), value plus unit (metric value), then a caption line with the date or timeframe and the source. A single reading shows as one dot with no line. A trend line appears only for a comparable series.
- **Source chip:** a neutral `--cloud` pill with an ink icon, one per source type: Self-reported, From [document] p.[n], Logged, Weaver, AI suggestion. Source types are never shown in strand colors, so the source never reads as a strand.
- **Proposal card:** `--cloud` card with a strand dot, activity name (card heading), duration, where and cost on one supporting line, and a one-sentence reason. Accept is a charcoal pill. Replace and Remove are quiet text buttons. Proposed cards carry a "Proposed" caption until she accepts.
- **Extraction review row:** the document page preview on the left (16px radius, lifted), and the value, unit and date on the right. Flags appear as small amber-tinted chips with ink text. The actions are Accept, Edit and Exclude.

## Don'ts

- No Bevel branding, device renders, rating strips, partner rows or download prompts. Those belong to a marketing site, not our app.
- No dark theme in the member app.
- No saturated backgrounds, no borders on cards, and no heavy shadows.
- No headings heavier than 600, and no 64–80px display type on mobile.
- No metric shown without its unit, date or timeframe, and source.
