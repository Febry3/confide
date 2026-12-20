import React from "react";
import { Callout, Recording, ScreenFrame } from "../components/Kit";
import { colors } from "../theme";

export const CLAIM = {
  passkeyClick: 356,
  walletReady: 1400,
  generateClick: 1478,
  payout: 1797,
  payoutConfirmed: 1899,
  inspector: 2010,
};

export const SCENE_CUES = {
  passkeyClick: CLAIM.passkeyClick,
  walletConnected: CLAIM.walletReady,
  generateClick: CLAIM.generateClick,
  payout: CLAIM.payout,
  inspector: CLAIM.inspector,
};

export const ClaimScene: React.FC = () => (
  <ScreenFrame>
    <Recording src="recordings/claim.mp4" />

    <Callout
      startFrame={20}
      endFrame={300}
      eyebrow="Contractor view · fresh incognito window"
      title="No extensions. No seed phrases."
      body="Private link opens in an isolated session, unlinked from the employer."
      x={96}
      y={800}
      width={720}
      accent={colors.accent}
    />

    <Callout
      startFrame={380}
      endFrame={1320}
      eyebrow="Passkey Smart Wallet"
      title="Tap Face ID / Touch ID"
      body="Fresh gasless smart wallet — no extension, no seed phrase, created for this claim."
      x={96}
      y={800}
      width={700}
      accent={colors.accent}
    />

    <Callout
      startFrame={1500}
      endFrame={1758}
      eyebrow="Client-side Groth16 proof"
      title="Generating 256-byte proof locally"
      body="Merkle membership · KYC flag = 1 · unique nullifier · no identity revealed"
      x={96}
      y={800}
      width={700}
      accent={colors.violet}
    />

    <Callout
      startFrame={1810}
      endFrame={2040}
      eyebrow="Verified on-chain"
      title="1.0005655 USDC released"
      body="Straight to the fresh Passkey Smart Wallet · nullifier blocks replay"
      x={96}
      y={790}
      width={700}
      accent={colors.green}
    />
  </ScreenFrame>
);
