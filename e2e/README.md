# E2E Verification Suite (`e2e/`)

Playwright end-to-end test suite for **Compliant Confidential B2B Payroll & Vendor Escrow** covering both:

- **Backend HTTP E2E:** Playwright `APIRequestContext` (`request`) tests exercising real Next.js API routes (AI Auditor intake, deterministic validation, Reflector FX pricing, solvency checks, escrow/commit endpoints).
- **Frontend Browser E2E:** Playwright browser journeys exercising the Employer Dashboard and Contractor Claim Portal via stable ARIA roles and labels.

## Structure (Populated starting in Ticket 01)

- `playwright.config.ts` — Playwright runner configuration (web server launch, base URL, HTTP & browser projects).
- `api/` — Backend HTTP E2E specs using Playwright `request`.
- `browser/` — Frontend browser E2E specs driving real user flows.
- `fixtures/` — Shared test data (including the sample Q4 multi-currency payroll CSV).
