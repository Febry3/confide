# Confide demo video — production notes

## Wave 1 — full build

- Built the Remotion project in `video/` from the skill scaffold; 9 scenes, 10,500 frames at 60 fps, 175 seconds (2:55).
- Captured the live product UI from `http://localhost:3200` at 1920×1080 (2× device scale for crisp zooms): landing, login, employer audit (errors + resolved + FX), locked batch detail, Privacy Explorer (redacted + revealed), Payroll OS pages.
- Ran two real Testnet claims with a Playwright CDP virtual WebAuthn authenticator (no Touch ID prompt needed) at the `localhost:3200` origin:
  - `batch-20261220-0237cd5d`, invoice `INV-DEMO-EUR-001` → Passkey wallet `CDCO7CIJKCJOZMSX6GJBMRC4QURQP36ZZLE5WQJU3LWANXHNQIDNQ4FD`; payout tx `660d6d4b…3c2449`; sent 0.1 USDC → `GCOM32HM…NP6GIJ` tx `fd53927c…3144d` (recipient funded + USDC trustline via Friendbot/Horizon).
  - Second, clean capture for `INV-DEMO-GBP-002`: Passkey wallet `CADGBDG5LVY6P4NYECFTWGQXBGISXNMYWKY26SL234GDNPIF5BB2RWVG`; payout tx `01310694…6269da`; `/wallet` reconnect showed 0.6397438 USDC; sent 0.1 USDC → `GCOM32HM…NP6GIJ` tx `8784efdb…05a53`; balance after 0.5397438 USDC.
- Wallet captured in the same origin/profile as the claim so `LocalStorageAdapter` could reconnect the existing Passkey Smart Wallet.
- Synthesized voiceover per scene (`video/public/vo/scene-01..09.wav`) using macOS `say -v Samantha`, with Scene 1 at rate 205 and Scene 8 at rate 195 so each line fits its scene. Added a new Scene 7 VO for `/wallet`.
- Soundtrack: Mixkit “Focus on Yourself” by Eugenio Mininni (114.1 BPM, 285.9 s, Mixkit Stock Music Free License), trimmed by playback window to 175 s. Beat grid written to `video/beats.json` with `--fps 60`; reliability `check` (soft-attack electronic track, backbeat confidence 0.34). Because narration sets the pace, `BEAT_SYNCED = false` and scene ends are hand-timed with `atSeconds()`.
- Synth SFX generated via the skill script + Remotion CC0 interface sounds; cues sit on clicks and state transitions. Mix: music 0.4 with fade-in/fade-out and gentle privacy/proof dips; VO at 1.0.
- Kept Saans as the real app typeface by loading `public/fonts/saans-variable.woff2` with FontFace + delayRender.

## Checks

- TypeScript: `npm run typecheck` passes in `video/`.
- Stills: inspected key frames across all scenes at click, transition, callout and state-change moments; fixed overlapping Wallet callout tags after the first pass.
- Timing dump: 10,500 frames / 175.00 s / 9 scenes.
- Render: see final render log summary in `docs/video/notes.md` / chat.

## Open items

- Synthetic VO is a stand-in; a recorded human voiceover would lift the finish.
- Proof inspector crop in Scene 6 is from the first live claim (wallet/CDCO… and 0.5352 USDC in the inspector) while surrounding shots use the second clean claim (0.6397438 USDC / CADGB…). Values are tiny in the frame but could be recaptured from a third claim for a perfect match.
- Optional 4K (`--scale=2`) and real motion blur (`tools/mb/`) not run.
- No commits made (working tree contains unrelated user changes).

## Wave 2 — framed screen-recording matte

- Owner reference: dark outer background with rounded app window inset, leaving visible space on all four outer sides.
- Added `ScreenFrame` in `src/components/Kit.tsx`: 1920×1080 scene content rendered into a 1600×900 rounded (24px) window at `(160, 90)`, scale `0.8333`, on a `#171717` charcoal matte with soft shadow and hairline border.
- Wrapped scenes 1–8 (Hook landing/ledger, Entry, Intake, Treasury, Privacy, Claim, Wallet, Ops) in `ScreenFrame`; Hook dark mock feed stays dark inside the same window. CTA remains a full-frame white end card.
- Verification: `npm run typecheck` passes; framed stills sampled across all scenes, cursor targets and text remain inside the rounded window.
- Re-rendered full master to `video/out/confide-demo.mp4`.

## Wave 3 — live screen recording re-capture

- Owner asked for a fresh live screen recording instead of animated screenshots. Replaced every product screen with live Playwright recordings (cursor + click ripple injected as DOM overlay) inside the same `ScreenFrame` matte.
- Captured:
  - landing page live smooth scroll (`public/recordings/landing.mp4`)
  - landing → Sign In → login → Demo Maker → Executive Dashboard → Payroll Run (`entry.mp4`)
  - employer intake + live AI audit + duplicate/KYC resolve + Approve + Fetch FX + existing locked batch detail (`intake.mp4`, `treasury-fx.mp4`, `batch-detail.mp4`)
  - Privacy Explorer Reveal → Redact (`privacy.mp4`)
  - live claim on `INV-DEMO-MXN-003` using the CDP virtual authenticator (`claim.mp4`); payout succeeded live: 1.0005655 USDC to Passkey wallet `CCE4B67AWR66JU5AWBSBDPRPCQUF4CT2VHTXSEAG2NW6LVZIORV6HM4O`
  - `/wallet` new 3-step flow (`wallet.mp4`): fresh Passkey wallet `CCN325MMJRVUG5QKE2ZVA6PHTMA7VI7ZH7TTVKESNQZIQ363Y3RVHTLM` funded 1.0005655 USDC from the Testnet deployer via SAC transfer tx `95af0cb7…6c1b8`; sent 0.1 USDC to `GCOM32HM…NP6GIJ`; confirmed; balance 0.9005655 USDC
  - Payroll OS pages (`ops-*.mp4`)
- Re-timed scenes to the live recordings: `entry` 14 s, `intake` 29 s, `wallet` 15 s; total remains 2:55 (175 s). `timing.ts`, `Master` cue table, and all scene callout timings were updated.
- Wallet scene needed 15 s: 14 s flow trimmed from raw 26.9 s continuous recording with speed ramps (1.25× connect/fill, 4× send wait, 1.25× confirmation) and a small end freeze; callout timings mapped to edited timeline.
- Removed unused `public/captures/` screenshots (~30 MB) after switching to recordings; old screenshot scene code replaced with `Recording` (`@remotion/media` Video) components.
- Verification: `npm run typecheck` passes; rendered live stills across every scene and checked callout/cue alignment; final master rendered and remuxed with bt709 tags/faststart and −1.5 dB audio trim.
- Rework during capture: live AI audit latency varies (6–13 s); latest recording happened to complete in ~6 s. `/wallet` UI had changed to a 3-step wizard with new test ids; recording script updated accordingly. Old-batch claim attempt failed payout generation (different verifier state), so claim used the last valid MXN claim; wallet scene used a separately funded fresh wallet.
