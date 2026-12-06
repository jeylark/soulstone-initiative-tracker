---
name: validation-badge-state
description: 'Maintain complete validation issue sets and derived workflow badges or summaries. Use for Setup Roll Run errors, stale panels, tab counts, and inline feedback.'
---

# Validation Badge State

## Procedure

1. Locate the complete issue set that owns workflow blocking.
2. Derive badges and inline lists as presentation subsets only.
3. Deduplicate overlapping issue IDs by entity.
4. Keep transient panel issues in their persistent parent state.
5. Reconcile reported IDs with current entities before rendering feedback.
6. Count each affected turn or tie group according to the documented workflow rules.
7. Exclude save failures and status messages from validation counts.

## Validation

- `npx vitest run <colocated-spec>`
- Verify accessible badge meaning separately from visible number.
- `npm run lint:changed -- <changed-path>`

Never derive workflow availability from a filtered presentation list.
