# Issue Tracker Configuration

- **Backend:** Local markdown files (`.scratch/`)
- **Primary Repository:** `stellar-hack` (Compliant Confidential B2B Payroll & Vendor Escrow)

## Directory Layout

All planning artifacts for a feature live under `.scratch/<feature-slug>/`:

```text
.scratch/
└── <feature-slug>/
    ├── spec.md                         # Published specification (from /to-spec)
    ├── issues/
    │   ├── 01-<ticket-slug>.md         # Tracer-bullet tickets (from /to-tickets)
    │   └── 02-<ticket-slug>.md
    └── fixes/
        ├── 01-<ticket-slug>.md         # Fix records written on ticket completion
        └── 02-<ticket-slug>.md
```

## Operations

- **Publish a spec:** Write to `.scratch/<feature-slug>/spec.md` with metadata header `**Status:** ready-for-agent` and `**Labels:** enhancement, ready-for-agent`.
- **Publish tickets:** Write one file per ticket under `.scratch/<feature-slug>/issues/<NN>-<slug>.md`, numbered starting at `01` in dependency order (blockers first). Declare dependencies in `**Blocked by:**` using `<NN>: <Title>` (or `None (can start immediately)`).
- **Check the frontier:** Inspect `.scratch/<feature-slug>/issues/` and select tickets whose `**Status:**` is `ready-for-agent` and whose `**Blocked by:**` tickets all have a completed fix record in `.scratch/<feature-slug>/fixes/`.
- **Complete a ticket:**
  1. Write a fix record to `.scratch/<feature-slug>/fixes/<NN>-<slug>.md` using [fix-record-template.md](./fix-record-template.md).
  2. Update the ticket's acceptance checkboxes and set `**Status:** done`.
- **Parent spec policy:** Do not close or delete the parent `spec.md` when individual tickets complete.
