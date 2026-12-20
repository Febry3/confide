# Confide — Product Demo Film Brief

## Inputs

- **Aspect ratio:** 16:9, 1920×1080 (master), 60 fps output timeline
- **Runtime:** 2:55 (175 s, 10,500 frames)
- **Product:** Confide — compliant confidential B2B payroll & vendor escrow on Stellar Testnet
- **Visual assets:** live Playwright screen recordings of the app at `http://localhost:3200` (recorded at 1920×1080, 25 fps, with an injected visible cursor and click ripples), embedded inside a dark screen-recording matte
  - `recordings/landing.mp4` — landing page, live scroll to the Ledger Scene
  - `recordings/entry.mp4` — landing → Sign In → login → Demo Maker → Executive Dashboard → Payroll Run (`/employer`)
  - `recordings/intake.mp4` — upload multi-currency CSV → live AI audit → duplicate + missing-KYC errors → one-click resolve → Approve batch → scroll to FX
  - `recordings/treasury-fx.mp4` — click Fetch Reflector FX quotes → live rates / 100% solvency → treasury detail
  - `recordings/batch-detail.mp4` — existing locked batch detail: Fystack EXECUTED, Trustless Work escrow, Merkle root, private claim links
  - `recordings/privacy.mp4` — `/dashboard/privacy`: Reveal → Redact toggle
  - `recordings/claim.mp4` — live contractor claim on `INV-DEMO-MXN-003` in a fresh profile with a virtual WebAuthn authenticator: Passkey Smart Wallet → Generate ZK Proof & Claim → Private Payout Confirmed → ZK Proof Inspector
  - `recordings/wallet.mp4` — `/wallet` reconnect + new 3-step send flow: reconnect Passkey wallet → live balance 1.0005655 USDC → recipient + 0.1 USDC → Review → Send → Transfer confirmed → back to wallet showing 0.9005655 USDC
  - `recordings/ops-*.mp4` — live Payee Directory, Maker/Checker Approvals, Recurring Schedules, Analytics pages
- **Voiceover:** synthesized locally with macOS `say` (Samantha), WAV per scene in `public/vo/`; Scene 1 at rate 205, Scene 8 at rate 195 so each line fits. Stand-in narration that can be re-recorded without changing the picture edit.
- **Soundtrack:** Mixkit track **“Focus on Yourself”** by Eugenio Mininni (track id 568), 285.9 s, measured **114.1 BPM**; source `https://assets.mixkit.co/music/568/568.mp3`; license: Mixkit Stock Music Free License (`https://mixkit.co/license/#musicFree`), from `https://mixkit.co/free-stock-music/electronica/`
  - Used from 0–175 s at 0.4 with fade-in/out and gentle dips under privacy and claim proof moments
  - `beats.json` generated with `detect-beats.py --fps 60`: 114.1 BPM, grid `check` (backbeat confidence 0.34)
- **Sound effects:** synthesized set from the skill’s `make-sfx.sh` (`tick`, `thump`, `ping`, `swell`) + Remotion library sounds (`mouseClick`, `whoosh`, `uiSwitch`, Creative Commons 0), placed on clicks and state changes. Works muted.
- **Logo / wordmark:** Confide dot mark re-drawn as inline SVG; real Saans variable font loaded from `public/fonts/saans-variable.woff2`

## Look

- **Visual argument:** confidential payroll replaces a leaking public ledger with a private Merkle root and a proof-bound, unlinkable claim — ending with USDC in the contractor’s own wallet and a live send to another Testnet wallet.
- **Visual world:** dark ledger hook → live product screens recorded inside a rounded 16:9 screen window (1600×900 at inset 160×90) on a `#171717` charcoal matte, with visible outer space on all sides → custom full-frame white closing end card. Brand palette from `apps/web/app/globals.css`: ink `#0f1c2e`, cobalt `#1d4ed8`, teal `#0e7490`, green `#047857`, violet `#5b46d9`, red `#c53030`, mist `#f3f6fa`.
- **Motion behavior:** real cursor movement, hover, clicks and ripples in the recordings; kinetic lower-third callouts; word-rise titles on the hook and CTA; no idle bobbing.
- **Signature moment:** the live contractor claim in a fresh browser context → Passkey wallet → 256-byte proof → payout, followed by `/wallet` reconnect and a real Testnet USDC transfer.

## Script & scene timings

Voiceover-paced (not beat-cut). Times are master starts at 60 fps.

