---
name: implementation-retrospective
description: 'Review a finished implementation session for token-heavy operations and avoidable mistakes, then report evidence and candidate savings. Use after the final commit of every non-minimal file change.'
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

1. Review the session's operations and identify the largest token consumers,
   including necessary work as well as waste. Consider large file reads, broad
   searches, repeated output, context rebuilding, and repeated attempts.
   Rank them by token usage when per-operation measurements are available;
   otherwise rank by observable proxies such as output size and repetition.
   State the evidence and whether the ranking is measured or proxy-based.
   Session-level totals do not establish per-operation usage. Do not invent
   token counts or convert proxy sizes into token counts without a basis.
2. List avoidable mistakes and rework even if they were not among the largest
   consumers, such as failed commands, redone edits, or user corrections.
   Identify work future sessions are likely to repeat, but use evidence only
   from this session. Distinguish unavoidable work from avoidable overhead.
3. Compare the findings with the lessons in the `AGENTS.md` files that apply to
   the directories you worked in, from the repository root downward.
   If a lesson would have helped but was not read or applied, report that as its
   own problem and name the cause: a vague pre-work instruction, a section that
   was hard to find, unclear wording, or no step that points to it.
4. For each finding, evaluate what would prevent it or reduce token usage while
   preserving necessary context and validation, and choose the fix type that
   fits. Prefer an enforceable mechanism over prose.
   - A lint rule, test, or package script.
   - A scoped `AGENTS.md` rule.
   - A skill or task-template change.
   - A lesson in the `AGENTS.md` of the narrowest directory it applies to, when
     nothing enforceable fits. Create that file if it does not exist. Use the
     root `AGENTS.md` only for lessons that apply to every task.

   Weigh each fix's recurring token cost against the tokens it saves. Guidance
   in an `AGENTS.md` file or skill is loaded into every session that reads it,
   so a lesson that saves little but loads often is a net loss. A script or
   lint rule may also produce token-consuming output when it runs. Label
   estimates and their basis; if costs or savings cannot be estimated reliably,
   say so rather than inventing figures. Do not recommend a fix whose estimated
   recurring cost exceeds its estimated savings.

5. Report in the final response, after the change summary.
6. Stop and wait for the user to decide, case by case.

## Report format

Present findings in one ordered list with consecutive numbers. Start with the
largest token consumers in ranked order, noting when their order is based on
proxies rather than measured token usage. For each, give:

- **Operation and evidence:** what happened, with measurements or proxies.
- **Token impact:** measured or estimated usage and its basis, or "unknown".
- **Candidate fixes:** the options, a recommendation, and each fix type. For
  each option, give the estimated recurring token cost and savings with their
  basis, or "unknown" when they cannot be estimated reliably.

Continue the list with other avoidable mistakes and rework, with their
evidence, token impact, cause and confidence, and candidate fixes using the same
cost and savings criteria. For mistakes already covered in the ranked list,
include their cause and confidence there rather than duplicating them.

When a finding has multiple candidate fixes, put them in a nested ordered list
and label each with its finding and fix numbers (for example, **1.1** and
**1.2**) so the user can refer to each option.

Rules for the report:

- List a finding even when you have no explanation or fix. Write "none known".
- Do not invent findings or speculate without evidence from the session.
- If no avoidable mistakes were found, say so; still report the largest token
  consumers, including necessary operations.
- Keep each entry short. Do not repeat the change summary.
