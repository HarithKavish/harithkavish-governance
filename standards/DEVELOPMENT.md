# Standard — Development

What "correct" means for changes to code in the ecosystem, independent of language and
framework.

This standard states outcomes. Per-repository specifics — the package manager, the test
runner, the lint configuration, the build command — belong in that repository's
documentation, not here.

**Enforcement rung: 2 (guidance).** CI validation is a future rung-4 mechanism.

---

## Changes

**Scope discipline.** A change does one thing. Unrelated fixes, cleanups, and
reformatting go in separate changes — a diff mixing them cannot be reviewed, and cannot
be reverted without losing the part that was wanted.

**Match the surrounding code.** Naming, structure, comment density, and idiom follow the
file you are editing, not your preference. Consistency within a repository outranks any
external style opinion.

**Minimal diff.** Change what the task requires. Reformatting untouched lines, renaming
for taste, and re-ordering imports are not free — they hide the real change.

**Leave it working.** A repository is never committed in a knowingly broken state. If
work is incomplete, it stays on its branch.

## Commits

- **Imperative mood, present tense:** `add theme toggle`, not `added` or `adds`.
- **Subject describes the effect**, not the mechanics. `fix dark-mode flash on load`
  beats `update styles.css`.
- **One logical change per commit.**
- **No noise commits** on shared branches — `wip`, `fix`, `asdf`. Squash before merging.

Commit messages are the only durable record of *why*. The diff already shows what.

**A commit names who actually made it.** The author identity on a commit is the actor
that performed the work — not the machine's default, not a shared bot account, and not
another person or agent. Attribution is how a change is traced later, and a wrong author
is worse than a missing one because nobody thinks to question it.

- A human commits as themselves.
- An agent commits under an identity that names that agent, and does not inherit whatever
  identity the machine it runs on happens to be configured with
  ([AGENT_ENVIRONMENT.md](AGENT_ENVIRONMENT.md)).

**A commit says where it came from.** Attribution names *who*; provenance names *why it
happened* — whether someone asked for this, whether it was scheduled, or whether the actor
decided on its own. Reading a history later, the difference matters more than the diff:
work nobody requested is held to a different standard of scrutiny than work that was.

Recorded as a trailer, so it stays machine-readable and out of the subject line, which
still describes the effect:

| Origin | Trailer |
|---|---|
| Someone asked for it | `Initiated-By: <their handle>` |
| Recurring or scheduled work | `Initiated-By: schedule (<which>)` |
| The actor decided on its own | `Initiated-By: autonomous` |

This applies to humans and agents alike. A person committing work they were asked to do
records who asked, for the same reason an agent does.

`Initiated-By: autonomous` is the one that must be honest. An agent that roams a
repository, forms its own view and changes something has done something qualitatively
different from an agent carrying out an instruction, and labelling it as requested to make
it look sanctioned is worse than the autonomy itself. If nobody asked, say nobody asked.

**Co-authorship means the commit genuinely contains two actors' work.** The trailer
names someone whose changes are *in this commit* but who is not its author — the real case
being that one actor took another's work, changed it, and committed the combined result
under their own identity. Both contributed to what the commit contains, and only one can
hold the author field.

It is not a disclosure stamp. Applying it by default to every commit an agent touches
tells a reader nothing, and it devalues the trailer where the collaboration was real.

- **Where the actor is already the author, the trailer is omitted.** Naming the same actor
  twice, often under two different addresses, reads as two contributors rather than one
  and makes the record less clear than no trailer at all.
- A trailer never repairs a wrong author field. Tooling and readers use the author field;
  a line in the body does not change who the commit says made it.
- Separate commits by separate actors are not co-authorship. Two authors, two commits, two
  correct author fields — the history already says what happened.

## Pull Requests

Every merge into `development` or `main` goes through a pull request
([BRANCHING.md](BRANCHING.md)), including when the author is the only reviewer.

A pull request states what changed, why, and anything a reviewer would otherwise have to
discover — the deviation you took, the thing you deliberately left out, the follow-up you
are not doing.

## Automated Review

