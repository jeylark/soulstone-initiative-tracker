# Release

## Version inputs

A release must keep these sources consistent:

- `package.json` version;
- Docker image tag;
- release Compose image reference;
- source or release tag.

Run `node release/check-version.mjs` before deployment. The check verifies
that the package version matches the release Compose image tag.

Do not publish or deploy a release based only on a fixed local build directory.

## Pull-request validation

Follow the [Pull Request Workflow](pull-request-workflow.md) for preparation,
focused validation, and opening pull requests. Complete CI should pass before
merge. Docker validation should build and start the image rather than only
compile source.

## Release smoke test

Before deployment:

1. Build the release image.
2. Start the release Compose stack.
3. Verify container health and startup logs.
4. Verify default configuration mounts and log writes.
5. Verify startup with an invalid configuration fails clearly.
6. Verify the application endpoint responds.
7. Verify browser navigation and live-session behavior where supported.
8. Stop the stack and preserve logs when a check fails.

## Image and architecture policy

Release evidence should identify the image digest or explicit tag, target
architecture, and source commit. Enable AMD64/ARM64 publication only when the
hosting target uses both and the build pipeline validates both.

## Rollback

Retain the previous known-good image tag and Compose configuration. Restore the
previous tag, restart the container, verify health, and preserve diagnostic logs
for the failed release.
