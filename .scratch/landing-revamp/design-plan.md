# Landing Page Revamp — Design Plan

**Status:** draft-for-review (revised: cool palette)
**Scope:** `apps/web/app/(site)/page.tsx`, `(site)/layout.tsx`, `SiteHeader`, `SiteFooter`, `ContractTrustStrip`, new marketing components, landing styles in `globals.css`.
**Out of scope:** Employer dashboard, claim portal, auth screens, backend behavior.

---

## 1. Diagnosis: why the current page reads as "AI slop"

The current page is not badly built, it is over-built with no point of view:

1. **Equal-weight wall of boxes.** 8 feature cards + 6 layer cards + 4 step cards + 2 guarantee panels + 2 CTA blocks. Every card has the same border, same radius, same glow. The eye has nowhere to land, so nothing is remembered.
2. **Jargon before meaning.** The first screen is a syntax-highlighted code block with `Poseidon(secret, amount, 1, batchId)` and `X-Idempotency-Key`. It proves the author knows the stack; it does not make a finance manager feel understood.
3. **Familiar dark-SaaS kit.** Near-black canvas, acid lime, purple radial glow, hairline card grid, monospace uppercase labels everywhere. This is the exact default output pattern people now read as generated.
4. **Claims instead of evidence.** "Zero-leak guarantee" is four text bullets. Trust comes from real product surfaces, real contract links, exact numbers with units, and visible craft.
5. **No moment.** Nothing happens. No image, no motion, no single interaction a visitor would describe to a friend.

**Rule for the revamp:** one idea per screen, real product surfaces, plain language first, technical proof second, and one unforgettable scroll moment.

---

## 2. Creative concept: "The Public Ledger Has Nothing to Read"

Parallax is not decoration here, it is the product thesis:

> On a public chain, payroll is normally an open book. Confide puts the salary sheet behind a layer the chain can never see, and leaves only a single Merkle root in front.

**The visual metaphor — two depths:**
- **Foreground (public plane):** what Stellar sees — aggregate batch total, a Merkle root, a nullifier hash, a verified proof badge.
- **Background (private plane):** the employer's real payroll sheet — names, CLP/TRY/IDR amounts, KYC flags, claim links — drifting slower behind frosted layers, then disappearing entirely.

**Signature moment (the thing people remember):**
In the hero, a payroll dossier sits in layered depth. As the visitor scrolls, the visible salary rows get redacted row by row (`Ana Rojas · CLP 1,200,000` → `•••••• •• •••••`), the sheet folds into a Merkle tree, and the tree collapses into **one root hash card** that docks into the next section. Motion tells the whole product story in ~600px of scroll with zero copy.

**Borrowed from Symmetry (and what we leave):**

| Borrow | Leave |
| --- | --- |
| Crisp cool editorial canvas: mist/white background, soft blue-gray surface bands, one pastel accent per chapter | Long scroll-choreographed sequences that hide the product |
| Massive confident display type, tight tracking, generous whitespace | Overlong editorial copy blocks |
| Layered hero art with depth-separated elements (Symmetry ships `l1..l4` parallax card layers) | Skeuomorphic clutter |
| Plain, human, sentence-case headlines | Forced uppercase and monospace metadata |

**Other reference DNA:** Linear-level restraint in navigation and footer, Stripe-level proof-by-product-UI, Vercel-level typographic scale, Resend/Clerk-style quiet tonal panels. Do not copy any of them literally; they calibrate quality.

**Palette direction — why cool:** the landing adopts the existing **cool institutional trust palette** already defined for the design system (`--color-ds-*`: cool mist canvas, white surfaces, navy ink, cobalt action, teal live data, violet proofs, green verification). This makes the landing feel like the same bank-grade product as the workspace instead of a separate hackathon skin, and completes the pending design-system adoption step "Migrate landing page to the light system".

---

## 3. Visual system

### 3.1 Palette — "Cool Confidential Ledger"

