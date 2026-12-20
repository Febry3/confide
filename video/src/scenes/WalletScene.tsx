import React from "react";
import { interpolate, useCurrentFrame } from "remotion";
import { Callout, Recording, ScreenFrame, Tag } from "../components/Kit";
import { colors } from "../theme";

export const WALLET = {
  connectClick: 49,
  step2: 207,
  filled: 345,
  review: 385,
  sendClick: 490,
  sent: 675,
  backToWallet: 811,
};

export const SCENE_CUES = {
  connectClick: WALLET.connectClick,
  reviewClick: WALLET.review,
  sendClick: WALLET.sendClick,
  sent: WALLET.sent,
};

export const WalletScene: React.FC = () => {
  const frame = useCurrentFrame();
  const confirmed = frame >= WALLET.sent;

  return (
    <ScreenFrame>
      <Recording src="recordings/wallet.mp4" />

      <Callout
        startFrame={12}
        endFrame={196}
        eyebrow="Reconnect wallet"
        title="Same passkey. Same origin."
        body="No new passkey is created. The existing smart wallet reconnects from this browser's stored passkey."
        x={96}
        y={800}
        width={690}
        accent={colors.accent}
      />

      <Callout
        startFrame={220}
        endFrame={360}
        eyebrow="Send USDC to Freighter"
        title="Enter recipient + amount"
        body="Testnet G… address · USDC trustline verified · available 1.0005655 USDC"
        x={96}
        y={800}
        width={720}
        accent={colors.accent}
      />

      <Callout
        startFrame={WALLET.sent + 12}
        endFrame={900}
        eyebrow="Transfer confirmed"
        title="USDC straight to their wallet"
        body="Passkey-signed · gasless via OpenZeppelin Relayer · balance updates to 0.9005655 USDC"
        x={96}
        y={790}
        width={720}
        accent={colors.green}
      />

      <div
        style={{
          position: "absolute",
          right: 96,
          top: 112,
          display: "flex",
          gap: 10,
          opacity: interpolate(frame, [WALLET.sent + 14, WALLET.sent + 42], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      >
        <Tag tone="green">✓ Transfer confirmed</Tag>
        <Tag tone="ink">0.1 USDC sent</Tag>
      </div>

      <div
        style={{
          position: "absolute",
          right: 96,
          bottom: 64,
          display: "flex",
          gap: 12,
          alignItems: "center",
          opacity: interpolate(frame, [WALLET.backToWallet + 8, WALLET.backToWallet + 34], [0, 1], {
            extrapolateLeft: "clamp",
            extrapolateRight: "clamp",
          }),
        }}
      >
        <Tag tone="blue">Recipient: GCOM32HM…NP6GIJ</Tag>
        <Tag tone="green">New balance: 0.9005655 USDC</Tag>
      </div>

      {confirmed ? null : (
        <div
          style={{
            position: "absolute",
            right: 96,
            bottom: 64,
            fontFamily: "Saans, system-ui, sans-serif",
            fontSize: 19,
            fontWeight: 560,
            color: colors.inkMuted,
            opacity: interpolate(frame, [WALLET.sendClick, WALLET.sendClick + 18], [0, 0.9], {
              extrapolateLeft: "clamp",
              extrapolateRight: "clamp",
            }),
          }}
        >
          Submitting through OpenZeppelin Relayer…
        </div>
      )}
    </ScreenFrame>
  );
};
