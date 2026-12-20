export interface ColorToken {
  readonly name: string;
  readonly token: string;
  readonly hex: string;
  readonly note: string;
}

export interface ColorGroup {
  readonly title: string;
  readonly caption: string;
  readonly tokens: ReadonlyArray<ColorToken>;
}

export const colorGroups: ReadonlyArray<ColorGroup> = [
  {
    title: "Surfaces",
    caption: "Cool mist canvas, pure white cards, crisp blue-gray hairlines.",
    tokens: [
      { name: "Canvas", token: "--color-ds-canvas", hex: "#F3F6FA", note: "Page background" },
      { name: "Surface", token: "--color-ds-surface", hex: "#FFFFFF", note: "Cards, sheets, inputs" },
      { name: "Surface soft", token: "--color-ds-surface-soft", hex: "#F8FAFC", note: "Story stages, nested panels" },
      { name: "Surface muted", token: "--color-ds-surface-muted", hex: "#E9EFF6", note: "Tracks, pressed, disabled" },
      { name: "Line", token: "--color-ds-line", hex: "#E1E8F0", note: "Default 1px border" },
      { name: "Line strong", token: "--color-ds-line-strong", hex: "#C8D3E1", note: "Inputs, hover borders" },
    ],
  },
  {
    title: "Ink",
    caption: "Deep navy-slate for type. Never pure #000 for body copy.",
    tokens: [
      { name: "Ink", token: "--color-ds-ink", hex: "#0F1C2E", note: "Headlines, primary buttons" },
      { name: "Ink soft", token: "--color-ds-ink-soft", hex: "#22344A", note: "Hover on ink surfaces" },
      { name: "Muted", token: "--color-ds-muted", hex: "#586A80", note: "Secondary copy, labels" },
      { name: "Faint", token: "--color-ds-faint", hex: "#8998AB", note: "Placeholders, axis hints" },
    ],
  },
  {
    title: "Action",
    caption: "Cobalt blue drives action and focus. Teal highlights live data and escrow movement.",
    tokens: [
      { name: "Blue", token: "--color-ds-blue", hex: "#1D4ED8", note: "Primary accent, focus ring" },
      { name: "Blue soft", token: "--color-ds-blue-soft", hex: "#E8F0FE", note: "Selected chips, info tint" },
      { name: "Teal", token: "--color-ds-teal", hex: "#0E7490", note: "Highlight data, live movement" },
      { name: "Teal ink", token: "--color-ds-teal-ink", hex: "#0B5F75", note: "Teal text on soft tint" },
    ],
  },
  {
    title: "Semantic",
    caption: "Each state has a text-safe ink, a soft tint and a border tint.",
    tokens: [
      { name: "Green", token: "--color-ds-green", hex: "#047857", note: "Verified, settled, positive delta" },
      { name: "Green soft", token: "--color-ds-green-soft", hex: "#E7F7F0", note: "Success badge & alert fill" },
      { name: "Amber", token: "--color-ds-amber", hex: "#946200", note: "Needs review, warnings" },
      { name: "Amber soft", token: "--color-ds-amber-soft", hex: "#FFF5D9", note: "Warning badge & alert fill" },
      { name: "Red", token: "--color-ds-red", hex: "#C53030", note: "Blocked, error, destructive" },
      { name: "Red soft", token: "--color-ds-red-soft", hex: "#FDECEC", note: "Error badge & alert fill" },
      { name: "Violet", token: "--color-ds-violet", hex: "#5B46D9", note: "Proofs, cryptography, ZK" },
      { name: "Violet soft", token: "--color-ds-violet-soft", hex: "#EEF0FF", note: "Proof metadata tint" },
    ],
  },
];

export interface TypeSpecimen {
  readonly name: string;
  readonly meta: string;
  readonly sample: string;
  readonly className: string;
}

