# Confide Design System

Living style guide and component Storybook for **Compliant Confidential B2B Payroll & Vendor Escrow**.

- **Storybook route:** `/design-system` (`/storybook` redirects to it)
- **Source of truth (tokens):** `apps/web/app/globals.css` (`--color-ds-*`, `--font-ds-*`, `--shadow-ds-*`, `--ease-ds-out`, `--animate-ds-*`)
- **Token metadata:** `apps/web/lib/design-system/tokens.ts`
- **Typeface:** `apps/web/public/fonts/saans-variable.woff2` (Saans variable, loaded via `@font-face` in `globals.css`)
- **Primitives:** `apps/web/components/design-system/primitives.tsx`
- **Icons:** `apps/web/components/design-system/icons.tsx` using Hugeicons free stroke-rounded icons via `@hugeicons/react` and `@hugeicons/core-free-icons`
- **Overlay components:** `apps/web/components/design-system/modal.tsx` and `apps/web/components/design-system/sonner.tsx` (Sonner 2)
- **Charts:** `apps/web/components/design-system/charts.tsx`
- **Storybook sections:** `apps/web/components/design-system/*.tsx`

The design system is scoped under the `.ds` class and uses a `ds-` prefix so it can live alongside the existing dark product shell while screens are migrated incrementally. Site pages live in the `(site)` route group with the dark shell; the Storybook lives in `app/design-system/` with its own light shell.

## Trust palette

The theme is deliberately cool and institutional: a cool mist canvas, crisp white surfaces, deep navy ink, cobalt blue for action, teal for live data and emerald for verification. This combination reads as custody, auditability and calm rather than consumer warmth.

- **Surfaces** stay cool and blue-tinted so white cards feel precise and secure.
- **Ink** is deep navy, not pure black, which keeps dense financial screens authoritative without harsh contrast.
- **Cobalt blue** is reserved for actions, focus rings and the primary data path.
- **Teal** carries data highlights on charts, escrow movement and funding states.
- **Green, amber, red and violet** carry verification, review, blocking and proof semantics.

## Reference DNA

