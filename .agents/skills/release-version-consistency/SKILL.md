---
name: release-version-consistency
description: 'Reconcile package, Docker, Compose, source, and release versions. Use for releases, image tags, and version metadata changes.'
---

# Release Version Consistency

## Procedure

1. Read `docs/release.md` and `release/check-version.mjs`.
2. Compare package version, Docker image tag, release Compose reference, and source/tag intent.
3. Run the repository version check.
4. Audit architecture and release evidence requirements.
5. Verify the PR or release summary identifies source commit and image digest/tag when available.

## Validation

- `node release/check-version.mjs`
- Release Docker smoke
- `npm run check:contracts` if linked documentation or manifests change
