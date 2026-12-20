// theme.ts - Confide brand tokens. Palette measured from the product design system.
export const colors = {
  accent: "#1d4ed8",
  accentSoft: "rgba(29, 78, 216, 0.14)",
  onAccent: "#ffffff",
  background: "#f3f6fa",
  surface: "#ffffff",
  ink: "#0f1c2e",
  inkSoft: "#22344a",
  inkMuted: "#586a80",
  inkFaint: "#8998ab",
  border: "rgba(15, 28, 46, 0.10)",
  borderStrong: "#c8d3e1",
  shadowTint: "rgba(29, 78, 216, 0.16)",
  dark: "#07080a",
  darkSurface: "#0e1014",
  darkPanel: "#12151a",
  darkBorder: "rgba(244, 245, 247, 0.12)",
  darkInk: "#f4f5f7",
  darkMuted: "#969ba8",
  blueSoft: "#e8f0fe",
  green: "#047857",
  greenSoft: "#e7f7f0",
  teal: "#0e7490",
  tealSoft: "#e6f6f9",
  violet: "#5b46d9",
  violetSoft: "#eef0ff",
  amber: "#946200",
  amberSoft: "#fff5d9",
  red: "#c53030",
  redBright: "#ff6b7a",
  redSoft: "#fdecec",
} as const;

export const fonts = {
  display: "Saans, system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
  editorial: "Saans, Georgia, serif",
  ui: "Saans, system-ui, -apple-system, BlinkMacSystemFont, sans-serif",
  mono: "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
} as const;

export const canvas = { width: 1920, height: 1080 } as const;
export const canvasVertical = { width: 1080, height: 1920 } as const;

/** Blend two #rrggbb colors; t = 0 gives a, t = 1 gives b. */
export const blendHex = (a: string, b: string, t: number): string => {
  const channels = (hex: string) =>
    [hex.slice(1, 3), hex.slice(3, 5), hex.slice(5, 7)].map((h) => parseInt(h, 16));
  const [ar, ag, ab] = channels(a);
  const [br, bg, bb] = channels(b);
  return `#${[ar + (br - ar) * t, ag + (bg - ag) * t, ab + (bb - ab) * t]
    .map((n) => Math.round(n).toString(16).padStart(2, "0"))
    .join("")}`;
};
