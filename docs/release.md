# Release

A release is one bundle, `soulstone-initiative-tracker-<version>.tar.gz`, that the
Release workflow builds and attaches to a GitHub Release. No container registry is
involved: the host loads the image from the bundle with `deploy.sh`.

## Version inputs

A release must keep these sources consistent:

- `package.json` version;
- Docker image tag;
- release Compose image reference;
- source or release tag, which is `v` plus the `package.json` version.

Run `npm run release:check` and `npm run check:versions` before tagging. The
first verifies that the package version matches the release Compose image tag.
The Release workflow's `verify` job runs both and also compares the tag.

Do not publish or deploy a release based only on a fixed local build directory.

## Pull-request validation

Follow the [Pull Request Workflow](pull-request-workflow.md) for preparation,
focused validation, and opening pull requests. Complete CI should pass before
merge. Docker validation should build and start the image rather than only
compile source.

## Bundle

`npm run release:bundle` runs `release/build-bundle.mjs`. It takes the image
archive from `docker save` and writes the bundle:

```sh
npm run release:bundle -- --image image.tar --image-id sha256:<64 hex digits> \
  --commit <40 hex digits> --platform linux/amd64 --output release-output
```

The bundle holds one folder, `soulstone-initiative-tracker-<version>/`:

| File                         | Content                                                               |
| ---------------------------- | --------------------------------------------------------------------- |
| `image.tar`                  | The `linux/amd64` image `soulstone-initiative-tracker-app:<version>`. |
| `docker-compose.release.yml` | The release Compose file.                                             |
| `deploy.sh`                  | The install script.                                                   |
| `metadata.json`              | Version, source commit, image ID, and platform.                       |
| `SHA256SUMS`                 | SHA-256 checksums of the four files above.                            |

The builder rejects a missing or empty image archive, a missing Compose file or
`deploy.sh`, a Compose image tag that differs from the `package.json` version,
and a malformed commit, image ID, or platform. The image is `linux/amd64` only.
Enable `linux/arm64` only when the hosting target needs it and the pipeline
validates both.

## Release workflow

`.github/workflows/release.yml` runs when a `v*` tag is pushed. Run it by hand
from the Actions tab as a dry run (`publish` off) to run `verify`, `build`, and
`smoke` without a tag or a release. Runs queue one after another and are never
cancelled.

1. `verify`: the tag equals `v` plus the `package.json` version, and
   `release:check` and `check:versions` pass.
2. `build`: build the image, save it, and assemble the bundle.
3. `smoke`: extract the bundle twice and deploy the first copy, then deploy the
   second with `--from` the first, as an upgrade. Check that the configuration
   was copied, the config and log mounts, the three routes on `127.0.0.1:8080`,
   a diagnostics log entry, and that an invalid `server.json` stops the
   container with a clear error. Run all four E2E projects against the running
   release.
4. `publish`: the only job with `contents: write`, `id-token: write`, and
   `attestations: write`. It creates a draft GitHub Release, uploads the bundle,
   attests it, and then publishes the draft. A version with a suffix, such as
   `0.1.0-0`, is marked as a prerelease. Create the release as a draft and
   publish it last, so that all assets exist before an immutable release locks.

Verify a downloaded bundle with `gh attestation verify <bundle> --repo
jeylark/soulstone-initiative-tracker`.

## Repository settings

The release workflow relies on these settings. They are not files, so apply them
with `gh api` as a repository admin. Apply them only after the Release workflow
is merged and a dry run passed, and only after the exact change is approved.

### Tag ruleset for `v*`

The ruleset blocks deleting, moving, and force-updating release tags, with no
bypass actors. Save the body as `tag-ruleset.json`:

```json
{
	"name": "release-tags",
	"target": "tag",
	"enforcement": "active",
	"conditions": { "ref_name": { "include": ["refs/tags/v*"], "exclude": [] } },
	"rules": [{ "type": "deletion" }, { "type": "non_fast_forward" }, { "type": "update" }],
	"bypass_actors": []
}
```

Apply and read it back:

```sh
gh api --method POST repos/jeylark/soulstone-initiative-tracker/rulesets --input tag-ruleset.json
gh api repos/jeylark/soulstone-initiative-tracker/rulesets
```

The ruleset has no `creation` rule, so pushing a new `v*` tag stays allowed.

### Immutable releases

Immutable releases lock a published release's assets and tag. A faulty release
then needs a new version and tag. The `publish` job creates a draft, uploads all
assets, and publishes last for this reason.

```sh
gh api --method PUT repos/jeylark/soulstone-initiative-tracker/immutable-releases
gh api repos/jeylark/soulstone-initiative-tracker/immutable-releases
```

The read-back returns `"enabled": true`.

### Settings the repository owner decides

The assistant changes none of these:

- a branch ruleset for `main` with stable required check names;
- a read-only default workflow token;
- Dependabot alerts and security updates.

## Releasing

1. Set the version in `package.json` and in `docker-compose.release.yml`, and
   merge the change.
2. Run the Release workflow as a dry run on the merged commit and check that it
   passes.
3. Tag the commit `v<version>` and push the tag. Do not move or reuse a tag.
4. Check the published release and its attestation.

## Release smoke test

The `smoke` job covers these checks on every run. Repeat them by hand after a
manual install:

1. Start the release Compose stack and verify container health and startup logs.
2. Verify the configuration and log mounts, and a diagnostics log entry.
3. Verify startup with an invalid configuration fails clearly.
4. Verify the application endpoint responds.
5. Stop the stack and preserve logs when a check fails.

## Image and architecture policy

Release evidence identifies the image ID, target architecture, and source commit
in `metadata.json`.

## Install and upgrade

See [Operations](operations.md#upgrade-and-rollback) for installing a bundle,
upgrading from a previous release, and rolling back.
