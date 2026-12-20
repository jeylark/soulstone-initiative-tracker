# Pull Request Workflow

Use this workflow to prepare and open a pull request for a completed change.
Repository policy and implementation guidance in [Development](DEVELOPMENT.md)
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
   outstanding. Check the box for work that is done. Leave a box unchecked only
   for work that can still be done after the PR is opened. Record
   not-applicable items, and work that was not done and can no longer be done,
   as plain text without a checkbox so that GitHub's task count shows only
   real open work.

## Open

1. Confirm the branch is available on the remote. Publishing a branch requires
   authorization to push; never push to `main`.
2. Use the repository's available GitHub interface or authenticated tooling to
   open the pull request against the confirmed base branch. Do not merge it.
3. Report the pull request URL that the creation command returned, the base and
   head branches, the title, and the local validation results. Do not query the
   pull request again for its state or CI progress; the user follows CI through
   the link. If the creation command fails, or GitHub access or authentication
   is unavailable, provide the prepared title and description and identify what
   prevented opening it; do not claim it was created.

## Editing an existing pull request

Pull request text contains non-ASCII characters such as em dashes, en dashes,
and `≤`. On Windows, PowerShell decodes `gh` output with the OEM code page, so
reading the body into a shell variable and writing it back replaces those
characters with garbage such as `ÔÇö`. Follow these rules whenever you change a
title or body:

1. Never pass the body through a PowerShell string, pipeline, `Set-Content`, or
   `Out-File`. Do not read it from console output either.
2. Save the current body byte-for-byte with `cmd`, which does not re-encode:
   `cmd /c "gh pr view <number> --json body --jq .body > pr-body.md"`.
3. Edit that file with the editor tools (for example a targeted string
   replacement), not with shell string replacement. Keep the file UTF-8 without
   a byte order mark and keep existing line endings.
4. Publish it with `gh pr edit <number> --body-file pr-body.md`. Do not use
   `--body` with a shell string.
5. Fetch the body again the same way and compare the non-ASCII characters with
   the earlier version. The counts of each character must be unchanged except
   for characters you added on purpose. Characters such as `Ô`, `Ç`, `ö`, `ë`,
   `ñ`, or `â` in the body mean it is corrupted: restore the original text
   before doing anything else.
6. Keep the working files outside the repository (for example in the temp
   directory) and do not commit them. Run `gh` from the repository root, which
   it needs to find the repository, and write the file to the temp directory
   with `> %TEMP%\pr-body.md` in the `cmd` command. Publish it with
   `--body-file "$env:TEMP\pr-body.md"`.

When you cannot follow these rules, ask the user to edit the text instead of
risking the existing description.

## Before reporting completion

- Confirm the pull request contains only the intended change.
- Distinguish focused local checks from complete CI results.
- Call out unresolved review feedback or required follow-up without merging.
