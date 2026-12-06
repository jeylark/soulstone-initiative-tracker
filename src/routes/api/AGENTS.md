# API Routes

Follow the [route ownership guidance](../../../docs/architecture.md#ownership),
[server flow](../../../docs/architecture.md#server-flow), and
[validation guidance](../../../docs/architecture.md#validation).

- Keep endpoints as HTTP adapters that translate requests into calls to the owning boundary; keep domain behavior in that boundary.
- Keep endpoint tests beside their `+server.ts` route.
