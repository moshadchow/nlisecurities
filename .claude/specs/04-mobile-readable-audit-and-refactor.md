# Role and objective

Act as a Senior Frontend Architect and Mobile UI/UX Engineer specializing in financial and capital-market web applications.

Audit and improve the mobile and small-screen experience (`< 768px`) of this React + Vite application. Prioritize readable typography, high contrast, stable ticker motion, usable carousels, scrollable financial data tables, and legible Recharts visualizations—without changing desktop layouts (`>= 992px`) or business logic.

# Constraints

- Preserve the existing design system and use/extend CSS custom properties for color, type, spacing, radii, shadows, and z-index.
- Do not hardcode new color, font-size, or spacing values when an appropriate design token exists; add semantic tokens where needed.
- Keep CSS overrides scoped and compatible with Bootstrap, Slick, Swiper, and Recharts. Avoid `!important` except where a third-party inline style makes it necessary.
- Confirm `index.html` includes:

```html
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
```

Do not disable zoom.
- Respect `prefers-reduced-motion`.
- Preserve keyboard accessibility, focus states, semantic markup, and existing desktop breakpoints.

# Required mobile improvements

## 1. Typography and legibility

- Define or refine fluid type tokens with `clamp()`.
- Ensure normal body copy is at least `0.9375rem` (15px) on mobile; use `1rem` where density allows.
- Use responsive heading sizes, for example `clamp(1.35rem, 5vw, 2.25rem)`, with mobile line-height around `1.2–1.25`.
- Prevent long headlines and labels from clipping using appropriate `overflow-wrap`, `word-break`, and container sizing.
- Apply readable font rendering defaults where appropriate:

```css
-webkit-font-smoothing: antialiased;
-moz-osx-font-smoothing: grayscale;
text-rendering: optimizeLegibility;
```

- Apply `font-variant-numeric: tabular-nums` to financial values, prices, percentages, tickers, and numeric table cells.
- Review muted text against dark surfaces and meet WCAG AA contrast where practical. Use existing semantic color tokens rather than arbitrary hex values.

## 2. Market ticker

- Ensure ticker text is at least `0.8125rem–0.875rem` (13–14px) on mobile, with a readable weight (`500` or `600`).
- Use tabular numerals and distinct semantic positive/negative states.
- Use transform-based animation rather than `left` or margin animation.
- Add `touch-action: pan-y` and pause ticker motion while touched, hovered, or keyboard-focused.
- Provide a reduced-motion fallback that shows static or manually scrollable ticker content.
- Avoid fractional transform positions or scaling that causes text blur; do not remove required slider transforms globally.

## 3. Hero slider and carousels

- On viewports below `576px`, replace brittle fixed heights with responsive `min-height` and adequate padding.
- Ensure slide headings, summaries, and CTAs never clip or become too small.
- Add a token-based dark gradient/scrim behind overlay copy when background imagery reduces contrast.
- Reserve bottom space so Slick/Swiper pagination does not overlap copy.
- Use at least `44px × 44px` interactive targets for visible navigation controls.
- On very small screens, hide nonessential arrows if swipe navigation and visible pagination remain clear.
- Diagnose blurry slide text by checking transforms, scale effects, opacity transitions, and fractional positioning; apply targeted library overrides only where needed.

## 4. Financial tables

- Keep wide financial tables horizontally scrollable instead of compressing columns until unreadable.
- Apply suitable table `min-width` values and `white-space: nowrap` to symbols and numeric cells.
- On mobile, make the primary identifier column sticky using an opaque themed background, correct z-index, and a subtle edge shadow or border.
- Add a non-obstructive visual cue that additional columns are available horizontally.
- Use mobile cell padding around `0.625rem 0.75rem`, with at least `13–14px` table type and approximately `44px` minimum row height.
- Prevent sticky columns, tooltips, dropdowns, and modal layers from conflicting through an intentional z-index scale.

## 5. Recharts

- Ensure every `ResponsiveContainer` has a parent with an explicit, non-zero mobile height.
- Reduce chart-axis clutter with responsive tick counts, `interval="preserveStartEnd"`, suitable `minTickGap`, and compact numeric formatting such as `1.2M` or `450K`.
- Keep tick labels readable at approximately `11–12px`, using high-contrast semantic chart/text tokens.
- Use mobile-friendly tooltips with opaque themed backgrounds, clear borders, and behavior that does not block normal page scrolling.
- Verify charts remain understandable at 360px, not merely functional.

# Workflow

1. Inspect `index.html`, global styles and tokens, typography, Bootstrap overrides, header/navigation, ticker components, `HeroSlider`, Slick/Swiper configuration, table wrappers, and Recharts components.
2. Report the specific root causes found and name the files involved before making changes.
3. Apply focused, modular CSS and component changes. Do not rewrite unrelated code.
4. Verify at 360px, 390px, and 414px:
   - no unintended page-level horizontal overflow;
   - readable text and numeric data;
   - touch controls meet minimum usable dimensions;
   - ticker/carousel behavior remains smooth;
   - tables retain readable columns and horizontal scroll;
   - charts have visible labels and usable tooltips.
5. Confirm the `768px` and `992px` layouts remain visually unchanged except where intentionally improved.