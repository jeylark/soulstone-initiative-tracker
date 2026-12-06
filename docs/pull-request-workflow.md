# Pull Request Workflow

Use this workflow to prepare and open a pull request for a completed change.
Repository policy and implementation guidance in [Development](development.md)
and [AGENTS.md](../AGENTS.md) remain authoritative.

## Prepare

1. Confirm the change's scope, expected behavior, and appropriate base branch.
   Use a task-specific working branch; never push to or merge directly into
   `main`. Ask before creating a branch when that action has not been
   authorized.
2. Check the worktree and branch, then inspect the complete diff, including
   untracked files. Preserve unrelated user changes. If existing changes make
   ownership or scope unclear, ask how to proceed.
3. Run focused validation for the changed files and relevant workflow. Report
   the commands and actual results; do not imply that full CI has run when it
   has not. For workflow, skill, or canonical Markdown changes, run
   `npm run check:contracts`.
4. Prepare a concise title and description using the
   [pull request template](../.github/PULL_REQUEST_TEMPLATE.md). Summarize the
   behavior and owning areas, verification, scope, and any relevant Docker,
   migration, or browser impact. Include limitations and checks that remain
   outstanding.

## Open

1. Confirm the branch is available on the remote. Publishing a branch requires
   authorization to push; never push to `main`.
2. Use the repository's available GitHub interface or authenticated tooling to
   open the pull request against the confirmed base branch. Do not merge it.
3. Verify that the pull request exists and report its URL, base and head
   branches, title, validation results, and CI status. If GitHub access or
   authentication is unavailable, provide the prepared title and description
   and identify what prevented opening it; do not claim it was created.

## Before reporting completion

- Confirm the pull request contains only the intended change.
- Distinguish focused local checks from complete CI results.
- Call out unresolved review feedback or required follow-up without merging.