| Reference | Borrowed | Left behind |
| --- | --- | --- |
| [Symmetry](https://www.getsymmetry.com/) | Editorial calm, confident display type, generous whitespace, one vivid accent per section, product-first storytelling. | Scroll-choreographed storytelling that hides core UI behind long animation sequences. |
| [beUI](https://beui.dev/) | Purposeful component motion: sliding indicators, tactile buttons, crisp state feedback. | Playful novelty widgets that do not clarify a financial workflow. |
| Bento dashboards (Tessera, Fintrack, Semantic cache) | Large quiet metrics, one idea per card, dot-matrix texture, icon-led navigation, hairline borders. | Decorative charts without units, legends or accessible equivalents. |
| [Mobbin](https://mobbin.com/mcp) | The single **Saans** variable typeface and its calm, sentence-case labels, with no monospace and no forced uppercase. | Multiple competing font families and code-style metadata. |
| [Hugeicons](https://hugeicons.com/) | A consistent stroke-rounded icon family rendered through one `Icon` wrapper, including button loading spinners. | Mixing hand-drawn SVGs and multiple icon libraries. |

## Principles

1. **Calm canvas, one accent:** cool mist canvas, white surfaces, deep navy ink, Saans typography and sentence-case labels. Cobalt blue means action or the primary data path; teal highlights data; green, amber, red and violet carry semantics.
2. **Bento over boxes:** one question per card. Large tabular numbers always pair with a label, unit or comparison.
3. **Texture with meaning:** dot matrices, rings and segmented bars show real flow, progress or composition and expose accessible labels.
4. **Motion explains state:** 120-320ms transitions, 2px hover lift, sliding tab indicators, reduced-motion safe.

## Tokens

### Color

| Token | Hex | Use |
| --- | --- | --- |
| `--color-ds-canvas` | `#F3F6FA` | Cool mist page background |
| `--color-ds-surface` | `#FFFFFF` | Cards, sheets, inputs |
| `--color-ds-surface-soft` | `#F8FAFC` | Story stages, nested panels |
| `--color-ds-surface-muted` | `#E9EFF6` | Tracks, pressed and disabled fills |
| `--color-ds-line` | `#E1E8F0` | Default 1px border |
| `--color-ds-line-strong` | `#C8D3E1` | Inputs and hover borders |
| `--color-ds-ink` | `#0F1C2E` | Deep navy headlines, primary buttons |
| `--color-ds-ink-soft` | `#22344A` | Ink hover, body emphasis |
| `--color-ds-muted` | `#586A80` | Secondary copy, labels |
| `--color-ds-faint` | `#8998AB` | Placeholders, metadata |
| `--color-ds-blue` | `#1D4ED8` | Cobalt primary accent, focus, primary data path |
| `--color-ds-blue-hover` | `#1E40AF` | Accent hover |
| `--color-ds-blue-soft` | `#E8F0FE` | Selected chips, info tint |
| `--color-ds-teal` | `#0E7490` | Highlight data, live escrow movement |
| `--color-ds-teal-ink` | `#0B5F75` | Teal text on soft tint |
| `--color-ds-teal-soft` | `#E6F6F9` | Teal tint fill |
| `--color-ds-green` / `-soft` | `#047857` / `#E7F7F0` | Verified, settled, positive delta |
| `--color-ds-amber` / `-soft` | `#946200` / `#FFF5D9` | Needs review, warnings |
| `--color-ds-red` / `-soft` | `#C53030` / `#FDECEC` | Blocked, error, destructive |
| `--color-ds-violet` / `-soft` | `#5B46D9` / `#EEF0FF` | Proofs, cryptography, ZK |

Tailwind v4 exposes these as `bg-ds-surface`, `text-ds-ink`, `border-ds-line`, etc.

### Typography

- **One typeface:** `--font-ds-sans` uses **Saans** variable (weights 100-900), self-hosted at `apps/web/public/fonts/saans-variable.woff2` and sourced from [Mobbin](https://mobbin.com/mcp). Fallback: system sans.
- **No monospace:** amounts, invoice IDs, hashes, code snippets, table headers and badges all stay in Saans. Use `font-variant-numeric: tabular-nums` when numbers align in columns.
- **No forced uppercase:** no `text-transform: uppercase` or all-caps labels. Section eyebrows, sidebar groups, table headers and badges use sentence case.
- **No em dashes:** interface copy uses commas, colons, periods or parentheses instead of em dash punctuation.
- Roles: Display 56/60, H1 40/44, H2 28/32, H3 20/26, Body 15/24, Small 13/20, Label 12/16 sentence case, Data & numeric 13/18 tabular-nums.

### Spacing & radius

- 4px base grid: 4, 8, 12, 16, 24, 32, 48, 64.
- Radius: `6px` tags and checkboxes, `10px` controls, `12px` nested panels, `16px` bento cards, `20px` app frames, `999px` pills.
- Elevation: `shadow-ds-card`, `shadow-ds-raised`, `shadow-ds-overlay` (soft blue-slate shadows, never colored glow).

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

- `Button` / `buttonClassName`: variants `primary | accent | secondary | ghost | soft | danger`, sizes `sm | md | lg`, `loading`, `iconOnly`, `leadingIcon`, `trailingIcon`.
- `Card`: 16px radius, hairline border, `interactive` hover lift, `padded` toggle.
- `Badge`: tones `neutral | blue | green | amber | teal | red | violet`, optional status dot.
- `Input`, `Textarea`, `Select`: shared `fieldBase`, `invalid` state with red ring and `aria-invalid`.
- `Toggle`: accessible `role="switch"` button.
- `SegmentedControl<T>`: sliding pill indicator driven by `aria-pressed` buttons.
- `Skeleton`: shimmer placeholder block using the `.ds-skeleton` surface and `aria-hidden`.
- `Spinner`: circular loading indicator built on Hugeicons `Loading03Icon`, with `xs | sm | md | lg | xl` sizes, `ink | blue | teal | muted | white` tones, a screen-reader label and a `role="status"` wrapper.
- `cn`: class name combiner.

### Overlay components (`modal.tsx`, `sonner.tsx`)

- `Modal`: portal dialog with `role="dialog"`, `aria-modal`, labelled title and description. Supports `sm | md | lg | xl` widths with a scrollable body and pinned header and footer, traps Tab and Shift+Tab inside the panel, closes on Escape or backdrop click, locks body scroll during open and restores focus to the trigger on close.
- `DesignSystemToaster` and `toast`: Sonner wrapper using an unstyled base and `.ds-sonner-*` classes mapped to the trust palette. It supplies Hugeicons state icons, a top-right stack limit of three, swipe dismissal, action and cancel buttons, and promise toasts.

### Icons (`icons.tsx`)

- `Icon`: maps semantic names such as `wallet`, `shield`, `search` and `check-circle` to Hugeicons free stroke-rounded icons through `HugeiconsIcon`.
- Every icon inherits `currentColor`, uses a consistent 1.7 stroke by default and is hidden from assistive tech because icons are paired with text.
- `BrandMark` keeps the four-dot Confide logo as the only custom SVG brand asset.
- Button loading states use the Hugeicons `Loading03Icon` spinner.

### Charts (`charts.tsx`)

- `DotMatrix`: 5-row (configurable) dot matrix; values `0..1`; tones `blue | teal | green | red | ink`; exposes `role="img"` and `aria-label`.
- `RadialRing`: SVG progress ring with centered label.
- `CapacityBar`: animated segmented bar for composition.
- `MiniBars`: compact bar sparkline.

### Storybook layout (`StoryParts.tsx`, `Storybook.tsx`)

- `SectionShell`: numbered section header and scroll anchor (`data-ds-section`).
- `StoryCard`: story frame with header, metadata chip and `dots | plain | none` stage.
- Sidebar with section filter (`⌘K`), scroll-spy active state, mobile drawer.
- Toast stack (`PushToast`, max 3, auto-dismiss 3.6s, `aria-live="polite"`).

### Stories

| Section | Route anchor | Highlights |
| --- | --- | --- |
| Introduction | `#overview` | Hero, runtime snapshot, reference DNA |
| Principles | `#principles` | Do / Avoid cards |
| Color | `#color` | 22 trust-palette tokens in four groups |
| Typography | `#typography` | 8-role type scale, font stacks |
| Spacing & radius | `#spacing` | 4px scale, radius ramp |
| Elevation | `#elevation` | Card, raised, overlay |
| Buttons | `#buttons` | Variants, sizes, states, anatomy |
| Inputs & controls | `#controls` | Live recipient form, search, checkboxes, radios, segmented |
| Badges & status | `#badges` | Tones, count pills, inline usage |
| Cards & tables | `#surfaces` | Bento cards, responsive table, alerts, empty state |
| Skeleton loaders | `#skeletons` | Animated bento and queue skeleton with loaded-state toggle, common shapes, usage rules |
| Loading circles | `#loading` | Spinner sizes and tones, button loading, centered panel state, overlay sync state |
| Modal | `#modal` | Accessible escrow confirmation dialog with focus trap, Escape close and focus restore |
| Sonner toasts | `#sonner` | Success, info, warning, error, action and promise toast recipes |
| Data visualization | `#dataviz` | Interactive routing flow, dot matrix, rings, capacity |
| Motion & feedback | `#motion` | Motion tokens, hover/press, accordion, toasts |
| Dashboard shell | `#dashboard` | Full Bento shell preview with Summary/Batches/Claims views |
| References & adoption | `#references` | Borrow/leave table and migration steps |

## Accessibility

- Every icon-only button has an `aria-label`; decorative icons are `aria-hidden`.
- Charts expose `role="img"` with a full text alternative.
- Tabs/view toggles use `aria-pressed`; accordions use `aria-expanded` and `aria-controls`.
- Focus rings are always visible (`4px` cobalt at 20% with offset on solid controls).
- Toasts are announced politely and never move focus.
- `prefers-reduced-motion: reduce` collapses every animation and transition inside `.ds`.

## Workspace migration

- `/dashboard` and every `/dashboard/*` route render inside the light trust shell in `WorkspaceShell`.
- `apps/web/lib/ds-ui.ts` provides the light design-system equivalent of the legacy `ui` class map for workspace screens.
- `apps/web/components/design-system/icon-compat.tsx` maps legacy icon names to Hugeicons so migrated workspace screens share one icon family.
- Migrated workspace screens: Overview, Payee Directory, Approval Queue, Recurring Payroll, Payroll Analytics and report, Batches and batch detail, Invoice Studio, Email Inbox Preview, Privacy and ZK Explorer, MPC Treasury, Org and Compliance, and the `/employer` Payroll Run workspace.
- Migrated contractor screens: the `/claim/[token]` Claim Portal and `/my-payouts` local payout history, with light public header and footer on non-landing routes.
- The workspace shell uses the light trust theme for every `/dashboard/*` route and `/employer`.
- Creation and edit flows live in modals so the page keeps space for bento statistics cards: Payee Directory (payee form and CSV import), Recurring Payroll (schedule builder), Org and Compliance (organization profile and invite member), and Invoice Studio (AI draft and manual invoice editor).

## Adoption path

- [x] Tokens and primitives in `globals.css` + `components/design-system/`
- [x] Living Storybook at `/design-system` with interactive stories
- [x] Charts: `DotMatrix`, `RadialRing`, `CapacityBar`
- [x] Migrate landing page to the light system (cool editorial skin + parallax scenes, see below)
- [x] Migrate `/dashboard` and all `/dashboard/*` workspace routes to the light trust shell
- [x] Reskin the `/employer` payroll run to the light system
- [x] Reskin the Claim Portal and My Payouts to the light system
- [ ] Add visual regression snapshots per story

## Landing page skin

The marketing landing page lives inside `.landing-root` and reuses the cool trust palette (`--color-ds-*`) plus Saans, with no new palette tokens.

- **Sections:** centered white hero with scroll-scrubbed payroll dossier (redacted sheet -> Merkle tree -> public ledger root), sticky "public chain sees a root" ledger scene, three white product chapters, four-column protocol steps, custody map and live contract strip, deep navy builder band, centered final CTA, minimal footer.
- **Parallax:** `.landing-scene` carries `--p`, `--mx`, `--my`, driven by `components/marketing/useSceneProgress.ts` (IntersectionObserver + rAF, pointer parallax on fine pointers only). Layer transforms stay in `globals.css` (`.parallax-layer`, `.hero-stage-*`, `.ledger-*`, `.chapter-parallax`). Only `transform` and `opacity` animate; no scroll-jacking.
- **Reduced motion:** `prefers-reduced-motion: reduce` forces `.landing-scene` to `--p: 1`, disables pointer/scroll parallax and idle floats, and renders the final composed state.
- **Constraints:** no monospace, no forced uppercase, sentence-case labels, tabular numbers, pure white page background with flat accents (no gradients or glows). Shared public header and footer use the light trust theme on landing, claim and my-payouts routes.