export const typeScale: ReadonlyArray<TypeSpecimen> = [
  {
    name: "Display",
    meta: "56 / 60 · -5.5% · 560",
    sample: "Proof that doesn't leak.",
    className: "text-[clamp(38px,5vw,56px)] font-[560] leading-[1.02] tracking-[-0.055em]",
  },
  {
    name: "Heading 1",
    meta: "40 / 44 · -4.5% · 560",
    sample: "Payroll that stays private.",
    className: "text-[clamp(30px,3.6vw,40px)] font-[560] leading-[1.08] tracking-[-0.045em]",
  },
  {
    name: "Heading 2",
    meta: "28 / 32 · -3.5% · 560",
    sample: "Everything in one private batch.",
    className: "text-[clamp(23px,2.4vw,28px)] font-[560] leading-[1.14] tracking-[-0.035em]",
  },
  {
    name: "Heading 3",
    meta: "20 / 26 · -2.5% · 560",
    sample: "Reflector FX & solvency",
    className: "text-xl font-[560] leading-[1.3] tracking-[-0.025em]",
  },
  {
    name: "Body",
    meta: "15 / 24 · -0.5% · 400",
    sample: "Confidential B2B payroll and vendor escrow in USDC on Stellar Testnet.",
    className: "text-[15px] leading-6 tracking-[-0.005em] text-ds-ink-soft",
  },
  {
    name: "Small",
    meta: "13 / 20 · 0 · 400",
    sample: "Structured extraction is followed by deterministic math, duplicate, KYC and policy-cap checks.",
    className: "text-[13px] leading-5 text-ds-muted",
  },
  {
    name: "Label",
    meta: "12 / 16 · 0 · 520 · sentence case",
    sample: "Payment rail · Stellar Testnet · USDC",
    className: "text-xs font-medium leading-4 text-ds-muted",
  },
  {
    name: "Data & numeric",
    meta: "13 / 18 · 500 · tabular-nums",
    sample: "$36,435.00 · 364,350,000,000 · 1ab67f11…a719",
    className: "text-[13px] font-medium leading-[1.5] tabular-nums text-ds-ink-soft",
  },
];

export const spacingScale = [
  { token: "space-1", px: 4 },
  { token: "space-2", px: 8 },
  { token: "space-3", px: 12 },
  { token: "space-4", px: 16 },
  { token: "space-6", px: 24 },
  { token: "space-8", px: 32 },
  { token: "space-12", px: 48 },
  { token: "space-16", px: 64 },
] as const;

export const radiusScale = [
  { token: "radius-sm", value: "6px", note: "Tags, checkboxes" },
  { token: "radius-md", value: "10px", note: "Buttons, inputs" },
  { token: "radius-lg", value: "12px", note: "Nested panels" },
  { token: "radius-card", value: "16px", note: "Bento cards" },
  { token: "radius-sheet", value: "20px", note: "Hero frames, app windows" },
  { token: "radius-full", value: "999px", note: "Pills, badges, toggles" },
] as const;

export const elevationScale = [
  {
    token: "shadow-ds-card",
    label: "Card",
    note: "Default resting surface for bento cards and stories.",
    className: "shadow-ds-card",
  },
  {
    token: "shadow-ds-raised",
    label: "Raised",
    note: "Hovered cards, dashboard frames, popovers.",
    className: "shadow-ds-raised",
  },
  {
    token: "shadow-ds-overlay",
    label: "Overlay",
    note: "Toasts, mobile drawers, command surfaces.",
    className: "shadow-ds-overlay",
  },
] as const;

export const motionTokens = [
  { name: "Fast", value: "120ms", easing: "cubic-bezier(0.2, 0, 0, 1)", use: "Hover, press, icon swaps" },
  { name: "Base", value: "200ms", easing: "cubic-bezier(0.22, 1, 0.36, 1)", use: "Cards, tabs, toggles" },
  { name: "Slow", value: "320ms", easing: "cubic-bezier(0.22, 1, 0.36, 1)", use: "Toasts, overlays, drawers" },
  { name: "Flow", value: "2.8s", easing: "linear · infinite", use: "Dotted path current (decorative)" },
  { name: "Reduced motion", value: "0.01ms", easing: "none", use: "Required by prefers-reduced-motion" },
] as const;

export interface Principle {
  readonly index: string;
  readonly icon: "palette" | "grid" | "activity" | "sparkles";
  readonly title: string;
  readonly body: string;
  readonly do: string;
  readonly avoid: string;
}

