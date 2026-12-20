// Shared film kit: camera over real app captures, kinetic type, callouts, brand mark.

import React from "react";
import { Video } from "@remotion/media";
import { AbsoluteFill, interpolate, staticFile, useCurrentFrame } from "remotion";
import { easings } from "../easings";
import { colors, fonts } from "../theme";

export type EaseName = keyof typeof easings | "linear";

export const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));

const ease = (name: EaseName | undefined, t: number): number => {
  const x = clamp01(t);
  if (!name || name === "linear") return x;
  return easings[name](x);
};

type NumericKey = { frame: number; value: number; ease?: EaseName };

const sampleKeys = (frame: number, keys: readonly NumericKey[]): number => {
  const first = keys[0];
  if (!first) return 0;
  if (frame <= first.frame) return first.value;
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1];
    const b = keys[i];
    if (!a || !b) continue;
    if (frame <= b.frame) {
      const span = Math.max(1, b.frame - a.frame);
      const t = ease(b.ease, (frame - a.frame) / span);
      return a.value + (b.value - a.value) * t;
    }
  }
  return keys[keys.length - 1]?.value ?? 0;
};

export type CamKey = {
  frame: number;
  scale: number;
  /** Focus point in source pixels; it is placed at (cx, cy) (default: canvas centre). */
  fx: number;
  fy: number;
  cx?: number;
  cy?: number;
  ease?: EaseName;
};

export type CamScreenProps = {
  src: string;
  width?: number;
  height?: number;
  keys: readonly CamKey[];
  background?: string;
  style?: React.CSSProperties;
  children?: React.ReactNode;
  /** Extra overlay in the screenshot's own coordinates (moves with the camera). */
  inside?: React.ReactNode;
};

/** Screenshot / capture camera. Source width/height are the image's logical CSS size. */
export const CamScreen: React.FC<CamScreenProps> = ({
  src,
  width = 1920,
  height = 1080,
  keys,
  background = colors.background,
  style,
  children,
  inside,
}) => {
  const frame = useCurrentFrame();
  const resolved = keys.map((k) => {
    const cx = k.cx ?? 960;
    const cy = k.cy ?? 540;
    return {
      frame: k.frame,
      scale: k.scale,
      tx: cx - k.fx * k.scale,
      ty: cy - k.fy * k.scale,
      ease: k.ease,
    };
  });
  const scale = sampleKeys(
    frame,
    resolved.map((k) => ({ frame: k.frame, value: k.scale, ease: k.ease })),
  );
  const tx = sampleKeys(
    frame,
    resolved.map((k) => ({ frame: k.frame, value: k.tx, ease: k.ease })),
  );
  const ty = sampleKeys(
    frame,
    resolved.map((k) => ({ frame: k.frame, value: k.ty, ease: k.ease })),
  );

  return (
    <AbsoluteFill style={{ overflow: "hidden", background, ...style }}>
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width,
          height,
          transformOrigin: "0 0",
          transform: `translate(${tx}px, ${ty}px) scale(${scale})`,
        }}
      >
        <img
          src={staticFile(src)}
          alt=""
          draggable={false}
          style={{ position: "absolute", left: 0, top: 0, width, height, maxWidth: "none" }}
        />
        {inside}
      </div>
      {children}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// Kinetic type: words rise through a line mask. One move reused across the film.
// ---------------------------------------------------------------------------
export type RiseTitleProps = {
  lines: readonly string[];
  startFrame: number;
  perWord?: number;
  duration?: number;
  lineDelay?: number;
  style?: React.CSSProperties;
  lineStyle?: React.CSSProperties;
  wordStyle?: (word: string, lineIndex: number, wordIndex: number) => React.CSSProperties | undefined;
};

