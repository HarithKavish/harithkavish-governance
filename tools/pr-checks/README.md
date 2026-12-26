# Pull request checks

One shared set of checks for every repository. Each repository carries only
[`checks.yml`](../policy/templates/checks.yml), which calls
[`pr-checks.yml`](../../.github/workflows/pr-checks.yml) here. A change here reaches every
repository with its next pull request.

## What runs where

| Into | What runs |
|---|---|
| `development` | Quick checks on the files the pull request changes: secrets, mistakes, format, types, code security, weak packages, workflow files, Docker, database and API files, spelling, links. Then the project's own type check, lint, tests and build |
| `runway` | All of the above on the whole project, plus Docker and cloud settings, Android security, complexity, copied and unused code, web links, and for a static site: three browsers, accessibility and Lighthouse |
| `main` | Everything above, plus the version number |

[`tools.mjs`](tools.mjs) is the list: which files make a tool applicable, whether it blocks, and how
its answer is read. [`project.mjs`](project.mjs) runs the project's own steps.

## Where it runs

The owner's own pipeline (HarithKavish/ci) comes first and GitHub Actions is the backup. The repository
variable `CHECKS_VIA` decides: with `fleet`, the pipeline runs [`fleet.sh`](fleet.sh) and reports
`checks / result`; without it, GitHub runs the workflow. Both use the same tools and write the same comment.

Not on our own pipeline yet: the Android tests and the three browsers. They need more than its free compute.

## Rules

- **Only new problems block.** Each tool runs on the new and the old version, and what both have is
  "older". On a promotion the old version is the day `checks.yml` was added to the repository.
- **Every tool answers.** The comment lists each one as passed, to fix, worth a look, or not needed
  with the reason. There is one comment per pull request, updated in place.
- **A tool that breaks is not a pass.** A blocking tool that stops without an answer blocks.
- **Public comments hold no list of old security findings.**
- **The job that runs project code can only read.** A second job, which never touches that code, writes
  the comment. Neither gets a secret. Within the first job, project code runs after the tools have
  handed over their answer, so it cannot change it. It could still fake its own test result: that is
  what the code review is for.
- **A pull request from a fork gets no comment**, because GitHub gives it no right to write. The answer
  is in the run summary, and it blocks all the same.

A wrong secret alarm is silenced on its own line with `gitleaks:allow` and a reason. Other tools use the
project's own settings file, which always wins over `config/`.

## Change a tool

1. Edit `mise.toml` and `tools.mjs`.
2. `mise lock --platform linux-x64` in this folder, and commit `mise.lock` and `.mise/locks`
3. `node test.mjs` plants a fault for every tool. It proves that new faults are found and old ones do not block.

## Not covered

- Live attack scans, load tests and AI answer tests need a running copy of the app.
- Android screens need an emulator. Gradle tests of private apps run in their own Build workflow.
- What happens after a release (uptime, errors, visitors) is not a pull request check.