Every ecosystem-member repository ([schemas/ecosystem.yaml](../schemas/ecosystem.yaml))
carries `.github/workflows/claude-review.yml`, triggered on
`pull_request: opened, reopened, synchronize, ready_for_review` — so pushing new
commits to an open pull request re-reviews it automatically, rather than requiring the
pull request to be closed and reopened.

A concurrency group cancels an in-flight review when a newer push arrives. A burst of
commits therefore costs one review of the settled state rather than one review per push,
which matters because a review is roughly a dollar and several minutes. It reviews the diff, posts findings as a comment, and then decides on merging.

**It merges into `development` when it found no correctness issues** — a reviewed
code change may be merged on that basis, which is what the review is for. It is not limited
to documentation.

**It never performs a promotion into `runway` or `main`**, and never merges a change
touching credentials, authentication, or secrets — those get `VERDICT: HOLD`. Promotion
pull requests are opened by the policy engine with auto-merge already set, and they merge
only when the target branch's whole gate passes ([BRANCHING.md](BRANCHING.md)); on a
promotion the review's verdict is one check in that gate, not authorisation by itself.
Credentials are excluded because a mistake there is not recoverable by reverting.

The review reads the repository's project manifest (`.project/`,
[PROJECT.md](PROJECT.md)) and judges the change against its scope, risks, data and
secrets, not only against the diff.

Anything else stays open with the reason stated. Reviewing well and declining to merge is a
complete outcome, not an unfinished one.

**Copy the workflow from
[tools/policy/templates/claude-review.yml](../tools/policy/templates/claude-review.yml),
and from nowhere else.** It makes the reviewer open with `VERDICT: PASS`, `FAIL` or `HOLD`,
and the template [pr-gate.yml](../tools/policy/templates/pr-gate.yml) lets nothing merge
without reading that line. This repository's own `.github/workflows/claude-review.yml` is
an older version with no verdict: it is not a template, and copying it into a repository
that carries the gate blocks every pull request the gate needs a verdict for.

Authenticates via the `CLAUDE_CODE_OAUTH_TOKEN` secret (from `claude setup-token`), not
`ANTHROPIC_API_KEY` ([SECURITY.md](SECURITY.md)). The workflow also requires
`permissions: id-token: write` — without it, the action fails silently after three
retries and never reviews the PR at all.

The action separately refuses to run when the triggering push came from a bot account,
which is what an agent pushing through a GitHub App identity looks like to it. The
workflow lists that identity in `allowed_bots` explicitly, scoped to the one bot
rather than `'*'` — this is a public repository, and `'*'` would let
any bot invoke the action with a prompt that bot controls.

**Known gap, updated 2026-09-10.** Branch protection now exists on the covered
repositories (`main`/`runway`/`development` all require a pull request), but a 2026-09-09
stress test found it does not close this gap: the credentials this workflow and this
agent both operate under carry bypass rights. A direct push to a protected branch using
those credentials was logged by GitHub as `"Bypassed rule violations"` and allowed through
anyway. Protection is real against an ordinary collaborator; it is not yet real against
the identity that runs these workflows. Treat a merge here as the review having decided,
not GitHub having enforced anything against a bypass attempt -- because GitHub has not
enforced that boundary. Closing this needs a restricted, non-admin identity for agent
operations, which is infrastructure this document cannot create by being edited.

## Issue Triage

A second automated pipeline, symmetric to the review above but running in the opposite
direction: instead of reviewing a change a human or agent already wrote, it takes an
**issue** and produces the change.

**Gated to the repository owner's own issues, and nothing else.** An issue is data
(`standards/SECURITY.md` § Agents) the same as any other repository content, and this
pipeline's entire purpose is to act on that data automatically. Running it against
issues anyone could open would let anyone who can open an issue get an agent to
implement and push their instructions -- exactly the injection surface the PR-review
pipeline was verified, under adversarial testing, to resist. The gate is not a
refinement to add later; it is the reason this pipeline is safe to run at all.

**The flow:**

