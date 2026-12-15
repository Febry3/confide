# 08: Stellar Testnet Deployment, Live Demo Verification & Builder SDK Docs

**What to build:** Deploy the `ZK Payroll Verifier Contract` to Stellar Testnet, verify the complete 2-minute Judges Walkthrough live on Stellar Testnet across all 4 official bonus tools (ZK on Soroban, Trustless Work, Passkey Smart Wallets, Reflector Oracle), and publish builder-ready documentation so other Stellar developers and hackathon judges can reproduce the setup, inspect Testnet contracts, and integrate the reusable `ZK Compliance SDK`.

**Blocked by:** `02: PDF & Image Vendor Invoice Extraction`, `07: Contractor Passkey Smart Wallet Onboarding & Client-Side ZK Private Claim`

**Status:** ready-for-agent

**Labels:** enhancement, ready-for-agent

**Definition of done:** a fix record exists at
`.scratch/compliant-confidential-payroll/fixes/08-testnet-deployment-live-demo-and-sdk-docs.md` using the project template,
covering the problem, fix, evidence, verification command, and residual risks.

## Acceptance Criteria

- [ ] The `ZK Payroll Verifier Contract` is deployed on Stellar Testnet and its live Contract ID is recorded in project documentation and environment configuration.
- [ ] End-to-end live verification passes on Stellar Testnet executing the full 2-minute Judges Walkthrough:
  1. Upload sample Q4 payroll CSV (3 contractors in CLP, TRY, IDR with 1 intentional duplicate/missing-KYC anomaly).
  2. Observe AI + deterministic audit flagging the anomaly, resolve it in one click, and view live Reflector Oracle FX conversion to total USDC.
  3. Lock batch escrow via Trustless Work on Stellar Testnet and publish the `Merkle Root`; capture Stellar Explorer proof that individual salaries are hidden.
  4. Open a contractor `Private Claim Link` in an incognito browser and onboard with `Passkey Smart Wallet` to create a fresh `C...` smart account.
  5. Click "Generate ZK Proof & Claim", verify Groth16 proof + `nullifierHash` in the ZK Proof Inspector, submit to Soroban Testnet, and capture the Stellar Explorer payout transaction showing USDC arrival with zero on-chain link to the employer roster.
- [ ] Root repository documentation includes complete local setup instructions, an architecture diagram, deployed Stellar Testnet Contract IDs, and demo walkthrough steps.
- [ ] The reusable `ZK Compliance SDK` package is documented with clear API reference and copy-pasteable usage examples for other Stellar builders.
- [ ] All Stellar Testnet transaction hashes, Contract IDs, and live verification evidence are captured in the ticket fix record ready for the December 20, 2026 hackathon submission checklist.
