# 01: CSV Payroll Intake, AI Auditor & Deterministic Anomaly Review

**What to build:** Stand up the runnable Web Application and Employer Dashboard for the first complete payroll intake workflow. A Finance Manager can upload a multi-currency payroll CSV—including a bundled sample Q4 payroll dataset covering 3 contractors in CLP, TRY, and IDR with 1 intentional duplicate/missing-KYC anomaly—and have the read-only AI Auditor extract structured payout records backed by a Deterministic Post-Processing Validator. The Finance Manager can inspect severity-tagged anomalies (`warning` vs. `error`), resolve flagged rows inline or in one click, and advance a clean batch toward approval while unresolved blocking errors keep approval disabled.

**Blocked by:** None (can start immediately)

**Status:** ready-for-agent

**Labels:** enhancement, ready-for-agent

**Definition of done:** a fix record exists at
`.scratch/compliant-confidential-payroll/fixes/01-csv-payroll-intake-ai-audit.md` using the project template,
covering the problem, fix, evidence, verification command, and residual risks.

## Decision-Rich Schema

Sourced from the initial product specification (`AuditedPayoutItem`):

```ts
interface AuditedPayoutItem {
  id: string;
  recipientLabel: string;
  localCurrency: string;
  localAmount: number;
  kycVerified: boolean;
  milestone: string;
  dueDate?: string;
  anomalies: Array<{
    severity: "warning" | "error";
    code: "DUPLICATE_INVOICE" | "MATH_MISMATCH" | "MISSING_KYC" | "CAP_EXCEEDED";
    message: string;
  }>;
}
```

## Acceptance Criteria

- [ ] The Web Application starts locally cleanly and exposes the Employer Dashboard and AI Auditor HTTP endpoint.
- [ ] Uploading a multi-currency payroll CSV (including the sample Q4 CSV with CLP, TRY, and IDR rows and an intentional anomaly) returns validated `AuditedPayoutItem` records extracted via structured output (`generateObject` with Zod schema) behind a swappable LLM adapter.
- [ ] The Deterministic Post-Processing Validator independently checks totals/math (`MATH_MISMATCH`), duplicate invoice IDs (`DUPLICATE_INVOICE`), missing KYC/tax status (`MISSING_KYC`), and configurable policy thresholds (`CAP_EXCEEDED`) in TypeScript after LLM extraction—never trusting model output blindly.
- [ ] The AI Auditor strictly never holds private keys, constructs signed XDR transactions, or invokes blockchain signing.
- [ ] The Employer Dashboard displays every extracted row, highlights `warning` and `error` anomalies with clear messages, allows inline or one-click resolution (such as removing a duplicate or marking verified KYC), and blocks batch approval whenever any active row has an unresolved `error` anomaly (including `MISSING_KYC`).
- [ ] Verified through the Application Workflow Seam (HTTP API + browser flow with a stubbed LLM adapter) proving extraction, deterministic anomaly detection, error gating, and one-click resolution.