| # | Time | Start frame | Scene | Visual | VO / on-screen message |
|---|---|---|---|---|---|
| 1 | 0:00–0:20 | 0 | Hook — public ledger nightmare | Dark mock block explorer; red `EXPOSED` badges snap onto Employee A $8,400, Vendor Rate $12,000, Treasury Wallet → Linked; slides to live landing page recording scrolling to Ledger Scene | “Paying a global team in USDC is instant—until you realize public blockchains expose every single salary, vendor rate, and employee wallet to your competitors. And privacy mixers? Compliance won't touch them. Meet Confide…” |
| 2 | 0:20–0:34 | 1200 | One-click entry | Live landing → Sign In → login role cards callout → Demo Maker → Executive Dashboard → Payroll Run (`/employer`) | “Confide is built for real finance teams, with maker-checker controls right out of the box. Let's sign in as a Finance Admin and run a global payroll across Europe, the UK, and Mexico—in under two minutes.” |
| 3 | 0:34–1:03 | 2040 | Act 1 — AI intake catches mistakes | Live CSV upload → AI audit loads 4 rows (DUPLICATE_INVOICE ×2 + MISSING_KYC) → Remove duplicate + Verify KYC → Approve batch → scroll to FX | “Drop in a messy multi-currency spreadsheet—or a vendor invoice PDF. Confide's read-only AI auditor extracts every line item and backs it with strict deterministic checks…” |
| 4 | 1:03–1:30 | 3780 | Act 2 — Live FX, MPC treasury & escrow | Click Fetch Reflector FX quotes → 100% solvency → FX detail → cut to live locked batch detail: Fystack EXECUTED, Trustless Work escrow, Merkle root, 3 private claim links | “Next, live Reflector Oracle feeds price every local currency into exact USDC—verifying 100% solvency before a single cent moves…” |
| 5 | 1:30–1:46 | 5400 | The “Aha!” — Privacy Explorer split | Live Privacy & ZK Explorer; cursor clicks Reveal → private vault reveals; later clicks Redact back | “Here's the difference. On the left is everything visible on Stellar's public ledger: one Merkle root and one total. Zero names. Zero salaries…” |
| 6 | 1:46–2:20 | 6360 | Act 3 — Contractor claim (live ZK) | Fresh incognito context opens `/claim/[token]` for `INV-DEMO-MXN-003`; scrolls to Choose Claim Destination; clicks Sign in with Passkey; live Passkey Smart Wallet created; clicks Generate ZK Proof & Claim; live payout; scrolls to Private Payout Confirmed and ZK Proof Inspector | “Now switch to your contractor's view—in a brand-new incognito window. No browser extensions. No seed phrases…” |
| 7 | 2:20–2:35 | 8400 | Wallet reconnect & send to Freighter | Live `/wallet` 3-step flow: Sign in with Passkey → step 2 shows address + 1.0005655 USDC → types Testnet G recipient + 0.1 USDC → Review and Send → Send USDC → Transfer confirmed → Back to wallet shows 0.9005655 USDC | “And with their Passkey wallet, they can check their balance and send USDC straight to any Testnet wallet—like Freighter—in seconds.” |
| 8 | 2:35–2:47 | 9300 | Beyond one batch — Payroll OS | 4 live-page sliding shots: Payee Directory, Maker/Checker Approvals, Recurring Schedules, Analytics & Reports | “And because real finance teams run payroll every month, Confide includes a full operations suite: payee directories, maker-checker approvals, recurring schedules, and audit-ready analytics.” |
| 9 | 2:47–2:55 | 10020 | Closing punch & CTA | Full-frame white end card: “Payroll that stays private. Proof that doesn’t.” + Open demo workspace pill + testnet/USDC/non-custodial/Passkey tags | “Payroll that stays private. Proof that doesn't. Try the live Confide workspace on Stellar Testnet today.” |

## Assumptions & known limits

- Scene 2 names Europe / UK / Mexico instead of Chile / Turkey / Indonesia because the live Reflector Testnet feed supports EUR / GBP / MXN quotes.
- All recordings were made against the live local app at `http://localhost:3200` on Stellar Testnet; the lock step was already completed earlier and required Fystack Sandbox approval, so Scene 4 shows the live FX fetch followed by the real existing locked batch detail rather than a new lock click.
- Contractor claim in Scene 6 used the last unclaimed claim in `batch-20261220-0237cd5d` (`INV-DEMO-MXN-003`, 1.0005655 USDC) and succeeded live.
- Scene 7 used a fresh Passkey wallet created through the claim page and funded with 1.0005655 USDC from the Stellar Testnet deployer account (SAC transfer), then sent 0.1 USDC to `GCOM32HM…NP6GIJ` (funded Testnet account with USDC trustline); final balance 0.9005655 USDC. The wallet address in Scene 7 differs from the claim payout wallet in Scene 6.
- Screen recordings were captured at 25 fps in Playwright and slowed/edited in Scene 7 (waits compressed) to fit the 15 s scene. The final timeline renders at 60 fps.
- No git commits were made; the repository had unrelated uncommitted work.
- Delivered: 1920×1080, 60 fps H.264 MP4 with AAC audio, color-tagged, fast-start. No 4K or real motion-blur pass.
