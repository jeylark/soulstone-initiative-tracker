# Operations

## Hosting

Run the application in the Node.js container behind a host-managed reverse proxy.
The proxy is responsible for TLS and must not buffer or prematurely time out
Server-Sent Events.

## Configuration

Mount `./data/config` read-only at `/app/config`. Configuration changes take
effect after the container restarts. Required values and defaults are documented
in `README.md`.

Valid server configuration includes:

- maximum active sessions;
- maximum viewers per session;
- session inactivity timeout;
- maximum retained log size.

Invalid configuration must prevent startup rather than silently changing limits.

## Logs

Mount `./data/logs` at `/app/logs`. The container runs as an unprivileged user;
on Linux, ensure the host directory is writable by UID 1000.

Check container status and logs with:

```sh
docker compose ps
docker compose logs --tail=200
```

Diagnostic logs must not contain viewer codes, reconnect tokens, authorization
headers, or challenge contents.

## Health and smoke checks

After startup, verify:

- the container remains running;
- the HTTP application endpoint responds;
- configuration is readable or startup fails as designed;
- the log directory is writable and receives bounded structured logs;
- SSE endpoints remain open through the configured reverse proxy.

A local Compose smoke check is:

```sh
docker compose up --build --wait --detach
docker compose exec -T app node -e "const fs = require('node:fs'); fs.accessSync('/app/config/server.json'); fs.accessSync('/app/logs', fs.constants.W_OK)"
# Local compose: use 3000. Release compose: use 8080.
for route in / /challenges /view; do
	curl --fail --show-error "http://127.0.0.1:3000${route}"
done
docker compose down --volumes --remove-orphans
```

The container process listens on port `3000` in every Compose variant. Local
Compose publishes host port `3000`; release Compose publishes host port `8080`.

The Container workflow (`.github/workflows/container.yml`) builds the image once
as `soulstone-initiative-tracker` and uploads it as a one-day artifact. Its
`smoke` job loads that image, starts the Compose stack without rebuilding, and
checks the three routes, the config and log mounts, and that `diagnostics.jsonl`
receives entries. It also starts the image with an invalid `server.json` and
expects a non-zero exit with the `maxActiveSessions must be a non-negative safe
integer.` error. On failure it uploads `data/logs` and prints the Compose logs.
Later jobs load the same artifact instead of building again.

## Upgrade and rollback

Back up `./data/config`, `./data/logs`, and browser challenge data as appropriate
before an upgrade. Release Compose versions must point to an explicit image tag.
If a release fails smoke checks, stop the new container and restore the previous
image tag and mounted configuration.

A server restart or crash may discard active in-memory sessions. Browser challenge
libraries remain the source for restoring play after the server loses sessions.
