# Soulstone Initiative Tracker

A SvelteKit and TypeScript app for organizing initiative in Soulstone encounters.

## Repository guidance

- [Architecture](docs/architecture.md)
- [Development](docs/development.md)
- [Operations](docs/operations.md)
- [Release](docs/release.md)
- [Task template](docs/task-template.md)
- [Implementation tasks](docs/tasks/README.md)

The guidance is tool-neutral plain Markdown so development agents and tools can
use the same repository source of truth.

## Developing

Install dependencies and start the development server:

```sh
npm install
npm run dev
```

The app supports challenge setup, saved-challenge loading, starting or
resuming an in-memory live session from the Run view, and read-only joining
with Server-Sent Events updates.

## Validation

```sh
npm run lint
npm test
npm run check
npm run build
```

For narrow validation while iterating:

```sh
npm run test:focused -- <path-to-spec>
npm run lint:focused -- <changed-paths>
npm run format:focused -- <changed-paths>
```

Pull requests run all four checks. The Container workflow builds the Docker image once, shares it as an artifact, and smoke tests the running Compose stack.
The Test workflow runs the unit tests with coverage (`npm run test:coverage`)
and uploads the report; `npm test` runs without coverage.

Testing Library error messages are limited to 500 characters, including the
truncation notice. Set `TEST_ERROR_PRINT_LIMIT` to a positive integer to use a
different character limit for a test run; invalid values use the default. Stack
traces, assertion diffs, and other test output are not limited by this setting.
Testing Library's separate `DEBUG_PRINT_LIMIT` also limits individual DOM dumps
and defaults to 7000 characters.

For example, in PowerShell:

```powershell
$previousLimit = [Environment]::GetEnvironmentVariable('TEST_ERROR_PRINT_LIMIT', 'Process')
try {
	$env:TEST_ERROR_PRINT_LIMIT = '10000'
	npx vitest run src/test-setup.spec.ts
} finally {
	[Environment]::SetEnvironmentVariable('TEST_ERROR_PRINT_LIMIT', $previousLimit, 'Process')
}
```

## Deployment

The app can be built and started locally in its production Node.js 26 LTS
container with Docker Compose:

```sh
docker compose up --build
```

To run a published release instead, download its bundle from the GitHub Releases
page, extract it, and run `./deploy.sh` in the extracted folder. See
[Operations](docs/operations.md#upgrade-and-rollback) for upgrades and rollback.

The container always serves on port `3000`. Local `docker-compose.yml` maps
that to `127.0.0.1:3000`; release `docker-compose.release.yml` maps it to
`127.0.0.1:8080`. Configure a host-managed reverse proxy to forward to the
mapped host port and handle HTTPS. Keep the proxy configured to pass
Server-Sent Events without buffering.

Compose mounts `./data/config` read-only at `/app/config` and `./data/logs` at
`/app/logs` for server configuration and logs. To configure server limits, place
a `server.json` file in `./data/config`:

```json
{
	"maxActiveSessions": 100,
	"maxViewerConnectionsPerSession": 100,
	"sessionInactivityTimeoutMs": 21600000,
	"maxRetainedLogSizeBytes": 1000000000,
	"logDirectory": "../logs"
}
```

All properties are optional. The limits default to the values shown: 100 active
sessions, 100 concurrent viewers per session, a six-hour inactivity timeout in
milliseconds, and 1,000,000,000 bytes of retained logs. Each limit must be a
non-negative safe integer. `logDirectory` must be a non-empty string; a relative
value resolves against the directory of `server.json`, so `../logs` is
`/app/logs` in the container. Without it, logs go to `/app/logs`. Invalid
configuration prevents the server from starting. Configuration
changes take effect after restarting the app container. When a session reaches
`maxViewerConnectionsPerSession`, additional viewers see a limit message and
stop reconnecting automatically; they can reload to try again later. Existing
viewers keep receiving updates, and disconnected viewers free their slots.
Setting this limit to zero refuses all viewer connections.

Sessions automatically end after `sessionInactivityTimeoutMs` without successful
authenticated DM activity: resuming or updating the session, or regenerating its
viewer code. Viewer lookups, connections, disconnects, and SSE heartbeats never
reset this timeout; failed DM authorization does not reset it either. Expiry
invalidates the viewer code and reconnect credential, frees session capacity,
and sends connected viewers a terminal `session-ended` event. Setting the timeout
to zero expires sessions immediately.

The container runs as the
unprivileged `node` user; on Linux, ensure the host log directory is writable by
UID 1000. Server requests and unhandled server errors
are written as newline-delimited JSON to
`./data/logs/diagnostics.jsonl` (container path `/app/logs/diagnostics.jsonl`).
To run outside the container, set `SOULSTONE_SERVER_CONFIG` to the
configuration file, for example `SOULSTONE_SERVER_CONFIG=data/config/server.json`;
see [Operations](docs/operations.md#configuration).
Entries include a timestamp, severity, event, source route, correlation ID, and
safe request metadata. Error records include stack frames but omit error
messages. Request URLs and bodies, challenge contents, viewer codes, reconnect
tokens, and authorization headers are not logged.
The active log rotates into numbered `.1` through `.4` archives. Rotation keeps
the combined size of the active file and archives within
`maxRetainedLogSizeBytes`, removing the oldest archives first. An individual
record larger than that limit is rejected rather than exceeding the configured
bound.