Use the existing design-system tokens directly on the landing (no warm tokens at all):

| Token | Hex | Use |
| --- | --- | --- |
| `--color-ds-canvas` | `#F3F6FA` | Page background (cool mist) |
| `--color-ds-surface` | `#FFFFFF` | Cards, product frames |
| `--color-ds-surface-soft` | `#F8FAFC` | Nested panels, stage areas |
| `--color-ds-surface-muted` | `#E9EFF6` | Section bands, tracks |
| `--color-ds-ink` | `#0F1C2E` | Headlines, primary buttons |
| `--color-ds-ink-soft` | `#22344A` | Body copy |
| `--color-ds-muted` | `#586A80` | Captions, metadata |
| `--color-ds-faint` | `#8998AB` | Placeholders, axis hints |
| `--color-ds-line` | `#E1E8F0` | Hairlines |
| `--color-ds-line-strong` | `#C8D3E1` | Hover borders, inputs |
| `--color-ds-blue` / `-soft` | `#1D4ED8` / `#E8F0FE` | Primary action, focus, selected states |
| `--color-ds-teal` / `-ink` / `-soft` | `#0E7490` / `#0B5F75` / `#E6F6F9` | Live data, FX, escrow funding chapter |
| `--color-ds-green` / `-soft` | `#047857` / `#E7F7F0` | Verified, privacy, live dot |
| `--color-ds-violet` / `-soft` | `#5B46D9` / `#EEF0FF` | ZK proofs, nullifiers, claim chapter |
| `--color-ds-amber` / `-soft` | `#946200` / `#FFF5D9` | Invoice anomalies, review states only |
| `--color-ds-red` / `-soft` | `#C53030` / `#FDECEC` | Blocked / error states only |

Rules:
- No gradients as decoration. No colored glow shadows. No dark purple radials. No acid lime on the landing.
- Primary buttons are deep navy ink (`#0F1C2E`) with white text; cobalt blue is reserved for links, focus rings and the primary data path.
- Each proof chapter gets one soft tint backdrop (sky/teal, blue, violet/green) so sections have distinct identity without rainbow noise.
- Shadows stay cool blue-slate: `--shadow-ds-card`, `--shadow-ds-raised`, `--shadow-ds-overlay`.
- One dark contrast band near the bottom (Builder SDK) in deep navy `#0B1626` to reset the rhythm of the light page.

### 3.2 Typography

- Single family: existing self-hosted **Saans** (`--font-ds-sans`), weights 400–650.
- Display: `clamp(52px, 8.4vw, 108px)`, weight 560–620, line-height `0.94`, tracking `-0.055em`. Two to four words per line max.
- Section titles: `clamp(32px, 4.6vw, 60px)`, tracking `-0.045em`.
- Body: `17–19px`, line-height `1.55`, max width `54ch`, soft ink (`--color-ds-ink-soft`).
- Data: `tabular-nums`, Saans, medium weight. **No monospace on the landing at all.** Code snippets in the Builder SDK band stay in Saans with `font-variant-numeric: tabular-nums` and a subtle tonal panel.
- **No forced uppercase eyebrows.** Use sentence-case pill labels or plain short section labels.
- Optional signature: one italic accent word in headlines (e.g. "Salaries stay *private*. Compliance stays provable."). Only if approved; requires self-hosting one serif italic subset (~15–25KB). Default recommendation: skip the extra font, get signature from layout, color and motion instead.

### 3.3 Layout & shape

- Max width `1320px`, gutters `24px` mobile / `56px` desktop.
- Radii: cards `16px`, product frames `20–24px`, pills `999px`, inner UI `12px` (matches the design-system radius ramp).
- Hairlines only; shadows are the existing cool blue-slate design-system elevations, never colored glows.
- Editorial asymmetry: 12-column grid, headlines occupy 6–7 columns, visuals break out to 5–6 columns or full-bleed. Avoid centered everything.
- Section rhythm: alternate canvas ↔ white ↔ surface-muted bands and softly tinted chapters; vertical padding `96–144px` desktop, `64–88px` mobile.

