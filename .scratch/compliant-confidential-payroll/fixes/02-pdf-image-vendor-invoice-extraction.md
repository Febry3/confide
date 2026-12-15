# Fix Record 02: PDF & Image Vendor Invoice Extraction

- **Ticket:** `.scratch/compliant-confidential-payroll/issues/02-pdf-image-vendor-invoice-extraction.md`
- **Completed:** 2026-12-15

## Problem
The Employer Dashboard only accepted payroll CSV uploads. Vendor invoices as PDF or image files could not be extracted into the shared `AuditedPayoutItem` contract, multi-document duplicate checks were unavailable, and line-item math discrepancies could not be surfaced or resolved inline.

## Fix
- Extended `/api/audit` to accept one or multiple PDF/image/CSV uploads, validate magic bytes/headers and file size, extract each through the swappable strict-Zod adapter, then deterministically validate the combined batch so duplicate invoice IDs are caught across uploaded documents.
- Extended the extracted item contract with optional `lineItems` and `taxId`; the deterministic validator checks line-item totals against `localAmount` (`MATH_MISMATCH`) and missing tax/KYC metadata (`MISSING_KYC`) while keeping the read-only non-custodial AI boundary.
- Updated the Dashboard file input for multiple PDF/PNG/JPEG/CSV uploads and inline amount/tax/KYC/remove resolution; added embedded-text PDF and PNG fixture support for deterministic E2E runs.

## Evidence
- API tests pass for PDF extraction with line items, `MATH_MISMATCH`, missing tax/KYC plus `CAP_EXCEEDED`, cross-document `DUPLICATE_INVOICE` across PDF+CSV, PNG extraction, and malformed PDF/image rejection.
- Browser tests pass for PDF upload and inline amount correction clearing `MATH_MISMATCH`, and PNG/PDF upload with one-click `MISSING_KYC` resolution.
- Full suite: `15 passed`.

## Verification Command
```bash
pnpm --filter @payroll/web typecheck
pnpm --filter @payroll/e2e exec playwright test
```

## Residual Risks
- The deterministic stub PDF extractor reads text operators from uncompressed PDF content streams; the live OpenAI adapter handles arbitrary documents when an API key is configured.
