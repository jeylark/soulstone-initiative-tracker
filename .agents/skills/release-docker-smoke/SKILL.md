---
name: release-docker-smoke
description: 'Build and smoke-test Docker/Compose releases. Use for images, tags, config and log mounts, startup failures, routes, live sessions, and rollback.'
---

# Release Docker Smoke

## Procedure

1. Read `docs/release.md` and `docs/operations.md`.
2. Use an explicit image tag and matching release Compose reference.
3. Build the release image rather than relying on a fixed local build.
4. Verify config and log mounts, startup, routes, and logs.
5. Verify invalid configuration fails clearly.
6. Exercise live-session behavior where supported.
7. Stop the stack and preserve logs on failure.

## Validation

- `node release/check-version.mjs`
- Docker build and release Compose smoke commands
- HTTP route and browser checks

Record the image digest/tag, architecture, source commit, and residual risk.
