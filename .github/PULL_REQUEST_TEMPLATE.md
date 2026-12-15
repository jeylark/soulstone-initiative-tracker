## Summary

<!-- Describe the change and the owning modules. -->

## Verification

<!--
Check an item when the work is done. Leave it unchecked only if it can still be
done after the PR is opened. If an item is not applicable, or was not done and
can no longer be done, replace its checkbox with plain text (for example
"Not applicable: no layout change") or delete the line, so that GitHub does not
count it as an open task.
-->

- [ ] Clarified expected behavior before implementation.
- [ ] Added or updated colocated tests before changing app code.
- [ ] Ran only focused checks while iterating.
- [ ] Asked whether the user wants to do required browser checks themselves before agent-run browser testing.
- [ ] Recorded commands and affected paths in this PR.
- [ ] Verified keyboard, screen-reader, visible focus, and mobile behavior where applicable.
- [ ] Verified Docker, mounted configuration/log paths, or SSE behavior where applicable.
- [ ] Checked documentation and project decisions for contract changes.
- [ ] Audited dependent workflows, rules, scripts, templates, skills, and CI or PR guidance for workflow or contract changes.
- [ ] Ran release version consistency when changing versions or release Compose metadata.
- [ ] Ran the Release workflow as a dry run when changing the bundle, `deploy.sh`, or `release.yml`.
- [ ] Ran the implementation retrospective after the final commit and reported its findings.

## Scope

- Owning area:
- Docker/config impact:
- Migration or import/export impact:
- Manual browser smoke results:
- E2E results per project (`npm run test:e2e` or the `e2e` CI matrix):
