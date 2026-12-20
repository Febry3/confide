# 07: Batch Expiry, Cancellation & Unclaimed-Escrow Refund

**What to build:** Let an employer set an expiry on a batch, cancel an expired batch with unclaimed leaves, and recover the unclaimed escrow balance. Enforce cancellation in the ZK Payroll Verifier Contract so claims against a cancelled batch are rejected while already-paid claims stay valid. This changes a deployed Testnet contract, so it needs an ADR, contract tests, a Testnet redeploy and adapter updates.

**Blocked by:** `05: Claim Reminders & Private "My Payouts" History`

**Status:** done

**Labels:** enhancement, ready-for-agent

**Definition of done:** a fix record exists at
`.scratch/payroll-operations/fixes/07-batch-cancellation-and-escrow-refund.md` using the project template,
covering the problem, fix, evidence, verification command, and residual risks.

## Acceptance Criteria

- [x] The ZK Payroll Verifier Contract gains an employer-authorized cancel operation; verification of a claim on a cancelled batch returns a distinct error; the circuit and verifying key are unchanged.
- [x] Contract tests against the real Groth16 harness cover: employer cancels successfully, a non-employer cancel is rejected, a claim after cancellation is rejected, and a claim made before cancellation remains valid and is not reversed.
- [x] An ADR in `docs/adr/` records the decision, the authorization model and the redeploy; the new Testnet contract ID is documented and configured, with the old ID noted.
- [x] Batches support an optional expiry; the batch list and detail show `expired` status when past expiry with unclaimed leaves.
- [x] A cancel action (maker/checker rules from ticket 02 apply: approver role required) calls the contract, then requests the escrow refund through the escrow adapter only after on-chain cancellation succeeds; failure at either step leaves a clear, retryable state.
- [x] The claim portal shows a clear message for cancelled batches; the replay and already-claimed behavior is unchanged.
- [x] Cancellation and refund, with transaction links, are recorded in the Compliance Audit Log and shown in the Privacy Explorer.
- [x] If the live Testnet redeploy cannot be completed, the stub adapters implement the same behavior, the ticket reports the redeploy as a residual risk, and its status is set to `ready-for-human` for that step only.
- [x] Playwright API and browser tests cover expiry display, cancel, refund state and claim rejection; the contract suite, typecheck and the existing suite stay green.
