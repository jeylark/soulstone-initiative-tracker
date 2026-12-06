# Server Modules

Follow the [server ownership guidance](../../../docs/architecture.md#server-flow).

- Keep server-only configuration, diagnostics, live-session state, and viewer projections in this area.
- Treat route endpoints as HTTP adapters that translate requests into calls to the owning server boundary.
- Live-session state is intentionally in memory; do not persist it in the challenge library.