export const RiseTitle: React.FC<RiseTitleProps> = ({
  lines,
  startFrame,
  perWord = 2.2,
  duration = 18,
  lineDelay = 7,
  style,
  lineStyle,
  wordStyle,
}) => {
  const frame = useCurrentFrame();
  return (
    <div style={{ fontFamily: fonts.display, ...style }}>
      {lines.map((line, lineIndex) => {
        const words = line.split(" ").filter(Boolean);
        return (
          <div
            key={`${lineIndex}-${line}`}
            style={{ overflow: "hidden", paddingBottom: "0.08em", ...lineStyle }}
          >
            <div style={{ display: "block", whiteSpace: "nowrap" }}>
              {words.map((word, wordIndex) => {
                const start = startFrame + lineIndex * lineDelay + wordIndex * perWord;
                const p = interpolate(frame - start, [0, duration], [0, 1], {
                  extrapolateLeft: "clamp",
                  extrapolateRight: "clamp",
                  easing: easings.slowInLand,
                });
                return (
                  <span
                    key={`${wordIndex}-${word}`}
                    style={{
                      display: "inline-block",
                      opacity: p,
                      transform: `translateY(${(1 - p) * 112}%)`,
                      marginRight: wordIndex === words.length - 1 ? 0 : "0.22em",
                      ...wordStyle?.(word, lineIndex, wordIndex),
                    }}
                  >
                    {word}
                  </span>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
};

// ---------------------------------------------------------------------------
// Callouts and tags
// ---------------------------------------------------------------------------
export type CalloutProps = {
  startFrame: number;
  endFrame?: number;
  eyebrow?: string;
  title: string;
  body?: string;
  x: number;
  y: number;
  width?: number;
  tone?: "dark" | "light";
  accent?: string;
  align?: "left" | "center";
};

export const Callout: React.FC<CalloutProps> = ({
  startFrame,
  endFrame,
  eyebrow,
  title,
  body,
  x,
  y,
  width = 560,
  tone = "dark",
  accent = colors.accent,
  align = "left",
}) => {
  const frame = useCurrentFrame();
  const enter = interpolate(frame - startFrame, [0, 16], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: easings.slowInLand,
  });
  const exit =
    endFrame === undefined
      ? 1
      : interpolate(frame, [endFrame - 10, endFrame], [1, 0], {
          extrapolateLeft: "clamp",
          extrapolateRight: "clamp",
        });
  const dark = tone === "dark";
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: y,
        width,
        opacity: enter * exit,
        transform: `translateY(${(1 - enter) * 20}px) scale(${0.98 + 0.02 * enter})`,
        transformOrigin: "left bottom",
        background: dark ? "rgba(15, 28, 46, 0.94)" : "rgba(255, 255, 255, 0.96)",
        color: dark ? colors.darkInk : colors.ink,
        border: `1px solid ${dark ? "rgba(244,245,247,0.12)" : colors.border}`,
        borderRadius: 18,
        padding: "20px 26px 22px",
        boxShadow: "0 24px 60px rgba(7, 8, 10, 0.28), 0 2px 4px rgba(7, 8, 10, 0.18)",
        backdropFilter: "blur(14px)",
        fontFamily: fonts.ui,
        textAlign: align,
        boxSizing: "border-box",
      }}
    >
      <div style={{ display: "flex", alignItems: "stretch", gap: 16 }}>
        <div style={{ width: 4, borderRadius: 2, background: accent, flexShrink: 0 }} />
        <div style={{ minWidth: 0 }}>
          {eyebrow ? (
            <div
              style={{
                fontSize: 15,
                fontWeight: 650,
                letterSpacing: "0.08em",
                textTransform: "uppercase",
                color: dark ? "rgba(244,245,247,0.58)" : colors.inkMuted,
                marginBottom: 7,
              }}
            >
              {eyebrow}
            </div>
          ) : null}
          <div
            style={{
              fontFamily: fonts.display,
              fontSize: 32,
              fontWeight: 600,
              letterSpacing: "-0.035em",
              lineHeight: 1.08,
            }}
          >
            {title}
          </div>
          {body ? (
            <div
              style={{
                marginTop: 9,
                fontSize: 21,
                lineHeight: 1.35,
                color: dark ? "rgba(244,245,247,0.74)" : colors.inkMuted,
              }}
            >
              {body}
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
};

export const Tag: React.FC<{
  children: React.ReactNode;
  tone?: "blue" | "green" | "ink" | "red" | "dark";
  style?: React.CSSProperties;
}> = ({ children, tone = "blue", style }) => {
  const palette = {
    blue: { bg: colors.blueSoft, fg: colors.accent, border: "rgba(29,78,216,0.18)" },
    green: { bg: colors.greenSoft, fg: colors.green, border: "rgba(4,120,87,0.18)" },
    ink: { bg: "rgba(15,28,46,0.06)", fg: colors.ink, border: colors.border },
    red: { bg: colors.redSoft, fg: colors.red, border: "rgba(197,48,48,0.2)" },
    dark: { bg: "rgba(255,255,255,0.08)", fg: colors.darkInk, border: "rgba(255,255,255,0.14)" },
  }[tone];
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 8,
        padding: "9px 15px",
        borderRadius: 999,
        background: palette.bg,
        color: palette.fg,
        border: `1px solid ${palette.border}`,
        fontSize: 18,
        fontWeight: 560,
        fontFamily: fonts.ui,
        whiteSpace: "nowrap",
        ...style,
      }}
    >
      {children}
    </span>
  );
};

export const BrandMark: React.FC<{ size?: number; tone?: "color" | "white" }> = ({
  size = 44,
  tone = "color",
}) => (
  <svg width={size} height={size} viewBox="0 0 44 44" aria-hidden="true">
    <rect
      x="2"
      y="2"
      width="40"
      height="40"
      rx="12"
      fill={tone === "color" ? colors.accent : colors.surface}
    />
    <g fill={tone === "color" ? "#ffffff" : colors.accent}>
      <circle cx="22" cy="12.5" r="3.4" />
      <circle cx="22" cy="31.5" r="3.4" />
      <circle cx="12.5" cy="22" r="3.4" />
      <circle cx="31.5" cy="22" r="3.4" />
      <circle cx="22" cy="22" r="2.1" opacity="0.72" />
    </g>
  </svg>
);

/** Dark surround with a cut-out highlight around a rectangle of the shot. */
export const SpotlightRect: React.FC<{
  x: number;
  y: number;
  w: number;
  h: number;
  dim?: number;
  color?: string;
  radius?: number;
  opacity?: number;
  label?: string;
}> = ({ x, y, w, h, dim = 0.55, color = colors.redBright, radius = 16, opacity = 1 }) => (
  <div
    style={{
      position: "absolute",
      left: x,
      top: y,
      width: w,
      height: h,
      borderRadius: radius,
      border: `2px solid ${color}`,
      boxShadow: `0 0 0 9999px rgba(7, 8, 10, ${dim}), 0 0 0 4px rgba(255,255,255,0.04)`,
      opacity,
      pointerEvents: "none",
      boxSizing: "border-box",
    }}
  />
);

/** Horizontal step ribbon, e.g. Reflector FX -> Fystack MPC -> Trustless Work Escrow. */
export const ProcessRibbon: React.FC<{
  steps: readonly string[];
  activeIndex: number;
  startFrame: number;
  y?: number;
}> = ({ steps, activeIndex, startFrame, y = 964 }) => {
  const frame = useCurrentFrame();
  const p = interpolate(frame - startFrame, [0, 14], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: easings.slowInLand,
  });
  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        right: 0,
        top: y,
        display: "flex",
        justifyContent: "center",
        opacity: p,
        transform: `translateY(${(1 - p) * 18}px)`,
        fontFamily: fonts.ui,
        pointerEvents: "none",
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 10,
          padding: "12px 16px",
          borderRadius: 999,
          background: "rgba(255,255,255,0.94)",
          border: `1px solid ${colors.border}`,
          boxShadow: "0 18px 44px rgba(15,28,46,0.16)",
          backdropFilter: "blur(12px)",
        }}
      >
        {steps.map((step, i) => {
          const active = i === activeIndex;
          return (
            <React.Fragment key={step}>
              <div
                style={{
                  padding: "9px 16px",
                  borderRadius: 999,
                  fontSize: 20,
                  fontWeight: active ? 650 : 500,
                  color: active ? colors.onAccent : colors.inkMuted,
                  background: active ? colors.ink : "transparent",
                  transition: "none",
                }}
              >
                {step}
              </div>
              {i < steps.length - 1 ? (
                <span style={{ color: colors.inkFaint, fontSize: 22, fontWeight: 500 }}>→</span>
              ) : null}
            </React.Fragment>
          );
        })}
      </div>
    </div>
  );
};

/** Dark matte around a rounded 16:9 screen window, like a clean screen recording. */
export const ScreenFrame: React.FC<{
  children: React.ReactNode;
  background?: string;
}> = ({ children, background = colors.background }) => (
  <AbsoluteFill style={{ background: "#171717", overflow: "hidden" }}>
    <div
      style={{
        position: "absolute",
        left: 160,
        top: 90,
        width: 1600,
        height: 900,
        borderRadius: 24,
        overflow: "hidden",
        background,
        border: "1px solid rgba(255,255,255,0.08)",
        boxShadow: "0 48px 120px rgba(0,0,0,0.55), 0 4px 16px rgba(0,0,0,0.35)",
      }}
    >
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: 1920,
          height: 1080,
          transformOrigin: "0 0",
          transform: "scale(0.8333333333)",
        }}
      >
        {children}
      </div>
    </div>
  </AbsoluteFill>
);

/** Full 1920×1080 live screen recording layer (no audio). */
export const Recording: React.FC<{ src: string }> = ({ src }) => (
  <AbsoluteFill style={{ background: "#eef2f7" }}>
    <Video
      src={staticFile(src)}
      volume={0}
      objectFit="cover"
      style={{ position: "absolute", left: 0, top: 0, width: 1920, height: 1080 }}
    />
  </AbsoluteFill>
);

/** Highlighted rectangle inside the film frame, or just a clear segment marker. */
export const Kicker: React.FC<{ children: React.ReactNode; color?: string; style?: React.CSSProperties }> = ({
  children,
  color = colors.accent,
  style,
}) => (
  <div
    style={{
      display: "flex",
      alignItems: "center",
      gap: 12,
      fontFamily: fonts.ui,
      fontSize: 18,
      fontWeight: 650,
      letterSpacing: "0.1em",
      textTransform: "uppercase",
      color,
      ...style,
    }}
  >
    <span style={{ width: 26, height: 2, background: color, borderRadius: 2 }} />
    {children}
  </div>
);
