# Fix Record Template

Copy this template to `.scratch/<feature-slug>/fixes/<NN>-<slug>.md` when completing a ticket. A ticket is not done without a completed fix record.

```markdown
# Fix Record <NN>: <Ticket Title>

- **Ticket:** `.scratch/<feature-slug>/issues/<NN>-<slug>.md`
- **Completed:** YYYY-MM-DD

## Problem
Concise description of the user-facing gap or defect this ticket addressed.

## Fix
Summary of the behavioral change delivered across layers (avoid brittle line-by-line recaps).

## Evidence
Observed test results, contract/circuit outputs, or Stellar Testnet transaction/explorer links proving the acceptance criteria pass.

## Verification Command
```bash
<exact command(s) run to verify the change>
```

## Residual Risks
Known limitations, follow-up dependencies, or edge cases deferred to later tickets (or "None").
```
