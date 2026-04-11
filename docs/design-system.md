# MACATHON Design System

This document captures the visual system already established in the web dashboard and defines how the mobile app should implement the same language.

## Brand Direction

- Product mood: emergency command center
- Personality: tactical, urgent, precise, calm under pressure
- Theme bias: dark-first
- Interaction bias: high-clarity over decorative excess

## Source Of Truth

- Web theme root: `web/app/layout.tsx`
- Web CSS tokens: `web/app/globals.css`
- Web tokens: `web/lib/tokens.ts`
- Mobile tokens: `app/lib/tokens.ts`
- Mobile design primitives: `app/lib/design-system.ts`

## Core Visual Rules

- Use layered slate surfaces instead of flat black.
- Keep contrast high and copy concise.
- Use bright semantic accents only for status, priority, and actions.
- Prefer large radii on cards and buttons.
- Use uppercase micro-labels for metadata and controls.
- Reserve stronger display styling for titles and dashboard numbers.

## Color System

### Neutrals

- Background: `#0c0e12`
- Surface low: `#111318`
- Surface: `#171a1f`
- Surface high: `#1d2025`
- Surface highest: `#23262c`
- Border: `#334155`

### Text

- Primary: `#f6f6fc`
- Secondary: `#cbd5e1`
- Muted: `#94a3b8`
- Faint: `#64748b`
- Disabled: `#475569`

### Interactive

- Primary accent: `#6ab2ff`
- Primary subtle fill: `rgba(106,178,255,0.12)`

### Semantic

- Danger: `#dc2626`
- Safe: `#16a34a`
- Earthquake: `#f59e0b`
- Tsunami: `#06b6d4`
- Flood: `#3b82f6`
- Storm: `#f97316`
- Wildfire: `#ef4444`
- Volcano: `#d946ef`
- Drought: `#ca8a04`

## Typography

### Web

- Body font: Inter
- Headline font: Space Grotesk

### Mobile

- Match the same hierarchy and tone.
- Use the `headline` font role for titles, hero metrics, and prominent badges.
- Use the `body` font role for body copy, inputs, list items, and metadata.
- If Inter and Space Grotesk are bundled later, bind them to the existing `body` and `headline` roles instead of changing component code.

### Type Roles

- `screenTitle`: large, compact, high-contrast
- `sectionTitle`: prominent card or section heading
- `body`: default readable copy
- `bodyStrong`: emphasized value or callout
- `label`: uppercase metadata label
- `tabLabel`: uppercase compact navigation label
- `buttonLabel`: uppercase high-emphasis action text

## Shape And Spacing

### Radius

- Input / compact chip: `14`
- Secondary card: `18`
- Primary card / major panel: `24`
- Pill: `999`

### Spacing Scale

- `4`, `8`, `12`, `16`, `20`, `24`, `32`

Use the spacing scale consistently for padding, row gaps, and section separation. Do not introduce one-off values unless there is a strong layout reason.

## Component Guidance

### Cards

- Use layered slate surfaces.
- Add subtle borders.
- Prefer `18` to `24` radius.
- Important cards can use tinted fills such as primary subtle blue.

### Buttons

- Primary buttons should be large, high-contrast, and all-caps.
- Status actions can use semantic fills directly.
- Secondary actions should sit on a surface card with muted text.

### Labels And Metadata

- Use uppercase micro-labels with wider letter spacing.
- Keep them muted or faint unless indicating an active state.

### Lists

- Use roomy rows with strong primary text and muted secondary text.
- Selected rows can use primary subtle blue fills and stronger borders.

### Navigation

- Tab bar should feel like dashboard chrome, not generic platform defaults.
- Use the same dark surface stack and uppercase labels as the web app.

## Motion

- Keep motion restrained.
- Use fades, small lifts, and subtle pulse for live states.
- Avoid bouncy or playful interactions.

## Mobile Translation Rules

- Preserve the tone, color roles, and typography hierarchy.
- Adapt density for touch by increasing hit areas and vertical spacing.
- Do not copy desktop layout literally.
- Use semantic tokens and primitive components instead of inline one-off values.

## Implementation Rules

- Do not hardcode theme colors inside mobile screens when a token exists.
- Prefer primitives from `app/lib/design-system.ts`.
- If a new visual pattern is reused twice, promote it to a shared component.
- Update tokens first, then components, then screens.
