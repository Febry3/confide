import React from "react";
import { AbsoluteFill, Sequence, interpolate, useCurrentFrame } from "remotion";
import { Callout, Recording, ScreenFrame } from "../components/Kit";
import { colors, fonts } from "../theme";

export const TREASURY = {
  fetchClick: 39,
  batchIn: 750,
};

export const SCENE_CUES = {
  fetchClick: TREASURY.fetchClick,
  batchIn: TREASURY.batchIn,
};

export const TreasuryScene: React.FC = () => {
  const frame = useCurrentFrame();
  const inFx = frame < TREASURY.batchIn;

  return (
    <ScreenFrame>
      {inFx ? (
        <Sequence from={0} durationInFrames={TREASURY.batchIn}>
          <Recording src="recordings/treasury-fx.mp4" />
        </Sequence>
      ) : (
        <Sequence from={TREASURY.batchIn} durationInFrames={1620 - TREASURY.batchIn}>
          <Recording src="recordings/batch-detail.mp4" />
        </Sequence>
      )}

      {inFx ? (
        <>
          <Callout
            startFrame={310}
            endFrame={700}
            eyebrow="Live on-chain oracle"
            title="Every local currency → exact USDC"
            body="Reflector Oracle Live FX → Fystack MPC funding → Trustless Work escrow"
            x={96}
            y={770}
            width={650}
            accent={colors.accent}
          />
        </>
      ) : (
        <>
          <Callout
            startFrame={TREASURY.batchIn + 100}
            endFrame={1620}
            eyebrow="Trustless Work · non-custodial escrow"
            title="One aggregate total. One Merkle root."
            body="Claim links stay off-chain. Zero salaries or identities reach the public ledger."
            x={96}
            y={772}
            width={650}
            accent={colors.green}
          />
          <div
            style={{
              position: "absolute",
              right: 96,
              bottom: 64,
              padding: "11px 18px",
              borderRadius: 999,
              background: "rgba(255,255,255,0.94)",
              border: `1px solid ${colors.border}`,
              boxShadow: "0 16px 40px rgba(15,28,46,0.14)",
              fontFamily: fonts.ui,
              fontSize: 20,
              fontWeight: 560,
              color: colors.ink,
              opacity: interpolate(frame, [1120, 1150], [0, 1], {
                extrapolateLeft: "clamp",
                extrapolateRight: "clamp",
              }),
            }}
          >
            3 private claim links generated
          </div>
        </>
      )}
      <AbsoluteFill style={{ pointerEvents: "none" }} />
    </ScreenFrame>
  );
};
