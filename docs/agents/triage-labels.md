# Triage Labels & Roles

This repository uses the standard Matt Pocock skills triage vocabulary. In local markdown issue files (`.scratch/`), represent these using `**Status:** <state-role>` and `**Labels:** <category-role>, <state-role>`.

## State Roles

| Canonical Role | Label String | Meaning |
| --- | --- | --- |
| Needs triage | `needs-triage` | Newly created item that has not yet been reviewed or scoped. |
| Needs info | `needs-info` | Blocked waiting on clarification, missing requirements, or external input. |
| Ready for agent | `ready-for-agent` | Clearly specified and ready for an autonomous coding agent to pick up. |
| Ready for human | `ready-for-human` | Requires human judgment, manual intervention, or review before proceeding. |
| Won't fix | `wontfix` | Declined, out of scope, or superseded. |

*(Completed local tickets use `done` once their fix record exists under `.scratch/<feature-slug>/fixes/`.)*

## Category Roles

| Canonical Role | Label String | Meaning |
| --- | --- | --- |
| Bug | `bug` | Defect, broken invariant, or regression in existing behavior. |
| Enhancement | `enhancement` | New feature, workflow capability, or architectural improvement. |
