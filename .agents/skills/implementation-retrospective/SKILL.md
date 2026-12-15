---
name: implementation-retrospective
description: 'Review a finished implementation session for costly steps, rework, and repeatable work, then report problems and candidate fixes to the user. Use after the final commit of every non-minimal file change.'
---

# Implementation Retrospective

Use this skill after the final commit of a session, so the review includes
problems from formatting and committing. The skill produces a report only. Make
no edits to guidance, lessons, skills, lint rules, tests, or scripts until the
user decides what to do with each finding.

## When it applies

Run it when the session changed app code, tests, lint rules, scripts, skills, or
guidance. Skip it for minimal changes: typo fixes, wording-only documentation
edits, and single-line configuration tweaks.

## Procedure

1. Review the session for problems:
   - The steps that took the most effort.
   - Caveats that forced rework, such as a failed command, a redone edit, or a
     correction from the user.
   - Work future sessions are likely to repeat, such as rebuilding context by
     hand or running a manual check that is easy to forget. You cannot observe
     other sessions, so report only signals from this one.
   - Token-heavy steps, such as large file reads, broad searches, repeated
     command output, and context rebuilt by hand. Exact token counts are often
     not visible, so use proxies (file sizes, output lengths, repeated reads or
     commands) and label every figure as measured or estimated.
2. Compare the problems with the lessons in the `AGENTS.md` files that apply to
   the directories you worked in, from the repository root downward.
   If a lesson would have helped but was not read or applied, report that as its
   own problem and name the cause: a vague pre-work instruction, a section that
   was hard to find, unclear wording, or no step that points to it.
3. For each problem, evaluate what would prevent it or reduce the work, and
   choose the fix type that fits. Prefer an enforceable mechanism over prose.
   - A lint rule, test, or package script.
   - A scoped `AGENTS.md` rule.
   - A skill or task-template change.
   - A lesson in the `AGENTS.md` of the narrowest directory it applies to, when
     nothing enforceable fits. Create that file if it does not exist. Use the
     root `AGENTS.md` only for lessons that apply to every task.

   Weigh each fix's recurring token cost against the tokens it saves. Guidance
   in an `AGENTS.md` file or skill is loaded into every session that reads it,
   so a lesson that saves little but loads often is a net loss. A script or
   lint rule costs no tokens until it runs. Do not recommend a fix whose
   estimated recurring cost exceeds its estimated savings.

4. Report in the final response, after the change summary.
5. Stop and wait for the user to decide, case by case.

## Report format

Present problems in one ordered list with consecutive numbers. For each problem,
give:

- **Problem:** what went wrong or cost effort.
- **Evidence:** the concrete event in this session.
- **Cost:** the rework or time it caused, plus the token impact, labeled
  measured or estimated.
- **Cause:** the cause, or "unknown". State how confident you are.
- **Candidate fixes:** the options, a recommendation, and each fix type. For
  each option, give the estimated recurring token cost and the estimated
  savings.

When a problem has multiple candidate fixes, put them in a nested ordered list
and label each with its problem and fix numbers (for example, **1.1** and
**1.2**) so the user can refer to each option.

Rules for the report:

- List a problem even when you have no explanation or fix. Write "none known".
- Do not invent problems or speculate without evidence from the session.
- If nothing went wrong, say so in one line.
- Keep each entry short. Do not repeat the change summary.