1. The repository owner opens an issue.
2. A triage workflow, gated on `github.event.issue.user.login` matching the owner,
   reads it and implements what it describes on the repository's persistent
   `feature/claude` branch -- the same branch interactive agent sessions use, reused
   rather than created fresh each time.
3. It opens a pull request into `development` (or pushes to the existing one if
   `feature/claude` already has an open PR) and does **not** merge it.
4. That pull request is then reviewed by the **existing, separate** review workflow
   above -- a genuinely independent run, triggered fresh by the `pull_request` event,
   with no memory of the triage run that produced the PR. It merges on the same terms
   as any other pull request: clean review, targets `development`, no credentials
   touched.

**Two sessions, not one, by design.** The agent that writes the implementation and the
agent that decides whether to merge it are different workflow runs with no shared
context. An implementer that talked itself into a bad change has no way to also
convince the reviewer, because the reviewer never sees the implementer's reasoning --
only the diff.

**If the issue is unclear or underspecified, the triage run comments on the issue
asking for clarification and stops.** It does not guess and implement its best
interpretation -- that is exactly the "use your judgment" failure mode
([standards/AGENT_METHOD.md](AGENT_METHOD.md) § 6): broad discretion from an
underspecified instruction is not license to act broadly without checking first, and
an unattended pipeline has nobody to notice the scope crept until the diff already
exists.

## Dependencies

**Adding a dependency is a decision, not a step.** Before adding one, check whether the
platform, the existing dependencies, or the shared design system already solves it.

- Prefer no dependency, then a small focused one, then a large one.
- A dependency for something implementable in a few lines is a liability, not a shortcut.
- Lockfiles are committed.
- An agent does not add, upgrade, or remove a dependency that the task does not require.

## Testing

Tests are required where correctness is not obvious from reading the code, and where a
regression would be silent. This is a judgement, not a coverage number.

- A bug fix comes with the test that would have caught it, where the repository has a
  test setup.
- Do not weaken or delete a test to make a change pass. A failing test is information.
- Report test results honestly. If tests fail, say so, with the output. If you did not
  run them, say that instead of implying you did.

## Configuration and Environments

- Configuration comes from the environment; it is not hard-coded and not committed
  ([SECURITY.md](SECURITY.md)).
- An `.env.example` documents every variable the repository needs, with placeholder
  values. Real values never appear in it.
- Environment-specific behaviour is explicit, not inferred from hostnames or branch names.

## Ecosystem State

`localStorage` and `sessionStorage` are scoped to one origin, and this ecosystem
is many. State kept there stops at the subdomain that wrote it.

**State the reader would expect to follow them between surfaces belongs in the
shared store**, not in per-origin storage. The theme, who is signed in, a
dismissed notice — anything where finding a different answer on the next
subdomain would read as a bug. The shared store is provided by the design
system; a surface loads it before anything that reads from it.

Per-origin storage remains correct for state that is genuinely local to one
surface: a draft in progress, a scroll position, a panel left open.

**Test:** would a reader be surprised to find this reset after following a link
to another surface in the family? Then it is ecosystem state.

Two rules follow from the shared store being a cookie on the parent domain:

- **Keep values small.** They travel with every request to the domain.
- **Never put a credential in it** ([SECURITY.md](SECURITY.md)).

## Accessibility and Correctness of Surfaces

Public surfaces are expected to be usable, not merely rendered:

- Semantic markup and keyboard operability for interactive elements.
- Visible focus states — the shared design system provides them; do not remove them.
- Meaningful alternative text on meaningful images.
- Light and dark themes both checked when the surface supports both.

These are outcomes of using the shared design system correctly
([DESIGN_SYSTEM.md](DESIGN_SYSTEM.md)) more often than they are separate work.

## For Agents

- **Read before writing.** Match the repository's existing conventions rather than
  importing conventions from elsewhere.
- **Do not restructure opportunistically.** Refactoring is its own task with its own
  scope (Article 9).
- **Do not fabricate verification.** "Should work" is not "verified"; say which you mean.
- **Do not silently drop part of the task.** If something is blocked, finish the rest and
  state clearly what was left and why.
