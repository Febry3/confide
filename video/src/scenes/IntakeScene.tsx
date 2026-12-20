import React from "react";
import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { Callout, Recording, ScreenFrame } from "../components/Kit";
import { easings } from "../easings";
import { colors, fonts } from "../theme";

export const INTAKE = {
  resolvedIn: 980,
  approveClick: 1423,
  calloutEnd: 990,
};

export const SCENE_CUES = {
  resolvedIn: INTAKE.resolvedIn,
  approveClick: INTAKE.approveClick,
};

export const IntakeScene: React.FC = () => {
  const frame = useCurrentFrame();
  const approved = frame >= INTAKE.approveClick;
  const badgeIn = interpolate(frame, [540, 565, 930, 960], [0, 1, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const badgeShift = interpolate(frame, [540, 565], [14, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: easings.slowInLand,
  });
  const pillIn = interpolate(frame, [INTAKE.resolvedIn + 50, INTAKE.resolvedIn + 80], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: easings.slowInLand,
  });

  return (
    <ScreenFrame>
      <Recording src="recordings/intake.mp4" />

      <div
        style={{
          position: "absolute",
          right: 96,
          top: 98,
          display: "flex",
          alignItems: "center",
          gap: 10,
          padding: "11px 16px",
          borderRadius: 12,
          background: "rgba(197,48,48,0.94)",
          color: "#fff",
          fontFamily: fonts.ui,
          fontSize: 19,
          fontWeight: 600,
          opacity: badgeIn,
          transform: `translateY(${badgeShift}px)`,
          boxShadow: "0 14px 34px rgba(197,48,48,0.28)",
        }}
      >
        DUPLICATE_INVOICE + MISSING_KYC → approval locked
      </div>

      <Callout
        startFrame={450}
        endFrame={INTAKE.calloutEnd}
        eyebrow="AI extraction + deterministic validation"
        title="Blocks bad payouts automatically"
        body="Read-only AI · Zero custody · Never signs"
        x={96}
        y={792}
        width={650}
        accent={colors.red}
      />

      <div
        style={{
          position: "absolute",
          left: 120,
          top: 104,
          display: "flex",
          alignItems: "center",
          gap: 12,
          padding: "13px 20px",
          borderRadius: 999,
          background: "rgba(255,255,255,0.95)",
          border: `1px solid ${colors.border}`,
          boxShadow: "0 16px 40px rgba(15,28,46,0.12)",
          fontFamily: fonts.ui,
          fontSize: 22,
          fontWeight: 600,
          color: colors.ink,
          opacity: pillIn,
        }}
      >
        <span
          style={{
            width: 11,
            height: 11,
            borderRadius: 99,
            background: approved ? colors.green : colors.amber,
          }}
        />
        {approved ? "Batch approved" : "0 errors · ready to approve"}
      </div>

      <Callout
        startFrame={INTAKE.approveClick + 16}
        endFrame={1740}
        eyebrow="Approved · zero blocking errors"
        title="Clean batch. Ready for live FX."
        body="Every payout priced in Stroops · 100% solvency gate next"
        x={96}
        y={756}
        width={640}
        accent={colors.green}
      />
      <AbsoluteFill style={{ pointerEvents: "none" }} />
    </ScreenFrame>
  );
};
