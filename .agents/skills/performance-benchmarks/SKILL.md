---
name: performance-benchmarks
description: 'Measure project performance risks using evidence. Use for large turn lists, browser storage, layout measurement, and SSE fanout before optimization.'
---

# Performance Benchmarks

## Procedure

1. Identify a repeated or user-observable bottleneck.
2. Establish a baseline with a focused benchmark or browser trace.
3. Compare realistic challenge/session sizes, not synthetic only.
4. Change the smallest owning abstraction.
5. Re-run the same benchmark and correctness tests.
6. Stop if optimization complexity exceeds measured benefit.

## Validation

- Focused tests for behavior and invariants
- Repeatable benchmark or browser trace
- Residual performance risk in the change summary
