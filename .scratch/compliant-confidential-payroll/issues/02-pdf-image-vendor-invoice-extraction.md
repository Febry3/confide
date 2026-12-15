# 02: PDF & Image Vendor Invoice Extraction

**What to build:** Extend the Employer Dashboard and AI Auditor so a Finance Manager can upload unstructured vendor invoices (PDF or image files) in addition to CSV payroll sheets. The read-only AI Auditor extracts each vendor's identifier, KYC verification status, local currency, raw amount, line-item math, milestone description, and due date into the same `AuditedPayoutItem` contract, runs the Deterministic Post-Processing Validator to catch arithmetic discrepancies (`MATH_MISMATCH`), duplicates (`DUPLICATE_INVOICE`), missing KYC/tax metadata (`MISSING_KYC`), and policy threshold breaches (`CAP_EXCEEDED`), and lets the Finance Manager resolve flagged items before approving the batch.

**Blocked by:** `01: CSV Payroll Intake, AI Auditor & Deterministic Anomaly Review`

**Status:** ready-for-agent

**Labels:** enhancement, ready-for-agent

**Definition of done:** a fix record exists at
`.scratch/compliant-confidential-payroll/fixes/02-pdf-image-vendor-invoice-extraction.md` using the project template,
covering the problem, fix, evidence, verification command, and residual risks.

## Acceptance Criteria

- [ ] The Employer Dashboard accepts PDF and image vendor invoice uploads and submits them through the AI Auditor HTTP endpoint.
- [ ] Extracted vendor invoice records populate recipient identifier, local currency, local amount, KYC status, milestone description, and due date using strict Zod-validated structured output behind the swappable LLM adapter.
- [ ] Deterministic post-processing catches line-item vs. invoice total discrepancies (`MATH_MISMATCH`), duplicate invoice IDs across uploaded documents (`DUPLICATE_INVOICE`), missing tax/KYC metadata (`MISSING_KYC`), and payouts over policy caps (`CAP_EXCEEDED`).
- [ ] Unsupported file types or malformed uploads return clear, actionable validation errors without crashing the audit flow.
- [ ] The AI Auditor remains strictly non-custodial (no keys, no transaction signing) across all document upload paths.
- [ ] Verified through the Application Workflow Seam (HTTP API + browser tests with stubbed LLM responses for PDF/image inputs, including line-item math mismatch and resolution).
