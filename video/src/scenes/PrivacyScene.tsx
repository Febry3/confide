import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { Callout, Recording, ScreenFrame } from "../components/Kit";
import { colors } from "../theme";

export const PRIVACY = {
  revealClick: 220,
  redactClick: 740,
};

export const SCENE_CUES = {
  revealClick: PRIVACY.revealClick,
  redactClick: PRIVACY.redactClick,
};

const paneOutline = (opacity: number, color: string, glow: string): React.CSSProperties => ({
  position: "absolute",
  border: `3px solid ${color}`,
  borderRadius: 20,
  boxShadow: `0 0 0 5px ${glow}, 0 18px 50px rgba(15,28,46,0.12)`,
  opacity,
  boxSizing: "border-box",
  pointerEvents: "none",
});

export const PrivacyScene: React.FC = () => {
  const frame = useCurrentFrame();
  const revealed = frame >= PRIVACY.revealClick && frame < PRIVACY.redactClick;

  const leftHighlight =
    interpolate(frame, [16, 40], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) *
      interpolate(frame, [150, 180], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) +
    interpolate(frame, [800, 830], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) *
      interpolate(frame, [920, 950], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const rightHighlight =
    interpolate(frame, [240, 280], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) *
    interpolate(frame, [690, 720], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });

  return (
    <ScreenFrame>
      <Recording src="recordings/privacy.mp4" />

      <div
        style={{
          ...paneOutline(Math.min(1, leftHighlight), colors.accent, "rgba(29,78,216,0.16)"),
          left: 437,
          top: 361,
          width: 644,
          height: 602,
        }}
      />
      <div
        style={{
          ...paneOutline(rightHighlight, colors.violet, "rgba(91,70,217,0.16)"),
          left: 1097,
          top: 361,
          width: 644,
          height: 602,
        }}
      />

      <Callout
        startFrame={20}
        endFrame={178}
        eyebrow="Public Stellar ledger"
        title="What the world sees"
        body="1 Merkle root · 1 aggregate total · 0 names · 0 salaries"
        x={96}
        y={792}
        width={660}
        accent={colors.accent}
      />
      <Callout
        startFrame={296}
        endFrame={700}
        eyebrow="Private Organization Vault"
        title="What only you see"
        body="3 contractors · exact amounts · KYC flags · off-chain only"
        x={1090}
        y={792}
        width={650}
        accent={colors.violet}
      />
      <div
        style={{
          position: "absolute",
          right: 96,
          top: 94,
          display: "flex",
          alignItems: "center",
          gap: 10,
          padding: "11px 18px",
          borderRadius: 999,
          background: "rgba(255,255,255,0.94)",
          border: `1px solid ${colors.border}`,
          boxShadow: "0 16px 40px rgba(15,28,46,0.12)",
          fontSize: 20,
          fontWeight: 600,
          color: colors.ink,
          fontFamily: "Saans, system-ui, sans-serif",
          opacity: interpolate(frame, [30, 55], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      >
        <span
          style={{
            width: 10,
            height: 10,
            borderRadius: 99,
            background: revealed ? colors.violet : colors.green,
          }}
        />
        {revealed ? "Private vault revealed" : "Private vault redacted by default"}
      </div>
    </ScreenFrame>
  );
};
