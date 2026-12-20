import { Audio } from "@remotion/media";
import { AbsoluteFill, Sequence, interpolate, staticFile, useCurrentFrame } from "remotion";
import { SOUNDS, Sfx } from "./components/Sfx";
import {
  EntryScene,
  SCENE_CUES as ENTRY_CUES,
} from "./scenes/EntryScene";
import { SCENE_CUES as HOOK_CUES, HookScene } from "./scenes/HookScene";
import { SCENE_CUES as INTAKE_CUES, IntakeScene } from "./scenes/IntakeScene";
import { SCENE_CUES as TREASURY_CUES, TreasuryScene } from "./scenes/TreasuryScene";
import { SCENE_CUES as PRIVACY_CUES, PrivacyScene } from "./scenes/PrivacyScene";
import { SCENE_CUES as CLAIM_CUES, ClaimScene } from "./scenes/ClaimScene";
import { SCENE_CUES as WALLET_CUES, WalletScene } from "./scenes/WalletScene";
import { SCENE_CUES as OPS_CUES, OpsScene } from "./scenes/OpsScene";
import { SCENE_CUES as CTA_CUES, CtaScene } from "./scenes/CtaScene";
import { colors } from "./theme";
import {
  AUDIO_TRIM,
  MUSIC_VOLUME,
  SCENES,
  SOUNDTRACK,
  TOTAL_FRAMES,
  VO_TRACKS,
} from "./timing";

type Cue = { at: number; volume?: number } & ({ sound: keyof typeof SOUNDS } | { src: string; lead: number });

const S = SCENES;

const CUES: Cue[] = [
  // Hook
  { at: S.hook.start + HOOK_CUES.exposed1, src: staticFile("sfx/tick.wav"), lead: 0.005, volume: 0.5 },
  { at: S.hook.start + HOOK_CUES.exposed2, src: staticFile("sfx/tick.wav"), lead: 0.005, volume: 0.5 },
  { at: S.hook.start + HOOK_CUES.exposed3, src: staticFile("sfx/tick.wav"), lead: 0.005, volume: 0.5 },
  { at: S.hook.start + HOOK_CUES.whiteCut, sound: "whoosh", volume: 0.8 },
  { at: S.hook.start + HOOK_CUES.ledgerCut, sound: "whoosh", volume: 0.45 },
  // Entry
  { at: S.entry.start + ENTRY_CUES.landingClick, sound: "mouseClick", volume: 0.95 },
  { at: S.entry.start + ENTRY_CUES.loginIn, sound: "whoosh", volume: 0.55 },
  { at: S.entry.start + ENTRY_CUES.demoMakerClick, sound: "mouseClick", volume: 1 },
  { at: S.entry.start + ENTRY_CUES.employerIn, sound: "whoosh", volume: 0.45 },
  // Intake
  { at: S.intake.start + INTAKE_CUES.resolvedIn, sound: "whoosh", volume: 0.5 },
  { at: S.intake.start + INTAKE_CUES.approveClick, sound: "mouseClick", volume: 1 },
  { at: S.intake.start + INTAKE_CUES.approveClick + 8, src: staticFile("sfx/ping.wav"), lead: 0.005, volume: 0.28 },
  // Treasury
  { at: S.treasury.start + TREASURY_CUES.fetchClick, sound: "mouseClick", volume: 0.95 },
  { at: S.treasury.start + TREASURY_CUES.batchIn, src: staticFile("sfx/thump.wav"), lead: 0.005, volume: 0.45 },
  // Privacy
  { at: S.privacy.start + PRIVACY_CUES.revealClick, sound: "uiSwitch", volume: 0.85 },
  { at: S.privacy.start + PRIVACY_CUES.redactClick, sound: "uiSwitch", volume: 0.6 },
  // Claim
  { at: S.claim.start + CLAIM_CUES.passkeyClick, sound: "mouseClick", volume: 0.9 },
  { at: S.claim.start + CLAIM_CUES.walletConnected, src: staticFile("sfx/ping.wav"), lead: 0.005, volume: 0.26 },
  { at: S.claim.start + CLAIM_CUES.generateClick, sound: "mouseClick", volume: 1 },
  { at: S.claim.start + CLAIM_CUES.payout, src: staticFile("sfx/ping.wav"), lead: 0.005, volume: 0.34 },
  { at: S.claim.start + CLAIM_CUES.inspector, sound: "uiSwitch", volume: 0.4 },
  // Wallet
  { at: S.wallet.start + WALLET_CUES.connectClick, sound: "mouseClick", volume: 0.9 },
  { at: S.wallet.start + WALLET_CUES.reviewClick, sound: "mouseClick", volume: 0.8 },
  { at: S.wallet.start + WALLET_CUES.sendClick, sound: "mouseClick", volume: 1 },
  { at: S.wallet.start + WALLET_CUES.sent, src: staticFile("sfx/ping.wav"), lead: 0.005, volume: 0.34 },
  // Ops slides
  ...OPS_CUES.transitions.map((at): Cue => ({ at: S.ops.start + at, sound: "whoosh", volume: 0.42 })),
  // CTA
  { at: S.cta.start + CTA_CUES.headline, src: staticFile("sfx/swell.wav"), lead: 0.795, volume: 0.3 },
  { at: S.cta.start + CTA_CUES.buttonPulse, sound: "uiSwitch", volume: 0.35 },
];

