# Domain Documentation Configuration

## Locations

- **Domain Glossary:** `docs/GLOSSARY.md`
- **Architecture Decision Records (ADRs):** `docs/adr/`
- **Product Overview:** `PROJECT.md`
- **Active Feature Specs:** `.scratch/<feature-slug>/spec.md` (and `SPEC.md` when promoted to root)

## Rules for Coding Agents

1. **Use Ubiquitous Language:** Always use the canonical terms defined in `docs/GLOSSARY.md` across specs, tickets, code identifiers, UI copy, and documentation. Do not invent synonyms for established domain concepts (e.g., use `nullifierHash`, `AuditedPayoutItem`, `stroops`, `Trustless Work escrow`, `Passkey Smart Wallet`).
2. **Respect Existing ADRs:** Before changing architecture, cryptography, contract interfaces, or third-party integrations, read all relevant ADRs under `docs/adr/`.
3. **Record New Decisions:** When making a significant architectural, cryptographic, or protocol decision (for example, changing a circuit hash primitive or escrow settlement pattern), add a numbered ADR at `docs/adr/NNNN-<slug>.md` following `docs/adr/README.md`.
