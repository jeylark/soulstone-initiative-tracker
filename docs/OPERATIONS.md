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
- maximum retained log size;
- log directory (`logDirectory`). A relative value resolves against the
  directory of `server.json`. The repository's `data/config/server.json` sets
  `../logs`, which is `/app/logs` in the container and `data/logs` in a
  checkout. Without the setting, the app logs to `/app/logs`.

Invalid configuration must prevent startup rather than silently changing limits.
The container only reads `/app/config/server.json` and never writes to it.

Outside the container, set `SOULSTONE_SERVER_CONFIG` to the configuration file
path. A relative path resolves against the working directory, and an empty or
unset value keeps `/app/config/server.json`. For example,
`SOULSTONE_SERVER_CONFIG=data/config/server.json npm run dev` reads the
repository's file and logs to `data/logs`. Without the variable, `/app/config`
usually does not exist, so the app uses the defaults and logs to `/app/logs`.
That directory usually cannot be created there, and every request then fails
with HTTP 500.

Startup behavior by file state:

| `server.json` state                                       | Result                                                         |
| --------------------------------------------------------- | -------------------------------------------------------------- |
| Absent                                                    | Starts with the default limits.                                |
| Valid                                                     | Starts with the configured values.                             |
| Malformed JSON, not an object, or an invalid value        | Exits with a non-zero status and a message naming the problem. |
| Present but not readable by the container user (UID 1000) | Exits with `Unable to read the server configuration file.`     |

On Linux, the file must be readable by UID 1000, for example mode `644` or
owned by UID 1000. The directory must be searchable by that user.

## Logs

Mount `./data/logs` at `/app/logs`. The container runs as an unprivileged user;
on Linux, ensure the host directory is writable by UID 1000.

The `logDirectory` setting chooses another directory; see
[Configuration](#configuration) for running outside the container.

Check container status and logs with:

```sh
docker compose ps
docker compose logs --tail=200
```

Prepare and inspect the host directory with:

```sh
sudo install -d -o 1000 -g 1000 -m 755 data/logs
ls -ln data/logs
```

The app creates `diagnostics.jsonl` and its archives (`diagnostics.jsonl.1` to
`.4`) as UID 1000 with mode `0600`, so read them with `sudo` or as UID 1000.
Rotation keeps the active file and archives within the configured maximum
retained log size.

The log module reads the server configuration when it is imported. Invalid
configuration therefore stops logging and startup, as described in
[Configuration](#configuration).

If the log directory is not writable by UID 1000, or cannot be created, the app
still starts. The diagnostic logger does not swallow filesystem errors, so every
request fails with HTTP 500 and the container writes the error to its standard
error output with the `EACCES` code and the path, for example
`EACCES: permission denied, open '/app/logs/diagnostics.jsonl'`. The Compose
health check then reports the container as `unhealthy`. Find the cause with
`docker compose ps` and `docker compose logs --tail=200`, then fix the
ownership of `data/logs` and restart the container.

Diagnostic logs must not contain viewer codes, reconnect tokens, authorization
headers, request bodies, URLs, error messages, or challenge contents. The
filesystem errors above are written to standard error, not to the log directory.

The `smoke` job in the Container workflow starts the image with a root-owned log
directory and with no log mount, expects HTTP 500 and the `EACCES` error in both
cases, and checks that rotation stays within the size limit when UID 1000 owns
the directory.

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
integer.` error. It does the same for a `server.json` the container user cannot
read (expecting `Unable to read the server configuration file.`), and checks that
a container with an empty config directory starts and serves `/`. On failure it uploads `data/logs` and prints the Compose logs.
Later jobs load the same artifact instead of building again. The Release
workflow runs the equivalent checks against the release bundle and `deploy.sh`.

## Upgrade and rollback

Releases are installed from the bundle that the
[Release workflow](RELEASE.md#release-workflow) attaches to a GitHub Release. The
host needs Docker with the Compose plugin and `curl`. Back up `./data/config`,
`./data/logs`, and browser challenge data as appropriate before an upgrade.

### Install

```sh
gh release download v<version> --repo jeylark/soulstone-initiative-tracker
gh attestation verify soulstone-initiative-tracker-<version>.tar.gz --repo jeylark/soulstone-initiative-tracker
tar --extract --gzip --file soulstone-initiative-tracker-<version>.tar.gz
cd soulstone-initiative-tracker-<version>
./deploy.sh
```

`deploy.sh` checks Docker and Compose, verifies `SHA256SUMS`, loads the image,
creates `data/config` and `data/logs` (the log directory is made writable for
UID 1000, which needs root or passwordless `sudo` when you are another user),
runs `docker compose up -d --wait`, and requests `http://127.0.0.1:8080/`.
Put `server.json` into `data/config` before the first start to change the
defaults.

### Upgrade

Extract the new bundle next to the old release folder and run:

```sh
cd soulstone-initiative-tracker-<new-version>
./deploy.sh --from ../soulstone-initiative-tracker-<old-version>
```

`--from` copies only `data/config` from the old folder and stops the old stack
first, because both releases publish `127.0.0.1:8080`. Logs stay in the old
folder, and the old folder is otherwise left as it was. Keep it until the new
release is confirmed.

### Roll back

If the new stack does not become healthy, `deploy.sh` prints the container logs
and the rollback commands, and exits non-zero. It does not roll back by itself.
The commands are:

```sh
cd soulstone-initiative-tracker-<new-version> && docker compose -f docker-compose.release.yml down
cd soulstone-initiative-tracker-<old-version> && docker compose -f docker-compose.release.yml up -d --wait
```

Save the logs of the failed release before deleting its folder. Challenge data
lives in the browsers, so a rollback does not affect it.

A server restart or crash may discard active in-memory sessions. Browser challenge
libraries remain the source for restoring play after the server loses sessions.
