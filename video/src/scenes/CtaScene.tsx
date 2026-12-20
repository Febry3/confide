import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { BrandMark, RiseTitle, Tag } from "../components/Kit";
import { easings } from "../easings";
import { colors, fonts } from "../theme";

export const CTA = {
  headlineAt: 12,
  buttonPulseAt: 250,
};

export const SCENE_CUES = {
  headline: CTA.headlineAt,
  buttonPulse: CTA.buttonPulseAt,
};

export const CtaScene: React.FC = () => {
  const frame = useCurrentFrame();

  const underline = interpolate(frame, [52, 86], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: easings.slowInLand,
  });
  const buttonIn = interpolate(frame, [72, 100], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: easings.slowInLand,
  });
  const pulse = interpolate(
    frame,
    [CTA.buttonPulseAt, CTA.buttonPulseAt + 8, CTA.buttonPulseAt + 16, CTA.buttonPulseAt + 26, CTA.buttonPulseAt + 34],
    [1, 1.04, 1, 1.035, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const tagsIn = interpolate(frame, [104, 132], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: easings.slowInLand,
  });
  const footerIn = interpolate(frame, [136, 164], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        background: "#ffffff",
        overflow: "hidden",
        fontFamily: fonts.ui,
        color: colors.ink,
      }}
    >
      {/* faint ruled guide */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundImage:
            "linear-gradient(rgba(15,28,46,0.035) 1px, transparent 1px), linear-gradient(90deg, rgba(15,28,46,0.035) 1px, transparent 1px)",
          backgroundSize: "120px 120px",
          maskImage: "radial-gradient(ellipse at center, black 30%, transparent 78%)",
          WebkitMaskImage: "radial-gradient(ellipse at center, black 30%, transparent 78%)",
        }}
      />

      <div
        style={{
          position: "absolute",
          top: 68,
          left: 0,
          right: 0,
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          gap: 16,
        }}
      >
        <BrandMark size={52} />
        <span
          style={{
            fontFamily: fonts.display,
            fontSize: 34,
            fontWeight: 650,
            letterSpacing: "-0.035em",
            color: colors.ink,
          }}
        >
          confide
        </span>
      </div>

      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          top: 286,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          textAlign: "center",
        }}
      >
        <RiseTitle
          lines={["Payroll that stays private.", "Proof that doesn’t."]}
          startFrame={CTA.headlineAt}
          perWord={2.4}
          duration={20}
          lineDelay={9}
          style={{
            fontFamily: fonts.display,
            fontSize: 122,
            fontWeight: 600,
            lineHeight: 0.98,
            letterSpacing: "-0.06em",
            color: colors.ink,
          }}
          lineStyle={{ textAlign: "center" }}
        />
        <svg width="670" height="24" viewBox="0 0 670 24" style={{ marginTop: 16 }}>
          <path
            d="M4 14 C 150 4, 280 18, 430 10 S 610 8, 666 12"
            fill="none"
            stroke="#82cfdd"
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray="700"
            strokeDashoffset={700 * (1 - underline)}
          />
        </svg>

        <div
          style={{
            marginTop: 68,
            display: "flex",
            alignItems: "center",
            gap: 24,
            opacity: buttonIn,
            transform: `translateY(${(1 - buttonIn) * 18}px)`,
          }}
        >
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 12,
              padding: "21px 36px",
              borderRadius: 999,
              background: colors.ink,
              color: "#ffffff",
              fontFamily: fonts.ui,
              fontSize: 26,
              fontWeight: 620,
              letterSpacing: "-0.015em",
              boxShadow: "0 20px 44px rgba(15,28,46,0.22)",
              transform: `scale(${pulse})`,
            }}
          >
            Open demo workspace
            <span style={{ fontSize: 28, lineHeight: 1 }}>→</span>
          </div>
          <div
            style={{
              fontFamily: fonts.ui,
              fontSize: 21,
              color: colors.inkMuted,
              textAlign: "left",
              lineHeight: 1.35,
            }}
          >
            Single-click judge access
            <br />
            Stellar Testnet · Fystack Sandbox
          </div>
        </div>

        <div
          style={{
            marginTop: 48,
            display: "flex",
            gap: 12,
            alignItems: "center",
            opacity: tagsIn,
            transform: `translateY(${(1 - tagsIn) * 12}px)`,
          }}
        >
          <Tag tone="green">● Live on Stellar Testnet</Tag>
          <Tag tone="ink">USDC settlement</Tag>
          <Tag tone="ink">Non-custodial escrow</Tag>
          <Tag tone="blue">Passkey smart wallets</Tag>
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          left: 0,
          right: 0,
          bottom: 58,
          textAlign: "center",
          fontFamily: fonts.ui,
          fontSize: 19,
          color: colors.inkFaint,
          opacity: footerIn,
        }}
      >
        Confidential B2B payroll &amp; vendor escrow on Stellar Testnet
      </div>
    </AbsoluteFill>
  );
};