---

## 4. Page storyboard

```text
┌──────────────────────────────────────────────────────────────┐
│ NAV  confide   Product  How it works  Security   [Open app]  │  white/mist, translucent
├──────────────────────────────────────────────────────────────┤
│ HERO                                                         │
│  Salaries stay private.                                      │
│  Compliance stays provable.                                  │
│  [Open Workspace]  [Sign In]   ·  live on Stellar Testnet   │
│              ┌ layered payroll dossier (parallax) ┐          │
│              │ salary sheet → redacted → root      │          │
│              └─────────────────────────────────────┘          │
├──────────────────────────────────────────────────────────────┤
│ STICKY SCENE  "What the chain sees / what it never will"     │
├──────────────────────────────────────────────────────────────┤
│ WHY IT'S HARD  three oversized editorial statements          │
├──────────────────────────────────────────────────────────────┤
│ CHAPTER 01  Audit & FX   (amber/blue tint, product frame)    │
│ CHAPTER 02  Fund & lock  (teal tint, product frame)          │
│ CHAPTER 03  Private claim (violet/green tint, product frame) │
├──────────────────────────────────────────────────────────────┤
│ HOW IT WORKS  sticky 4-step protocol rail with progress      │
├──────────────────────────────────────────────────────────────┤
│ TRUST  custody diagram + live contract links + stack wordmarks│
├──────────────────────────────────────────────────────────────┤
│ BUILDER BAND  deep navy contrast, SDK snippet, GitHub/README │
├──────────────────────────────────────────────────────────────┤
│ FINAL CTA  giant display headline + two actions              │
├──────────────────────────────────────────────────────────────┤
│ FOOTER  minimal links, contracts, "Stellar Testnet only"      │
└──────────────────────────────────────────────────────────────┘
```

### 4.1 Navigation (`SiteHeader`)

