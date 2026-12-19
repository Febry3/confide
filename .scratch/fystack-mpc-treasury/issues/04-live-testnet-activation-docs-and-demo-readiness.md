# 04: Live Testnet Activation Guide, Architecture Docs & Dual-Track Demo Readiness

**What to build:** Complete dual-track hackathon readiness for both *Build your Bridge* (4/4 ecosystem bonus tools) and *Stellar Payments with Fystack & Gaian* (Fystack MPC Treasury custody on Stellar Testnet). Update the landing page, root README, example configuration template, and architecture diagram to present the clean end-to-end separation of concerns (**Fystack Corporate MPC Treasury -> Reflector Oracle FX -> Trustless Work Per-Batch Escrow -> ZK Payroll Verifier Contract -> Passkey Smart Wallet + OpenZeppelin Relayer**), provide step-by-step free Stellar Testnet credential setup instructions for every integrated service, add an optional live Fystack Sandbox smoke-test script for verifying real Testnet MPC wallet creation and balance queries when credentials are configured, and verify the entire repository passes all checks cleanly.

**Blocked by:** `03: Idempotent Fystack MPC Batch Funding & Approval Lifecycle in Escrow Lock`

**Status:** ready-for-agent

**Labels:** enhancement, ready-for-agent

**Definition of done:** a fix record exists at
`.scratch/fystack-mpc-treasury/fixes/04-live-testnet-activation-docs-and-demo-readiness.md` using the project template,
covering the problem, fix, evidence, verification command, and residual risks.

## Acceptance Criteria

- [ ] The landing page and root README clearly explain how **Fystack MPC Treasury**, **Reflector Oracle**, **Trustless Work Escrow**, **ZK on Soroban**, **Passkey Smart Wallets**, and **OpenZeppelin Relayer** work together without overlapping responsibilities, positioning the project for both hackathon tracks.
- [ ] The root README includes a concise, accurate **Free Stellar Testnet Activation Guide** covering Fystack Sandbox credentials, Trustless Work Devnet API key setup, OpenZeppelin Relayer Channels Testnet key generation and Passkey Kit wallet WASM hash configuration, Reflector Pulse Testnet RPC, and Friendbot/Circle Testnet faucets.
- [ ] The 2-minute judges demo walkthrough in the root README incorporates the Fystack MPC Treasury solvency check and lump-sum batch funding step alongside AI audit, Reflector FX, Trustless Work escrow, Passkey onboarding, and client-side Groth16 ZK claim.
- [ ] An optional live Fystack Sandbox smoke-test script is provided (guarded strictly to Sandbox / Stellar Testnet and failing clearly when sandbox credentials are absent) so operators can record live Testnet MPC treasury evidence without affecting offline CI.
- [ ] All verification suites pass cleanly after all changes: workspace TypeScript typecheck (`tsc --noEmit`), production web build (`next build`), ZK Compliance SDK tests, Soroban contract tests (`cargo test`), and the full Playwright API + browser E2E suite.
