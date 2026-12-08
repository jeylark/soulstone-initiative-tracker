# GitHub Workflows

CI workflows and the pull-request template live here. See [Release](../docs/release.md) and [Pull-request workflow](../docs/pull-request-workflow.md).

## Lessons

### Workflows

- Distinguish a GitHub Action's embedded Node runtime from the project Node version configured by `setup-node`; action deprecation warnings may require upgrading the action without changing `.nvmrc` or the package engine range.
