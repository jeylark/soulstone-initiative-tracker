# Challenge Domain

Follow the [challenge ownership guidance](../../../docs/architecture.md#challenge-flow) and the [Data and State Management Lessons](../../../docs/implementation-lessons.md#data-and-state-management-lessons).

- Keep the complete validation issue set authoritative for workflow blocking. Derive field and summary views from it rather than filtering the source issues.
- Reconcile validation IDs retained by transient panels against current data, deduplicate overlapping issues by entity, and clear stale feedback when an entity is corrected.
- Keep challenge behavior pure and domain-owned; route composition, URL state, and workflow navigation belong in `src/routes/`.