export const SoundLayer: React.FC<{ sfx?: boolean }> = ({ sfx = true }) =>
  !sfx ? null : (
    <>
      {CUES.map((c, i) =>
        "sound" in c ? (
          <Sfx key={i} at={c.at} sound={c.sound} volume={c.volume} />
        ) : (
          <Sfx key={i} at={c.at} src={c.src} lead={c.lead} volume={c.volume} />
        ),
      )}
    </>
  );

export const Master: React.FC<{ sfx?: boolean; music?: boolean }> = ({
  sfx = true,
  music = true,
}) => {
  const frame = useCurrentFrame();

  const fadeIn = interpolate(frame, [0, 45], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const fadeOut = interpolate(frame, [TOTAL_FRAMES - 32, TOTAL_FRAMES - 4], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const privacyEnd = S.privacy.start + S.privacy.duration;
  const privacyDip = interpolate(
    frame,
    [S.privacy.start + 30, S.privacy.start + 110, privacyEnd - 120, privacyEnd - 30],
    [1, 0.62, 0.62, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const proofDip = interpolate(
    frame,
    [S.claim.start + 560, S.claim.start + 650, S.claim.start + 880, S.claim.start + 980],
    [1, 0.74, 0.74, 1],
    { extrapolateLeft: "clamp", extrapolateRight: "clamp" },
  );
  const volume = MUSIC_VOLUME * fadeIn * fadeOut * privacyDip * proofDip;

  return (
    <AbsoluteFill style={{ background: colors.background }}>
      {SOUNDTRACK && music ? (
        <Audio src={staticFile(SOUNDTRACK)} trimBefore={AUDIO_TRIM} volume={volume} />
      ) : null}
      {music
        ? VO_TRACKS.map((track) => (
            <Sequence
              key={track.file}
              from={SCENES[track.scene].start + track.offsetFrames}
              layout="none"
            >
              <Audio src={staticFile(track.file)} volume={1} />
            </Sequence>
          ))
        : null}
      <SoundLayer sfx={sfx} />

      <Sequence from={S.hook.start} durationInFrames={S.hook.duration}>
        <HookScene />
      </Sequence>
      <Sequence from={S.entry.start} durationInFrames={S.entry.duration}>
        <EntryScene />
      </Sequence>
      <Sequence from={S.intake.start} durationInFrames={S.intake.duration}>
        <IntakeScene />
      </Sequence>
      <Sequence from={S.treasury.start} durationInFrames={S.treasury.duration}>
        <TreasuryScene />
      </Sequence>
      <Sequence from={S.privacy.start} durationInFrames={S.privacy.duration}>
        <PrivacyScene />
      </Sequence>
      <Sequence from={S.claim.start} durationInFrames={S.claim.duration}>
        <ClaimScene />
      </Sequence>
      <Sequence from={S.wallet.start} durationInFrames={S.wallet.duration}>
        <WalletScene />
      </Sequence>
      <Sequence from={S.ops.start} durationInFrames={S.ops.duration}>
        <OpsScene />
      </Sequence>
      <Sequence from={S.cta.start} durationInFrames={S.cta.duration}>
        <CtaScene />
      </Sequence>
    </AbsoluteFill>
  );
};
