# API Routes

API endpoints are HTTP adapters; keep domain behavior in its owning boundary as
described in the [server flow](../../../docs/ARCHITECTURE.md#server-flow).
Keep endpoint tests beside their `+server.ts` route, as described in the
[validation guidance](../../../docs/ARCHITECTURE.md#validation).

## Lessons

- PowerShell treats `[sessionId]` in paths as a wildcard. Pass such paths to `Get-Content`, `Set-Location`, and similar cmdlets with `-LiteralPath`.