- White/canvas background at 80% with blur, hairline bottom border, height 68px.
- Left: Confide wordmark (keep the existing mark/name; restyle the mark from neon acid to deep navy/cobalt or keep a small green live accent; drop the "payroll / escrow" mono suffix or make it a quiet sentence-case label).
- Center/left links: `Product`, `How it works`, `Security` — smooth-scroll anchors on the landing. Keep working app routes accessible in the header/footer (`Employer workspace`, `My payouts` can live in the footer or a compact secondary group; don't drop them entirely).
- Right: quiet `Stellar Testnet` pill with green live dot + navy pill button `Open app` → `/employer`.
- Mobile: logo + `Open app` + hamburger sheet.

### 4.2 Hero

**Copy (draft):**
- Label pill: `Confidential B2B payroll on Stellar`
- H1: **Salaries stay private. Compliance stays provable.**
- Sub: *Pay global contractors and vendors in USDC. Your team claims with Face ID, your finance team locks one audited batch, and the public chain learns nothing except that every payout was compliant.*
- Primary CTA: `Open Workspace` → `/dashboard` (keep exact label for existing e2e).
- Secondary: `Sign In` → `/login` (keep exact label).
- Tertiary text link: `See how a private claim works ↓` → `#claim`.
- Trust row: `Groth16 · BN254` · `Merkle root + nullifier only` · `Stellar Testnet` + the live contract trust strip compressed into a quiet inline strip under the hero (test IDs preserved, real Stellar Expert links visible without shouting).

**Hero art (the signature parallax):**
Layered "payroll dossier" on the right (stacked below text on mobile):

- Depth 1 (0.15x): soft cool tint wash and dot-matrix texture backdrop (blue/teal, very low opacity).
- Depth 2 (0.28x): ambient document sheets (invoice PDF edge, payroll CSV card) rotated slightly, white surfaces with cool hairlines.
- Depth 3 (0.45x): main payroll table card — rows with avatar initial, name, currency, amount, KYC check:
  - `Ana Rojas · CLP 1,200,000 · KYC ✓`
  - `Deniz Kaya · TRY 48,000 · KYC ✓`
  - `Budi Santoso · IDR 18,500,000 · KYC ✓`
- Depth 4 (0.65x, scroll-scrubbed): redaction layer — as scroll progress 0→1, each amount/name gets a navy ink bar wipe (`••••••`) and the "Public ledger" chip in front starts empty.
- Depth 5 (0.85x): floating chips — Reflector FX quote (teal), Passkey Face ID ring (blue), Trustless Work escrow chip (green).
- Depth 6 (1.0x, front): a small "Stellar ledger" card (navy header on white) showing only `merkle_root 1ab67f11…a719` and `nullifier 9c2e…04f1`; during scroll the private sheet folds into 4 leaves → binary tree lines → this single root card.

Pointer parallax on desktop: each layer shifts ±4–10px based on pointer, eased with rAF, disabled on coarse pointers.

End state (scroll progress = 1): the hero art has become a clean root card with `0 bytes on chain` label, handing off to the sticky scene.

### 4.3 Sticky scene — "What the chain sees"

`min-height: 220vh` outer wrapper, inner `position: sticky; top: 0; height: 100vh`. No scroll-jacking (native scroll only, sticky visuals).

- Left third (sticky): label `Privacy by construction`, H2 **The public chain sees a root. Nothing else.**, short paragraph, two small stat lines with units: `0` salary amounts published · `256`-byte proof verified on Soroban.
- Right two-thirds: two planes:
  - Back plane (moves at 0.35x, blurred slightly): the full payroll sheet with names, local amounts, KYC flags, claim links on white. Scrolls upward slower, then slides behind a frosted cool-white "shield" pane and fades to 10%.
  - Front plane (moves at 0.8x): an explorer-style ledger card that stays crisp: navy-ink header, `commit_batch`, aggregate total `36,435,000,000 stroops`, `merkleRoot 1ab67f11…a719`, `nullifierSpent: false → true`, `proof: valid`.
- Progress choreography (0–100%): 0–30% private sheet visible; 30–55% rows turn into leaves and fold into tree; 55–80% shield pane covers private plane; 80–100% only root + proof badge remain, badge `salaries & identities leaked: 0 bytes` in green.
- Mobile: no pinning. Stack a simplified private-sheet card and public-ledger card, with tiny scroll-linked translate (±24px) only.

### 4.4 "Why it's hard" editorial band

Three plain statements on canvas/white with large numerals and hairline dividers, no cards:

1. **Every on-chain salary is public.** Amounts and wallet graphs are readable by competitors, coworkers and the public.
2. **Mixers trade privacy for compliance.** Confidential payroll only works if KYC is enforced mathematically.
3. **Spreadsheets hide expensive mistakes.** Duplicates, math errors and missing KYC slip through manual review.

Each statement pairs a small concrete artifact on the right (e.g. a leaked ledger address line, a `kycVerified == 1` constraint line, a duplicate invoice row with amber warning pill). One footer line: *Confide solves all three in one batch.*

### 4.5 Product chapters (the proof, not a feature grid)

Three alternating full-width chapters. Each: soft cool tint backdrop, one sticky/offset product frame built from real UI states (white cards, real data tables, no stock illustrations, no generic icon cards), short editorial copy, 2–3 concrete capability bullets, and a deep link into the live app.

**Chapter 01 — "Messy invoices in. Clean batch out."** (blue-soft tint + amber warning accents)
- Product frame: Audit table with a flagged duplicate `INV-CLP-001`, severity pill in amber/red, one-click resolve, Reflector FX quote chip `CLP → USDC · oracle timestamp`, exact stroops total.
- Copy covers AI auditor, deterministic checks, Invoice Studio.
- Link: `Try the Invoice Studio` → `/dashboard/invoices`.
- Local parallax: audit frame translates at 0.9x while two flag chips drift at 0.5x and settle into place on scroll.

**Chapter 02 — "One lump sum leaves treasury. Nothing else."** (teal-soft tint)
- Product frame: Lock batch screen: solvency equation `sum(leaf) === total ✓`, `mpcUsdc >= total ✓`, Fystack MPC aggregate transfer, Trustless Work escrow card, Merkle root commit.
- Copy covers Fystack MPC, Trustless Work, Reflector solvency.
- Link: `Preview a payroll run` → `/employer`.
- Local parallax: escrow card sits in front (1x), root card behind (0.6x).

**Chapter 03 — "No seed phrase. No leaked salary. Just Face ID."** (violet-soft tint + green verified accents)
- Product frame: Claim portal: Passkey prompt, 256-byte Groth16 proof payload preview, public inputs, nullifier, `Generate ZK Proof & Claim`, Stellar Explorer confirmation.
- Copy covers Passkey Smart Wallets, browser proving, Soroban BN254 verifier, OpenZeppelin Relayer gas sponsorship.
- Link: `Inspect the privacy explorer` → `/dashboard/privacy`.
- Local parallax: proof fields stack in depth, nullifier chip slides into `spent` state on enter.

**What happens to the 8 feature cards:** content is folded into the three chapters plus a compact "Also in the box" row of 3 text links (Invoice Studio, ZK Compliance SDK, Analytics) — no icon card grid.

### 4.6 How it works — sticky protocol rail

Left column sticky: label `Protocol`, H2 **Four steps from invoice to private payout.**, tiny note `Every boundary is swappable for deterministic tests; live adapters target Stellar Testnet.`

Right column: four tall steps that scroll normally:
1. `01 Audit & approve` — structured extraction, anomaly gate.
2. `02 Price & prove solvency` — Reflector FX into stroops, 100% reserve invariant.
3. `03 Fund escrow & commit root` — Fystack MPC aggregate transfer → Trustless Work escrow → `commit_batch(root)`.
4. `04 Claim in private` — Passkey wallet → browser Groth16 proof → Soroban verify + nullifier → USDC release.

A thin vertical progress line fills as each step enters the viewport (IntersectionObserver sets `aria-current="step"`). Each step carries a small real micro-diagram instead of a code block: leaf→tree→root; equation chips; transaction flow; proof check.

### 4.7 Trust & custody

- H2: **Built so the money can't lie.**
- **Custody map** instead of six layer cards: a horizontal flow diagram (`Fystack MPC treasury → Trustless Work escrow → Soroban verifier → Passkey wallet`) with the two supporting rails (Reflector FX, OpenZeppelin Relayer) underneath. Each node has a short "Sees / Never sees" two-liner; on mobile it becomes a vertical list with hairline separators. Nodes are white cards on surface-muted band with hairline connectors in slate, active path in cobalt/teal.
- **Live proof strip:** restyle `ContractTrustStrip` into the light palette as a quiet 2-column evidence row: verifier contract + escrow contract, full/short IDs in navy on white, `Verify … on Stellar Expert` links in cobalt, `Stellar Testnet` (green) + `Fystack Sandbox` (blue) badges. Keep all four test IDs and link labels intact.
- **Zero-leak guarantee** rewritten as three large statements with the heading **Custody & Zero-Leak Guarantee** preserved (e2e expects this heading and an `<article>` containing "Corporate MPC treasury" with one `<svg>`; adapt structure or update the test intentionally).
- **Stack row:** plain wordmarks for Stellar, Fystack, Trustless Work, Reflector, OpenZeppelin Relayer, Passkey Kit, Circom/snarkjs. Only real integrations, no fake customer logos.

### 4.8 Builder SDK contrast band

Full-bleed deep navy (`#0B1626`) band, cool white text, acts as the page's one dark moment before the CTA.
- H2: **Build confidential payouts into your own app.**
- Short copy + one clean API snippet (Merkle builder → prove → verify) on a slightly lifted navy panel with teal/violet syntax hints, Saans with tabular numbers.
- Link: `Read the SDK docs` (README / GitHub). No fake npm download numbers.

### 4.9 Final CTA + footer

- Giant display on canvas with a subtle cool radial wash (blue-teal at very low opacity): **Payroll that stays private. Proof that doesn't.**
- Actions: `Open Workspace` → `/dashboard` (navy), `Preview Payroll Run` → `/employer` (white with hairline border).
- Footnote: `Stellar Testnet only · USDC settlement · Non-custodial escrow`.
- Footer: 2 rows max. Left: mark + name. Middle: Product / My payouts / Employer workspace / Login. Right: contract links + `Stellar Testnet only`. No tagline soup.

---

## 5. Parallax & motion specification

### 5.1 Stack (no new heavy dependency)

- React 19 + Next 16, plain CSS + one tiny client hook. No Framer Motion/Motion needed; if later desired, one library only.
- **CSS scroll-driven animations** (`animation-timeline: view()` / `scroll()`) where supported for simple depth drift; JS `IntersectionObserver` + rAF progress hook for the two scrubbed scenes (hero redaction, sticky ledger). Both paths share the same CSS custom properties (`--p` 0→1, `--mx`, `--my`), so fallback is a static composed state.
- Only `transform` and `opacity` animate. No `top/left/height` animation. No canvases, no WebGL, no scroll-jacking, no custom scrollbars.

### 5.2 Depth scale

| Layer | Pointer (desktop) | Scroll factor | Notes |
| --- | --- | --- | --- |
| Backdrop shapes | ±2px | 0.15 | subtle |
| Document sheets | ±4px | 0.28 | |
| Payroll sheet | ±6px | 0.45 | |
| Redaction/root overlay | ±8px | 0.65 | scrubbed by progress |
| Floating chips | ±10px | 0.85 | capped inside frame |
| Ledger card (front) | 0 | 1.0 | crisp anchor |

All parallax transforms are clamped, wrapped in an overflow-hidden stage, and smoothed with a lerp factor (~0.12) on rAF.

### 5.3 Motion tokens

| Token | Value | Use |
| --- | --- | --- |
| `--ease-out` | `cubic-bezier(0.22, 1, 0.36, 1)` | reveals, hover |
| Reveal | 480ms, opacity 0→1, translateY 16px→0 | section entrances, once |
| Hover lift | `translateY(-2px)` + border darken, 180ms | cards, buttons |
| Progress | scroll-linked | scenes, step line |
| Ambient | none | no infinite loops except a 2.4s live-dot pulse and optional slow chip float |

### 5.4 Accessibility & performance guardrails

- `prefers-reduced-motion: reduce`: disable all pointer/scroll parallax, show final composed states immediately, no reveal animations, no pulsing dot. All content must be present in the DOM without scroll (never `opacity: 0` dependent on JS).
- Content is server-rendered; client components only wrap the visual stages and hooks.
- Semantic landmarks: one `h1`, sections with `aria-labelledby`, sticky scenes have text equivalents in DOM, decorative layers `aria-hidden="true"`.
- Keyboard/focus: visible 2px cobalt focus rings (existing design-system ring), skip link, no focusable elements inside decorative parallax layers.
- Budgets: landing JS added ≤ 10–15KB gzipped; LCP < 2.0s on mobile; CLS < 0.05; 60fps on mid-tier laptop; no layout reads in scroll handlers (only cached rects via ResizeObserver/IntersectionObserver).
- Images: if any raster product stills are used, AVIF/WebP + width/height; prefer DOM-built product frames (crisper, themeable, accessible, no stale screenshots).
- Contrast: navy ink on white > 14:1; muted slate on white ≥ 4.5:1; accent ink on tint pairs all checked.

---

## 6. Component & file plan

```text
apps/web/
  app/
    globals.css                      # landing utility classes, keyframes, reduced-motion rules (reuses ds tokens)
    (site)/
      layout.tsx                     # cool light shell using ds tokens, remove fixed grid/glow background
      page.tsx                       # server component composing sections only
  components/
    SiteHeader.tsx                   # light nav, anchor links, mobile sheet
    SiteFooter.tsx                   # minimal light footer
    marketing/
      ContractTrustStrip.tsx         # restyled light, test IDs + link names preserved
      LandingHero.tsx                # server copy + client ParallaxStage
      ParallaxStage.tsx              # generic depth/pointer stage (client, rAF, CSS vars)
      PayrollDossierArt.tsx          # layered hero art + redaction choreography
      LedgerScene.tsx                # sticky "what the chain sees" scene (client)
      ProofChapters.tsx              # chapters + product frames (server)
      ProductFrame.tsx               # browser/app frame chrome (white surface, cool hairline)
      ProtocolRail.tsx               # sticky steps + progress line
      CustodyMap.tsx                 # flowchart + never-sees notes
      BuilderBand.tsx                # deep navy SDK section
      useScrollProgress.ts           # shared rAF/IO hook (client)
  lib/design-system/
    tokens.ts                        # add landing section referencing existing trust palette + parallax rules
docs/design-system.md                # document landing adoption + parallax rules
e2e/browser/landing-claim-trust.spec.ts  # update only where structure intentionally changes
```

**Testing / compatibility notes:**
- Existing landing spec asserts: `contract-trust-strip` test id, text `Stellar Testnet` + `Fystack Sandbox`, two Stellar Expert links with exact names, heading `Custody & Zero-Leak Guarantee`, an `<article>` containing `Corporate MPC treasury` with exactly one `<svg>`, and links `Sign In` (`/login`) and `Open Workspace` (`/dashboard`).
- Either preserve these as visible structure or update the spec alongside the redesign; prefer keeping the meaningful ones (links, trust strip, guarantee heading) and rewriting the brittle icon-count assertion intentionally.
- Add a new browser check: reduced-motion renders all final states; parallax stage does not cause horizontal overflow at 375px.

---

## 7. Implementation phases

1. **Foundation** — cool light shell using ds tokens, header/footer, typography scale, remove old dark background layers. Ship a clean readable baseline.
2. **Hero + signature parallax** — layered dossier, scroll redaction → root handoff, pointer parallax, reduced-motion static state, responsive behavior.
3. **Sticky ledger scene** — two planes, scroll choreography, mobile fallback.
4. **Editorial body** — why-it's-hard band, three proof chapters with product frames, using real sample data (Ana/Deniz/Budi from `sample_payroll_q4.csv`).
5. **Protocol rail + custody map + trust strip restyle.**
6. **Builder band, final CTA, footer.**
7. **Polish & verification** — reduced-motion, mobile 375/390, tablet 768, desktop 1440, Lighthouse budgets, typecheck, update/extend e2e, visual snapshots (optional).

Each phase ends with a reviewable checkpoint and a conventional commit.

---

## 8. Decisions to confirm before build

1. **Theme:** adopt the existing cool light design-system palette on the landing (cool mist/white, navy ink, cobalt/teal/violet accents) — dashboard and landing finally share one language. No warm colors anywhere.
2. **Brand name/mark:** keep **Confide** name and "C" mark, restyle mark from neon acid to deep navy with a small green live dot or cobalt accent? (Recommended: keep name, retire acid lime on the landing.)
3. **Hero signature:** confirm the scroll redaction → Merkle root moment and whether the 3 sample contractors (CLP/TRY/IDR) may appear as clearly demo data.
4. **Copy tone:** plain-language headlines with technical details in captions and the proof sections (recommended). Keep exact e2e labels `Open Workspace` and `Sign In`.
5. **Optional italic serif accent** in display headlines: yes (one extra ~20KB font) or no (Saans only, recommended for speed and design-system consistency).
