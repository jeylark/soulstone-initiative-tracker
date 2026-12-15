# Commits

Commit each task separately. When a task divides into independently reviewable
sub-tasks, such as failing tests, the implementation, and documentation, commit
each sub-task separately where feasible. Record the planned slices in the task
manifest's `## Commit scope`. Do not use an extra commit to close a task:
delete the manifest in the task's last commit. Run each
`git commit` as its own command, after staging in an earlier command, so the
committed content can be checked.

Before every commit, format its changed files, lint changed code, and run the
applicable focused tests. Run `npm run check:contracts` before committing
changes to task manifests, references, workflow guidance, skills, or canonical
Markdown links. Stage the intended slice and inspect the staged diff before
committing. An intentional test-first commit may be red only after running and
identifying its expected failures; other applicable checks must still pass.
