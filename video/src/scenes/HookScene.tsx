import React from "react";
import { AbsoluteFill, Sequence, interpolate, useCurrentFrame } from "remotion";
import { easings } from "../easings";
import { Kicker, Recording, RiseTitle, ScreenFrame } from "../components/Kit";
import { colors, fonts } from "../theme";

export const HOOK = {
  darkEnd: 440,
  ledgerStart: 760,
  exposed: [96, 150, 204] as const,
  meetAt: 318,
};

export const SCENE_CUES = {
  exposed1: HOOK.exposed[0],
  exposed2: HOOK.exposed[1],
  exposed3: HOOK.exposed[2],
  whiteCut: HOOK.darkEnd,
  ledgerCut: 700,
};

type FeedRow = {
  block: string;
  action: string;
  amount: string;
  detail: string;
  highlight?: { label: string; at: number };
};

const ROWS: readonly FeedRow[] = [
  {
    block: "58,221,904",
    action: "Payroll transfer",
    amount: "$8,400",
    detail: "Employee A · wallet 0x8f2c…c41a",
    highlight: { label: "Employee A · $8,400", at: HOOK.exposed[0] },
  },
  {
    block: "58,221,887",
    action: "Vendor payout",
    amount: "$12,000",
    detail: "Vendor Rate · wallet 0x44b1…9e07",
    highlight: { label: "Vendor Rate · $12,000", at: HOOK.exposed[1] },
  },
  {
    block: "58,221,871",
    action: "Treasury transfer",
    amount: "$48,000",
    detail: "Treasury Wallet · linked to payroll",
    highlight: { label: "Treasury Wallet → Linked", at: HOOK.exposed[2] },
  },
  {
    block: "58,221,854",
    action: "Contractor payout",
    amount: "$3,200",
    detail: "Employee C · wallet 0x9b77…a2d0",
  },
];

const HASH_TICKER =
  "0x8f2c41a9 · 0x44b17e07 · 0x9b770a2d0 · 0x03cd18f2 · 0xfe12bb09 · 0x71aaac92 · 0x5d49220b · 0xaa7f3841 · ";

