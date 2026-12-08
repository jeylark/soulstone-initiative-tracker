# Implementation Lessons

Reusable implementation, testing, architecture, and workflow lessons belong
here. Add or change an entry only when the user approves a finding from the
[implementation retrospective](../.agents/skills/implementation-retrospective/SKILL.md).
Keep entries general and concise; do not record task-specific incidents or
repeat instructions already owned by [Development](development.md).

## UI Layout Lessons

## Architecture and Code Organization Lessons

## Data and State Management Lessons

## Accessibility and Interaction Lessons

## Testing and Verification Lessons

## Tooling and Workflow Lessons

- Treat planning, diagnosis, review, and list-only requests as read-only until the user explicitly authorizes implementation. A plan or the phrase "start implementation" is not a substitute for the user's current mode switch; if they previously said not to change files or to only create a list, preserve that constraint until they explicitly approve edits.
- When changing a workflow, repository rule, or public contract, audit the canonical Markdown, scoped `AGENTS.md` files, package scripts, ESLint rules and tests, task manifests and templates, repository skills, CI workflows, and PR template. Update conflicting or dependent surfaces together and add focused tests for rule or script behavior.

## Documentation and Decision Lessons
