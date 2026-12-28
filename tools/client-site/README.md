# Client site publishing

How a client's website goes live, and what stops a bad version. Static sites on Cloudflare
Pages, in private repositories on GitHub's free plan.

That plan cannot protect a branch of a private repository, so a merge or a direct push can
skip the checks. The guard is therefore at the publish step: such a commit can reach `main`,
but not visitors.

| Step | What happens | File |
|---|---|---|
| Pull request | Shared checks, a review with a verdict, and the gate | `checks.yml`, `claude-review.yml`, `pr-gate.yml` |
| Into `development` or `runway` | Merged automatically, once the reviewer says PASS, the gate **and** the checks pass. HOLD waits for the owner | `merge.yml` → `merge.mjs` |
| Into `main` | **The owner merges.** That is his approval of the release | |
| Before publishing | Refused unless the owner merged it, everything passed, and the files are exactly the ones checked | `may-publish.mjs` |
| Publishing | Upload, check every page and file on the live site, and put the previous version back on a fault | `publish.mjs`, `verify-live.mjs` |

The account-wide flow lets a promotion into `main` merge itself (`standards/BRANCHING.md`).
Client sites are stricter by the owner's decision of 2026-12-28.

## Set up a site

1. Copy `templates/claude-review.yml` and `templates/merge.yml` from here, and `checks.yml` and
   `pr-gate.yml` from `tools/policy/templates/`, into `.github/workflows/`. If the site has checks of its own, name them in `merge.yml`.
   Pin the commit of this repository whose scripts the site uses.
2. Make `development` the default branch. The reviewer and `merge.yml` run from there.
3. Add a workflow for pushes to `main` that runs `may-publish.mjs`, builds, and runs
   `publish.mjs`. Each script lists its settings at the top. Only the publish step gets the
   Cloudflare token.
4. Secrets: `CLOUDFLARE_API_TOKEN` (Pages Edit on that account only) and
   `CLAUDE_CODE_OAUTH_TOKEN`.
5. Turn off Cloudflare's own automatic production builds. They publish without asking anyone.
6. Run `drill.mjs` once. It proves the rollback on a throwaway project.

## Limits

- Approval is the login that pressed Merge. A tool signed in as the owner looks like the owner,
  so agents must never merge into `main`.
- Anyone with write access can edit the publish workflow. The gate sends workflow changes to
  the owner, but on the free plan nothing enforces the gate itself.
- The scripts run with write access to the client's repository and with its Cloudflare token.
  So each site pins the exact commit it uses, and a change here reaches a site only through a
  pull request there. Run the drill on the new commit first.
- A merge by `merge.mjs` starts no other workflow. Only the owner's merge into `main` does.

Tests: `node --test tools/client-site/test.mjs`