const FeedPanel: React.FC<{ frame: number }> = ({ frame }) => {
  const block = 58_221_881 + Math.floor(frame * 0.55);
  const tickerShift = (frame * 3.2) % 280;
  return (
    <div
      style={{
        position: "absolute",
        left: 1034,
        top: 128,
        width: 774,
        height: 824,
        borderRadius: 24,
        background: "rgba(14, 16, 20, 0.94)",
        border: "1px solid rgba(244,245,247,0.1)",
        boxShadow: "0 40px 100px rgba(0,0,0,0.55)",
        overflow: "hidden",
        fontFamily: fonts.ui,
        color: colors.darkInk,
      }}
    >
      <div
        style={{
          height: 78,
          padding: "0 28px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          borderBottom: "1px solid rgba(244,245,247,0.09)",
          background: "rgba(255,255,255,0.02)",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <span
            style={{
              width: 10,
              height: 10,
              borderRadius: 999,
              background: colors.redBright,
              opacity: 0.72 + 0.28 * Math.sin(frame / 12),
            }}
          />
          <span
            style={{
              fontFamily: fonts.mono,
              fontSize: 15,
              letterSpacing: "0.08em",
              textTransform: "uppercase",
              color: "rgba(244,245,247,0.72)",
            }}
          >
            Stellar Testnet · Public Ledger
          </span>
        </div>
        <span style={{ fontFamily: fonts.mono, fontSize: 15, color: "rgba(244,245,247,0.48)" }}>
          #{block.toLocaleString("en-US")}
        </span>
      </div>

      <div style={{ padding: "0 22px", position: "relative" }}>
        {ROWS.map((row, index) => {
          const hl = row.highlight;
          const p = hl
            ? interpolate(frame - hl.at, [0, 10], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
                easing: easings.slowInLand,
              })
            : 0;
          const active = Boolean(hl) && frame >= (hl?.at ?? 0);
          return (
            <div
              key={row.block}
              style={{
                position: "relative",
                height: 154,
                marginTop: index === 0 ? 22 : 14,
                borderRadius: 16,
                padding: "22px 24px",
                boxSizing: "border-box",
                background: active ? "rgba(197, 48, 48, 0.14)" : "rgba(255,255,255,0.035)",
                border: `1.5px solid ${
                  active ? `rgba(255, 107, 122, ${0.55 + 0.25 * p})` : "rgba(244,245,247,0.08)"
                }`,
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
                <span
                  style={{
                    fontFamily: fonts.mono,
                    fontSize: 15,
                    color: "rgba(244,245,247,0.48)",
                  }}
                >
                  BLOCK {row.block}
                </span>
                <span style={{ fontSize: 18, fontWeight: 560, color: "rgba(244,245,247,0.7)" }}>
                  {row.action}
                </span>
              </div>
              <div
                style={{
                  marginTop: 14,
                  display: "flex",
                  alignItems: "baseline",
                  justifyContent: "space-between",
                }}
              >
                <span
                  style={{
                    fontSize: 34,
                    fontWeight: 600,
                    letterSpacing: "-0.04em",
                    color: colors.darkInk,
                  }}
                >
                  {row.amount}
                </span>
                <span
                  style={{
                    fontSize: 19,
                    color: active ? colors.redBright : "rgba(244,245,247,0.58)",
                    textDecoration: active ? "line-through" : "none",
                    textDecorationThickness: 2,
                  }}
                >
                  {row.detail}
                </span>
              </div>
              {hl ? (
                <div
                  style={{
                    position: "absolute",
                    right: 18,
                    top: 18,
                    transform: `scale(${0.9 + 0.1 * p})`,
                    transformOrigin: "right top",
                    opacity: p,
                    display: "flex",
                    alignItems: "center",
                    gap: 8,
                    padding: "7px 12px",
                    borderRadius: 8,
                    background: colors.red,
                    color: "#fff",
                    fontSize: 15,
                    fontWeight: 650,
                    letterSpacing: "0.01em",
                    boxShadow: "0 6px 18px rgba(197,48,48,0.35)",
                  }}
                >
                  <span style={{ width: 7, height: 7, borderRadius: 99, background: "#fff" }} />
                  EXPOSED · {hl.label}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>

      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 0,
          height: 54,
          borderTop: "1px solid rgba(244,245,247,0.08)",
          display: "flex",
          alignItems: "center",
          overflow: "hidden",
          background: "rgba(7,8,10,0.72)",
        }}
      >
        <div
          style={{
            whiteSpace: "nowrap",
            transform: `translateX(-${tickerShift}px)`,
            fontFamily: fonts.mono,
            fontSize: 14,
            color: "rgba(244,245,247,0.34)",
          }}
        >
          {HASH_TICKER}
          {HASH_TICKER}
        </div>
      </div>
    </div>
  );
};

const HookDark: React.FC = () => {
  const frame = useCurrentFrame();
  const calloutP = interpolate(frame, [200, 220], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: easings.slowInLand,
  });

  return (
    <AbsoluteFill style={{ background: colors.dark, overflow: "hidden" }}>
      {/* subtle ledger grid, no glow */}
      <AbsoluteFill
        style={{
          backgroundImage:
            "linear-gradient(rgba(244,245,247,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(244,245,247,0.035) 1px, transparent 1px)",
          backgroundSize: "96px 96px",
          opacity: 0.8,
        }}
      />
      <div
        style={{
          position: "absolute",
          left: 120,
          top: 148,
          width: 800,
        }}
      >
        <Kicker color={colors.redBright}>Public ledger · live</Kicker>
        <RiseTitle
          lines={["Your payroll,", "on a public", "ledger."]}
          startFrame={-60}
          style={{
            marginTop: 28,
            color: colors.darkInk,
            fontFamily: fonts.display,
            fontWeight: 600,
            fontSize: 126,
            lineHeight: 0.94,
            letterSpacing: "-0.06em",
          }}
        />
        <div
          style={{
            marginTop: 48,
            width: 660,
            opacity: calloutP,
            transform: `translateY(${(1 - calloutP) * 16}px)`,
          }}
        >
          <div style={{ height: 1, background: "rgba(244,245,247,0.16)", marginBottom: 28 }} />
          <div
            style={{
              fontFamily: fonts.display,
              fontSize: 40,
              lineHeight: 1.2,
              letterSpacing: "-0.035em",
              fontWeight: 500,
              color: "rgba(244,245,247,0.92)",
            }}
          >
            Public blockchains leak salaries.
            <br />
            Mixers break compliance.
          </div>
          <div
            style={{
              marginTop: 30,
              fontFamily: fonts.display,
              fontSize: 44,
              lineHeight: 1.1,
              letterSpacing: "-0.04em",
              fontWeight: 600,
              color: "#8fb5f0",
            }}
          >
            → Meet Confide.
          </div>
        </div>
      </div>
      <FeedPanel frame={frame} />
    </AbsoluteFill>
  );
};

export const HookScene: React.FC = () => {
  const frame = useCurrentFrame();
  const showLanding = frame >= HOOK.darkEnd - 10;
  const heroEnter = interpolate(
    frame,
    [HOOK.darkEnd - 10, HOOK.darkEnd + 14],
    [0, 1],
    {
      extrapolateLeft: "clamp",
      extrapolateRight: "clamp",
      easing: easings.violentPush,
    },
  );
  const captionOpacity = interpolate(frame, [640, 680], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: easings.slowInLand,
  });

  return (
    <ScreenFrame background={colors.dark}>
      {frame < HOOK.darkEnd + 18 ? <HookDark /> : null}

      {showLanding ? (
        <AbsoluteFill
          style={{
            transform: `translateY(${(1 - heroEnter) * 100}%)`,
            background: "#ffffff",
            boxShadow: "0 -24px 80px rgba(0,0,0,0.28)",
          }}
        >
          <Sequence from={HOOK.darkEnd - 10} durationInFrames={1200 - (HOOK.darkEnd - 10)}>
            <Recording src="recordings/landing.mp4" />
          </Sequence>
          <div
            style={{
              position: "absolute",
              left: 120,
              bottom: 66,
              display: "flex",
              alignItems: "center",
              gap: 18,
              padding: "14px 22px",
              borderRadius: 999,
              background: "rgba(255,255,255,0.94)",
              border: `1px solid ${colors.border}`,
              boxShadow: "0 18px 44px rgba(15,28,46,0.12)",
              fontFamily: fonts.ui,
              fontSize: 21,
              fontWeight: 560,
              color: colors.ink,
              opacity: captionOpacity,
            }}
          >
            <span style={{ width: 10, height: 10, borderRadius: 99, background: colors.green }} />
            0 salaries published · 256-byte proof verified on Soroban
          </div>
        </AbsoluteFill>
      ) : null}
    </ScreenFrame>
  );
};
