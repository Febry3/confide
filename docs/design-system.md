# Confide Design System

Living style guide and component Storybook for **Compliant Confidential B2B Payroll & Vendor Escrow**.

- **Storybook route:** `/design-system` (`/storybook` redirects to it)
- **Source of truth (tokens):** `apps/web/app/globals.css` (`--color-ds-*`, `--font-ds-*`, `--shadow-ds-*`, `--ease-ds-out`, `--animate-ds-*`)
- **Token metadata:** `apps/web/lib/design-system/tokens.ts`
- **Typeface:** `apps/web/public/fonts/saans-variable.woff2` (Saans variable, loaded via `@font-face` in `globals.css`)
- **Primitives:** `apps/web/components/design-system/primitives.tsx`
- **Charts:** `apps/web/components/design-system/charts.tsx`
- **Storybook sections:** `apps/web/components/design-system/*.tsx`

The design system is scoped under the `.ds` class and uses a `ds-` prefix so it can live alongside the existing dark product shell while screens are migrated incrementally. Site pages live in the `(site)` route group with the dark shell; the Storybook lives in `app/design-system/` with its own light shell.

## Reference DNA

| Reference | Borrowed | Left behind |
| --- | --- | --- |
| [Symmetry](https://www.getsymmetry.com/) | Editorial calm, warm paper tones, confident display type, one vivid accent per section, product-first storytelling. | Scroll-choreographed storytelling that hides core UI behind long animation sequences. |
| [beUI](https://beui.dev/) | Purposeful component motion: sliding indicators, tactile buttons, crisp state feedback. | Playful novelty widgets that do not clarify a financial workflow. |
| Bento dashboards (Tessera, Fintrack, Semantic cache) | Large quiet metrics, one idea per card, dot-matrix texture, icon-led navigation, hairline borders. | Decorative charts without units, legends or accessible equivalents. |
| [Mobbin](https://mobbin.com/mcp) | The single **Saans** variable typeface and its calm, sentence-case labels — no monospace, no forced uppercase. | Multiple competing font families and code-style metadata. |

## Principles

1. **Calm canvas, one accent** — warm stone canvas, white surfaces, Saans typography, sentence-case labels. Blue means action/focus or the primary data path; orange highlights attention; green, amber, red and violet carry semantics.
2. **Bento over boxes** — one question per card. Large tabular numbers always pair with a label, unit or comparison.
3. **Texture with meaning** — dot matrices, rings and segmented bars show real flow, progress or composition and expose accessible labels.
4. **Motion explains state** — 120–320ms transitions, 2px hover lift, sliding tab indicators, reduced-motion safe.

## Tokens

### Color

| Token | Hex | Use |
| --- | --- | --- |
| `--color-ds-canvas` | `#F4F3F0` | Page background |
| `--color-ds-surface` | `#FFFFFF` | Cards, sheets, inputs |
| `--color-ds-surface-soft` | `#FAF9F7` | Story stages, nested panels |
| `--color-ds-surface-muted` | `#EFEDE8` | Tracks, pressed and disabled fills |
| `--color-ds-line` | `#E8E5DF` | Default 1px border |
| `--color-ds-line-strong` | `#D4D0C7` | Inputs and hover borders |
| `--color-ds-ink` | `#1B1B19` | Headlines, primary buttons |
| `--color-ds-ink-soft` | `#35342F` | Ink hover, body emphasis |
| `--color-ds-muted` | `#69675F` | Secondary copy, labels |
| `--color-ds-faint` | `#99968D` | Placeholders, metadata |
| `--color-ds-blue` | `#2563EB` | Primary accent, focus, primary data path |
| `--color-ds-blue-soft` | `#EAF1FF` | Selected chips, info tint |
| `--color-ds-orange` | `#F07818` | Highlight data, attention |
| `--color-ds-orange-ink` | `#B45309` | Orange text on soft tint |
| `--color-ds-orange-soft` | `#FFF0E3` | Orange tint fill |
| `--color-ds-green` / `-soft` | `#15803D` / `#E7F6EE` | Verified, settled, positive delta |
| `--color-ds-amber` / `-soft` | `#946200` / `#FFF5D9` | Needs review, warnings |
| `--color-ds-red` / `-soft` | `#C93F3F` / `#FDECEC` | Blocked, error, destructive |
| `--color-ds-violet` / `-soft` | `#6D4FE8` / `#EEEAFE` | Proofs, cryptography, ZK |

Tailwind v4 exposes these as `bg-ds-surface`, `text-ds-ink`, `border-ds-line`, etc.

### Typography

- **One typeface:** `--font-ds-sans` — **Saans** variable (weights 100–900), self-hosted at `apps/web/public/fonts/saans-variable.woff2` and sourced from [Mobbin](https://mobbin.com/mcp). Fallback: system sans.
- **No monospace:** amounts, invoice IDs, hashes, code snippets, table headers and badges all stay in Saans. Use `font-variant-numeric: tabular-nums` when numbers align in columns.
- **No forced uppercase:** no `text-transform: uppercase` or all-caps labels. Section eyebrows, sidebar groups, table headers and badges use sentence case.
- Roles: Display 56/60, H1 40/44, H2 28/32, H3 20/26, Body 15/24, Small 13/20, Label 12/16 sentence case, Data & numeric 13/18 tabular-nums.

### Spacing & radius

- 4px base grid: 4, 8, 12, 16, 24, 32, 48, 64.
- Radius: `8px` tags, `12px` controls, `16px` nested panels, `22px` bento cards, `28px` app frames, `999px` pills.
- Elevation: `shadow-ds-card`, `shadow-ds-raised`, `shadow-ds-overlay` (warm neutral shadow, never colored glow).

### Motion

| Token | Value | Use |
| --- | --- | --- |
| Fast | `120ms` | Hover, press, icon swaps |
| Base | `200ms cubic-bezier(0.22, 1, 0.36, 1)` | Cards, tabs, toggles |
| Slow | `320ms` | Toasts, overlays, drawers |
| Flow | `2.8s linear infinite` | Dotted data-path current only |
| Reduced motion | `0.01ms` | All animations under `prefers-reduced-motion: reduce` |

## Components

Located in `apps/web/components/design-system/`.

### Primitives (`primitives.tsx`)

- `Button` / `buttonClassName` — variants `primary | accent | secondary | ghost | soft | danger`, sizes `sm | md | lg`, `loading`, `iconOnly`, `leadingIcon`, `trailingIcon`.
- `Card` — 22px radius, hairline border, `interactive` hover lift, `padded` toggle.
- `Badge` — tones `neutral | blue | green | amber | orange | red | violet`, optional status dot.
- `Input`, `Textarea`, `Select` — shared `fieldBase`, `invalid` state with red ring and `aria-invalid`.
- `Toggle` — accessible `role="switch"` button.
- `SegmentedControl<T>` — sliding pill indicator driven by `aria-pressed` buttons.
- `cn` — class name combiner.

### Charts (`charts.tsx`)

- `DotMatrix` — 5-row (configurable) dot matrix; values `0..1`; tones blue/orange/green/red/ink; exposes `role="img"` and `aria-label`.
- `RadialRing` — SVG progress ring with centered label.
- `CapacityBar` — animated segmented bar for composition.
- `MiniBars` — compact bar sparkline.

### Storybook layout (`StoryParts.tsx`, `Storybook.tsx`)

- `SectionShell` — numbered section header and scroll anchor (`data-ds-section`).
- `StoryCard` — story frame with header, metadata chip and `dots | plain | none` stage.
- Sidebar with section filter (`⌘K`), scroll-spy active state, mobile drawer.
- Toast stack (`PushToast`, max 3, auto-dismiss 3.6s, `aria-live="polite"`).

### Stories

| Section | Route anchor | Highlights |
| --- | --- | --- |
| Introduction | `#overview` | Hero, runtime snapshot, reference DNA |
| Principles | `#principles` | Do / Avoid cards |
| Color | `#color` | 22 tokens in four groups |
| Typography | `#typography` | 8-role type scale, font stacks |
| Spacing & radius | `#spacing` | 4px scale, radius ramp |
| Elevation | `#elevation` | Card, raised, overlay |
| Buttons | `#buttons` | Variants, sizes, states, anatomy |
| Inputs & controls | `#controls` | Live recipient form, search, checkboxes, radios, segmented |
| Badges & status | `#badges` | Tones, count pills, inline usage |
| Cards & tables | `#surfaces` | Bento cards, responsive table, alerts, empty state |
| Data visualization | `#dataviz` | Interactive routing flow, dot matrix, rings, capacity |
| Motion & feedback | `#motion` | Motion tokens, hover/press, accordion, toasts |
| Dashboard shell | `#dashboard` | Full Bento shell preview with Summary/Batches/Claims views |
| References & adoption | `#references` | Borrow/leave table and migration steps |

## Accessibility

- Every icon-only button has an `aria-label`; decorative icons are `aria-hidden`.
- Charts expose `role="img"` with a full text alternative.
- Tabs/view toggles use `aria-pressed`; accordions use `aria-expanded` and `aria-controls`.
- Focus rings are always visible (`4px` blue at 20% with offset on solid controls).
- Toasts are announced politely and never move focus.
- `prefers-reduced-motion: reduce` collapses every animation and transition inside `.ds`.

## Adoption path

- [x] Tokens and primitives in `globals.css` + `components/design-system/`
- [x] Living Storybook at `/design-system` with interactive stories
- [x] Charts: `DotMatrix`, `RadialRing`, `CapacityBar`
- [ ] Migrate landing page to the light system
- [ ] Reskin Employer Dashboard and Claim Portal
- [ ] Add visual regression snapshots per story
