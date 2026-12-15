---
name: naming-review
description: 'Review whether the names in code still fit their context, such as CSS classes, variables, functions, parameters, types, and props left over from a move or rename. Use after focused verification on changed files, or on an existing path when the user asks for a naming review.'
---

# Naming Review

Use this skill to check that names still describe the unit they live in. No lint
rule can judge that: a component extracted from the form inputs kept the CSS
classes `form-control-message` after it moved out of `forms/`. The skill reads a
name inventory, judges each name against the purpose and location of its unit, and
reports findings. It never edits files.

## Modes

- **Diff mode:** review the names in created or changed code. Run it after
  focused verification, before the final commit.
- **Area mode:** review the names in an existing path, such as
  `src/lib/challenge/`. Use it only when the user asks for it.

## Procedure

1. Choose the mode and scope. Record the current commit at the start of the task
   and use it as the diff base, or supply the task's changed paths explicitly.
   Review all names in those files, not unrelated earlier branch changes. Stage
   or commit moved files first, because git detects a move only for files it
   knows about on both sides.
2. Read the domain terms in [PROJECT_DECISIONS.md](../../../PROJECT_DECISIONS.md)
   and the naming rules in [Development](../../../docs/development.md#coding-conventions).
   Treat the domain terms as fixed vocabulary. Do not propose a synonym for one.
3. Run the inventory script. The package script and the direct call are the same:

   ```sh
   npm run names:inventory -- --diff <task-start-commit>
   npm run names:inventory -- src/lib/challenge --max-names 200
   node .agents/skills/naming-review/scripts/name-inventory.mjs <paths>
   ```

   Add `--format json` for machine reading. Increase `--max-names` if the
   inventory reports omitted names, so all names in the task files are reviewed.
   The script is read-only and exits 0 when it finds names. A file under
   `unparsed` needs a manual read.

4. Judge each name against its context (file path, folder, unit name, first doc
   comment, and the reference counts) in these categories:
   1. A name inherited from an earlier context or location. A moved or renamed
      file lists `staleTerms`: words from its old path that still appear in its
      names. Check each one.
   2. A name that says more or less than the code does, or that misleads.
   3. Several names for one concept, or one name for several concepts.
   4. An ambiguous abbreviation, or a missing role or unit.
5. Skip what ESLint already enforces (casing, boolean prefixes, acronyms as
   words) and pure style preference. Report only findings of medium confidence or
   higher. A name that is `public` has callers elsewhere, so weigh the rename cost
   against the gain.
6. Report the findings. Do not edit anything.

In area mode, spec files hold about half of the names. Review the production
files first and read a spec file only for helper names it exports or shares.

In area mode, split the path by module (one folder under the path), review the
modules in parallel when the agent supports it, merge the reports, and list a
name that appears in several modules once, with every location.

## Report format

For each finding give:

- **Location:** file and line.
- **Current name** and its kind.
- **Category:** 1 to 4 from the list above.
- **Reason:** why the name no longer fits, in one sentence.
- **Proposed name.**
- **Confidence:** medium or high.
- **References:** the file count from the inventory, and whether the name is public.

End with one line when nothing was found, for example
`No naming findings in <scope>.`

## After approval

Rename only the findings the user approves. Rename symbols with the editor's
rename tool, then run `git grep` for the old name, because the tool can miss
references in other files. Rename CSS classes, strings, and test titles with `git grep` to find
every use, and edit them with the editor tools. Follow the repository workflow in
[Development](../../../docs/development.md), including focused tests and linting
for each changed file.

## Calibration

Check a change to these instructions against the known case before relying on it.

- **Case:** commit `b6d1b94` ("Rename InputMessage to ValidationMessage and move it
  to shared components") moved `forms/InputMessage.svelte` to
  `ValidationMessage.svelte`, and the commit left the classes
  `form-control-message`, `form-control-message--warning`, and
  `form-control-message--invalid`.
- **Run:** in a checkout at that commit, run
  `node <path-to-this-skill>/scripts/name-inventory.mjs --diff b6d1b94~1` from the
  checkout.
- **Expected:** the inventory lists `ValidationMessage.svelte` with `Moved from`
  `forms/InputMessage.svelte` and stale term `form`. The review reports the three
  classes as category 1 findings, proposing `validation-message`,
  `validation-message--warning`, and `validation-message--invalid`, with high
  confidence. It reports no finding for the unchanged prop names.