export const principles: ReadonlyArray<Principle> = [
  {
    index: "01",
    icon: "palette",
    title: "Calm canvas, one accent",
    body: "Cool mist behind white cards, deep navy ink for hierarchy, cobalt blue only where the user can act or a primary data path needs to be followed.",
    do: "Reserve teal, green, amber and red for data, state and attention.",
    avoid: "Do not use colored buttons or gradients as decoration.",
  },
  {
    index: "02",
    icon: "grid",
    title: "Bento over boxes",
    body: "Each card answers a single question. A large tabular number is always paired with a label, unit or comparison so it can be read in one glance.",
    do: "Let density breathe: 16px card radius, 24px gaps, generous card padding.",
    avoid: "Do not nest card inside card without a tonal surface change.",
  },
  {
    index: "03",
    icon: "activity",
    title: "Texture with meaning",
    body: "Dot matrices, rings and segmented bars show flow, progress or composition. They are data marks first, visual rhythm second.",
    do: "Give every chart an accessible label and a text-equivalent value.",
    avoid: "Do not invent decorative numbers that look like live metrics.",
  },
  {
    index: "04",
    icon: "sparkles",
    title: "Motion explains state",
    body: "Motion confirms a change: a tab indicator slides, a card lifts 2px, a toast settles in. Nothing loops unless it signals live data flow.",
    do: "Use 120-320ms easing and honour prefers-reduced-motion.",
    avoid: "No bouncing cards, parallax scroll-jacking or attention loops.",
  },
];

export interface ReferenceItem {
  readonly name: string;
  readonly href: string;
  readonly tag: string;
  readonly borrow: string;
  readonly leave: string;
}

export const references: ReadonlyArray<ReferenceItem> = [
  {
    name: "Symmetry",
    href: "https://www.getsymmetry.com/",
    tag: "getsymmetry.com",
    borrow: "Editorial calm, confident display type, generous whitespace, one vivid accent per section and product-first storytelling.",
    leave: "Scroll-choreographed storytelling that hides core UI behind long animation sequences.",
  },
  {
    name: "beUI",
    href: "https://beui.dev/",
    tag: "beui.dev",
    borrow: "Purposeful component motion: sliding indicators, magnetic-feeling buttons, crisp state feedback and copy-paste-friendly primitives.",
    leave: "Playful novelty widgets that do not clarify a financial workflow.",
  },
  {
    name: "Bento dashboards",
    href: "https://saaspo.com/",
    tag: "Tessera · Fintrack · Semantic cache",
    borrow: "Large quiet metrics, one idea per card, dot-matrix texture, compact icon-led navigation and soft hairline borders.",
    leave: "Decorative charts without units, legends or accessible equivalents.",
  },
];

export interface NavItem {
  readonly id: string;
  readonly label: string;
  readonly index: string;
}

export interface NavGroup {
  readonly title: string;
  readonly items: ReadonlyArray<NavItem>;
}

export const navGroups: ReadonlyArray<NavGroup> = [
  {
    title: "Overview",
    items: [
      { id: "overview", label: "Introduction", index: "00" },
      { id: "principles", label: "Principles", index: "01" },
    ],
  },
  {
    title: "Foundations",
    items: [
      { id: "color", label: "Color", index: "02" },
      { id: "typography", label: "Typography", index: "03" },
      { id: "spacing", label: "Spacing & radius", index: "04" },
      { id: "elevation", label: "Elevation", index: "05" },
    ],
  },
  {
    title: "Components",
    items: [
      { id: "buttons", label: "Buttons", index: "06" },
      { id: "controls", label: "Inputs & controls", index: "07" },
      { id: "badges", label: "Badges & status", index: "08" },
      { id: "surfaces", label: "Cards & tables", index: "09" },
      { id: "skeletons", label: "Skeleton loaders", index: "10" },
      { id: "loading", label: "Loading circles", index: "11" },
      { id: "modal", label: "Modal", index: "12" },
      { id: "sonner", label: "Sonner toasts", index: "13" },
    ],
  },
  {
    title: "Data & motion",
    items: [
      { id: "dataviz", label: "Data visualization", index: "14" },
      { id: "motion", label: "Motion & feedback", index: "15" },
    ],
  },
  {
    title: "Patterns",
    items: [
      { id: "dashboard", label: "Dashboard shell", index: "16" },
      { id: "references", label: "References & adoption", index: "17" },
    ],
  },
];

export const flatNavItems: ReadonlyArray<NavItem> = navGroups.flatMap((group) => group.items);
