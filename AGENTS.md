# Repository Agent Instructions

This repository (`stellar-hack`) is the main repository for **Compliant Confidential B2B Payroll & Vendor Escrow** on Stellar Testnet.

- Product brief: `PROJECT.md`
- Active specification: `.scratch/compliant-confidential-payroll/spec.md` (mirrored at `SPEC.md`)
- E2E test suite: `e2e/` (Playwright HTTP `APIRequestContext` for backend endpoints + Playwright browser journeys for frontend flows)

## Agent skills

Before running planning, specification, ticketing, triage, or implementation skills (`/to-spec`, `/to-tickets`, `/triage`, etc.), read the repository configuration under `docs/agents/`:

- **Issue tracker:** `docs/agents/issue-tracker.md` (local markdown tracker under `.scratch/`)
- **Triage labels:** `docs/agents/triage-labels.md` (standard canonical state & category roles)
- **Domain documentation:** `docs/agents/domain.md` (glossary at `docs/GLOSSARY.md`, ADRs under `docs/adr/`)
- **Fix record template:** `docs/agents/fix-record-template.md` (required for every completed ticket under `.scratch/<feature-slug>/fixes/`)

## Git Commit Hygiene

- **Commit periodically at verified milestones:** Make small, atomic commits after completing each ticket, vertical slice, or green verification checkpoint—do not accumulate multiple unrelated changes into a single commit.
- **Verify before committing:** Ensure typechecking (`tsc --noEmit`), linting, and relevant tests pass before creating a commit.
- **Use clear Conventional Commits:** Format commit subjects as `<type>(<scope>): <concise summary>` (e.g., `feat(audit): ...`, `feat(zk): ...`, `test(e2e): ...`, `docs: ...`).
- **Protect secrets & artifacts:** Never commit `env.ini`, `.env` secrets, private keys, claim secrets, or temporary run artifacts.

## Environment Configuration (`.ini` Format)

- **Sectioned `.ini` storage:** Store local configuration in `env.ini` (gitignored) grouped into logical sections (`[app]`, `[ai]`, `[stellar]`, `[reflector]`, `[trustless_work]`, `[passkey]`, `[zk]`), and keep `env.example.ini` committed and up to date with every required key and placeholder.
- **Auto-generate local secrets per ticket:** Whenever a ticket requires locally generatable secrets (e.g., symmetric app/claim signing keys, local salts, ZK trusted-setup entropy, or Stellar Testnet deployer/employer keypairs via `stellar keys generate`), generate them automatically into the gitignored `env.ini` (never hardcode or commit them). Only ask the user for third-party API keys that require external accounts (such as `openai_api_key`, `trustless_work.api_key`, or `launchtube_jwt`).
- **Typed single loader:** Parse `env.ini` through a single Zod-validated configuration module (allowing `process.env` overrides for CI/hosting environments) instead of reading raw `process.env` throughout feature code.
- **No leaked secrets:** Never commit `env.ini`, `*.local.ini`, API keys, Stellar secret keys, or contractor claim secrets.
- **Strict Stellar Testnet-only guard:** All CLI commands, contract deployments, Reflector Oracle queries, Trustless Work escrows, Passkey smart wallets, and automated tests MUST run exclusively on **Stellar Testnet** (`network = testnet`, passphrase `Test SDF Network ; September 2015`, Testnet RPC/Horizon/Explorer URLs). The typed config loader must reject `mainnet` / `pubnet` network values at runtime so no transaction can ever target Mainnet.

## TypeScript Best Practices

- **Strict compiler settings:** Enable `strict: true`, `noUncheckedIndexedAccess: true`, and `noImplicitOverride: true` across all TypeScript packages (`apps/web`, `packages/zk-compliance`, `e2e`).
- **No `any` or unsafe assertions:** Never use `any`; prefer `unknown` narrowed via Zod schemas or explicit type guards, and avoid unsafe `as` casts and non-null assertions (`!`).
- **Schema-first boundary validation:** Validate all external inputs and outputs (HTTP requests/responses, LLM `generateObject` output, CSV/PDF parses, Reflector Oracle quotes, claim tokens) with Zod and derive types via `z.infer<typeof ...>`.
- **Exhaustive domain modeling:** Use discriminated unions with exhaustive `never` checks for anomaly codes, batch/claim states, and API error/result types.
- **Exact financial arithmetic:** Represent on-chain USDC amounts (`Stroops`, 7 decimals) using integer `bigint` (or validated integer strings at JSON boundaries)—never rely on unguarded floating-point math for solvency or payout calculations.
- **Port-based external adapters:** Keep external dependencies (LLM provider, Reflector Oracle, Trustless Work, Passkey Kit, Soroban RPC) behind narrow, explicit TypeScript interfaces so tests can swap boundaries deterministically.
- **Clean module hygiene:** Use `import type` for type-only imports, prefer `readonly` data structures for domain records, and keep `tsc --noEmit` passing with zero errors.
