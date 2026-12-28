# Governance Changelog

The record of what changed in this repository, when, and who changed it.

**Append only.** Entries are added at the top. An existing entry is not edited and not
removed, including one that turns out to be wrong — a correction is a new entry that says
what it corrects. Only the repository owner may alter or remove history here.

**Why this exists when git history already does.** Git records the change; this records
the *decision* — what it was for, and whether a human or an agent made it. Git author
fields also carry whatever identity the committing machine happened to be configured
with, which is not always the actor. This file states the actor explicitly, so an
attribution error is visible rather than silent.

**Every governance change appends here, in the same change**, alongside the
`schemas/governance.yaml` timestamp. See
[MAINTENANCE.md](MAINTENANCE.md).

**Enforcement rung: 2 (guidance).** Nothing currently prevents this file being edited or
an entry being removed. Append-only protection and owner-restricted history are rung 3-4
mechanisms — branch protection and CODEOWNERS — and are not configured yet. Until they
are, this holds because it is followed.

Format, newest first:

```
## YYYY-MM-DDTHH:MM:SSZ — <one-line summary>
- **Actor:** <name> (<human | agent>)
- **Initiated by:** <who asked, or "autonomous">
- **Change:** <what changed, and where>
- **Why:** <the decision, not the diff>
```

---

## 2026-12-28T17:07:52Z -- Client sites: nothing merges itself without the reviewer's PASS

- **Actor:** Claude (agent)
- **Initiated by:** @HarithKavish (requested the client-site work; this corrects a fault in it)
- **Change:** `tools/client-site/merge.mjs` now reads the reviewer's verdict itself and merges only
  on PASS. `templates/merge.yml` also runs when the review finishes.
- **Why:** corrects 2026-12-28T13:23:39Z. The gate passes the owner's own workflow changes without
  reading the verdict, because the owner would merge those himself. The merge step trusted the gate
  alone, so on its first day it merged a pull request that the reviewer had put on HOLD.

## 2026-12-28T17:04:04Z -- Name the ecosystem Nexus, and give it connections and permissions

- **Actor:** Claude (agent)
- **Initiated by:** @HarithKavish (requested)
- **Change:** `standards/IDENTITY.md` says the ecosystem is called Nexus, and that the
  Account holds sign-in while Nexus holds platform connections and agent permissions. The
  `nexus` entry in `schemas/ecosystem.yaml` records the same.
- **Why:** the owner decided on one place for permissions, so agents and workflows stop
  carrying separate platform credentials. Sign-in stays apart so that a login never
  becomes a grant.

## 2026-12-28T13:23:39Z -- Client sites: the owner approves each release, and a bad publish undoes itself

- **Actor:** Claude (agent)
- **Initiated by:** @HarithKavish (requested)
- **Change:** `tools/client-site/` holds the publishing steps for client websites in private
  repositories: `merge.mjs` merges into `development` and `runway` once the review and the checks
  have both passed, `may-publish.mjs` refuses a commit on `main` that the owner did not merge or
  that did not pass, and `publish.mjs` checks the live site and restores the previous version on a
  fault. `tools/policy/templates/pr-gate.yml` names the owner instead of using the repository's
  owner.
- **Why:** GitHub's free plan does not protect branches of private repositories. There, asking
  GitHub to merge "when ready" merges at once, before the checks end. The guard moves to the one
  place that decides what visitors see. In an organisation the repository's owner is the
  organisation, so the gate could never recognise the owner's approval.

## 2026-12-28T09:16:14Z -- Record that megha_malar_dance_academy left the account

- **Actor:** Claude (agent)
- **Initiated by:** @HarithKavish (requested)
- **Change:** the excluded entry in `schemas/ecosystem.yaml` says the repository moved to the
  organisation `harithkavishtechnologies` on 2026-12-28. It stays excluded.
- **Why:** the registry covers the account, and whether it also covers the organisation is still
  open (DEC-P02). Keeping the entry shows where the repository went; dropping it would look like
  an oversight.

## 2026-12-26T10:35:53Z -- The owner's own pipeline runs the pull request checks; GitHub Actions is the backup

- **Actor:** Claude (agent)
- **Initiated by:** @HarithKavish (requested)
- **Change:** `tools/policy/templates/checks.yml` skips its job when the repository variable
  `CHECKS_VIA` is `fleet`. `tools/pr-checks/fleet.sh` runs the same checks on the pipeline of
  HarithKavish/ci, which reports the same `checks / result`. `mise.sh` is the pinned installer both use.
- **Why:** the owner decided that CI/CD belongs to his own pipeline and that GitHub Actions is only
  for backup. A variable switches a repository without another change to its files.

## 2026-12-26T09:33:50Z -- One shared set of pull request checks for every repository

- **Actor:** Claude (agent)
- **Initiated by:** @HarithKavish (requested)
- **Change:** `tools/pr-checks/` and the reusable workflow `.github/workflows/pr-checks.yml` run
  29 tools and the project's own tests on a pull request, quick into `development` and full into
  `runway` and `main`. `tools/policy/templates/checks.yml` is the small file each repository
  carries. `standards/BRANCHING.md` and `schemas/policy.yaml` add the required check
  `checks / result` to all three gates; the policy engine distributes and requires it.
- **Why:** the owner asked for the checks to start by themselves on every pull request, to say on
  it which of them apply, and to be enforced in every repository. Until now only the review
  verdict was required: a failing scan or build never stopped a merge. Only new problems block,
  because otherwise the older ones would have frozen every repository on the first day.

## 2026-12-24T22:26:22Z -- Require the security baseline at creation; onboarding creates all three branches

- **Actor:** Claude (agent)
- **Initiated by:** @HarithKavish (requested)
- **Change:** `standards/SECURITY.md` § Repository and Platform now requires dependency alerts
  in every repository, and secret scanning with push protection in every public one, switched
  on when the repository is created. `protocols/REPOSITORY_ONBOARDING.md` step 9 checks it;
  steps 2 and 9 now create and verify `runway` alongside `main` and `development`, with
  protection, matching BRANCHING. Programme records updated for 2026-11-24.
- **Why:** SECURITY named these features as the intended enforcement but never required them
  to be on, and on 2026-11-18 the six newest repositories had dependency alerts off and one
  public repository had no secret scanning. Onboarding still described the two-branch flow
  that BRANCHING replaced on 2026-09-04.

## 2026-12-24T22:16:40Z -- Name the one template the review workflow is copied from

- **Actor:** Claude (agent)
- **Initiated by:** @HarithKavish (requested)
- **Change:** `standards/DEVELOPMENT.md` § Automated Review names
  `tools/policy/templates/claude-review.yml` as the only source for the review workflow, and
  says this repository's own copy is not one. `protocols/REPOSITORY_ONBOARDING.md` step 7
  points there instead of at "an existing ecosystem-member repository". No workflow changes.
- **Why:** four pull requests (continuum#31, gallery#4, jarvis#106, nexus#28) copied this
  repository's own older workflow, believing it canonical. Merging them would have removed
  the verdict their gates read. They were closed on 2026-12-24 (UTC); nothing written down
  prevented the next four.

## 2026-11-18T14:15:52Z -- Correct enforcement statements that no longer match the measured state

- **Actor:** Claude (agent)
- **Initiated by:** @HarithKavish (requested)
- **Change:** `GOVERNANCE_HIERARCHY.md` § What Is Actually Enforced gains figures re-measured
  2026-11-18 beside the 2026-09 ones, and its `enforce_admins` paragraph is marked superseded
  by the 2026-10-15 no-bypass decision rather than deleted. `CONCERNS.md` no longer says zero
  repositories have branch protection (65 of 69 personal repositories do), and points at the
  measurement instead of restating it. `standards/BRANCHING.md` no longer states that rulesets
  replaced classic protection on 2026-10-15: that is the plan, not yet in effect, because the
  policy engine has not run; and its rung statement says rung 4 wherever protection is
  configured, rather than in every repository, since four personal repositories have none.
- **Why:** these are the documents an agent reads to learn what is enforced. Each statement was
  true when written and is now false, and a false enforcement claim is obeyed — in either
  direction. No rule changes: the no-bypass intent was already decided (BRANCHING § Bypass).

## 2026-11-18T14:11:23Z -- Add the governance programme's records; no rule changes

- **Actor:** Claude (agent)
- **Initiated by:** @HarithKavish (requested)
- **Change:** new `docs/program/` — execution state, a measured inventory of all 72
  repositories the account can reach, a gap register judging every area of the owner's
  governance brief against existing governance, decisions made and pending, a roadmap,
  a standards register with statuses checked on 2026-11-18, a GitHub capability matrix,
  an implementation log, and the read-only collector behind the inventory. No doctrine,
  standard, protocol or schema rule changes.
- **Why:** the owner asked for governance to be established across the whole account. Most
  of it already exists here, so the work is to extend it through MAINTENANCE, one rule per
  pull request — which needs a durable place to record what was measured, what is missing,
  and what waits on the owner. The records sit in `docs/` and carry no authority, so they
  cannot become a parallel rulebook.

## 2026-10-15T11:09:34Z -- Engine adopts repositories and keeps promotions open; draft manifests

- **Actor:** Claude (agent)
- **Initiated by:** @HarithKavish (requested)
- **Change:** the engine now sets repository merge settings, opens one adoption pull
  request per repository (`policy/adopt` -> development: the governed workflows and a
  drafted `.project/project.yaml`), and keeps `development -> runway` and `runway -> main`
  promotion pull requests open with auto-merge -- at most `rollout.max_new_prs_per_pass`
  new pull requests per pass. `standards/PROJECT.md` gains Drafts: a `draft: true`
  manifest may reach development and runway but fails `policy` into main;
  `schemas/project.schema.json` gains `draft`; development accepts `policy/*`.
- **Why:** 66 manifests cannot be written by hand before anything can move, and a project
  must not ship without being described -- the draft rule gives both. Promotions are
  rationed because each one costs a code review on the owner's subscription.

## 2026-10-15T11:06:05Z -- Add the governed checks: policy, ci, security, sonar, release

- **Actor:** Claude (agent)
- **Initiated by:** @HarithKavish (requested)
- **Change:** new `tools/checks/` (one script per check, each ending in a PASS/FAIL/HOLD
  verdict, and the platform verifiers inside `release`) and the governed workflow
  `tools/policy/templates/governance.yml` that runs them in every repository; the engine
  now distributes it alongside `claude-review.yml` and `pr-gate.yml`.
- **Why:** the gates in BRANCHING.md name checks nothing produced. Written once in
  governance and read from its main branch at run time, so every repository runs the same
  checks and a fix lands everywhere at once. Verifiers that cannot verify say HOLD, never
  PASS.

## 2026-10-15T11:01:19Z -- Add the policy engine; one ruleset per protected branch

- **Actor:** Claude (agent)
- **Initiated by:** @HarithKavish (requested)
- **Change:** new `tools/policy/` (engine, governed workflow templates, README) and
  `.github/workflows/policy.yml`, which runs it every 15 minutes as a dedicated policy
  GitHub App, dry-run until `POLICY_APPLY` is set; `schemas/policy.yaml` now asks for one
  ruleset per protected branch (`governance-<branch>`) and makes a check required only
  once the repository produces it.
- **Why:** the rules in BRANCHING.md need something that applies them to every repository,
  including ones created later, and puts them back when they drift. One ruleset per branch
  because each branch's gate differs; checks only once produced, because requiring a check
  nothing reports would freeze every merge. The first dry run (2026-10-15): 0 of 66
  repositories compliant -- 198 rulesets to create, 190 classic protections to retire,
  66 manifests to write, 22 governed workflows missing or drifted, 4 repositories with
  missing branches or the wrong default, and 12 workflows in 9 repositories that push
  commits and must move to pull requests before enforcement.

## 2026-10-15T10:13:17Z -- Enforce the branch flow everywhere, with no bypass; add the project manifest

- **Actor:** Claude (agent)
- **Initiated by:** @HarithKavish (requested)
- **Change:** `standards/BRANCHING.md` gains Bypass (none, for anyone), Every Repository
  Without Exception (declared exception, Article 10), engine-opened promotion pull
  requests with source-branch rules, and the per-stage checks with verdict-giving
  verifiers; `standards/DEVELOPMENT.md` reviewer rules aligned with it; new
  `standards/PROJECT.md` and `schemas/project.schema.json` (the `.project/` manifest);
  new `schemas/policy.yaml`, the data the policy engine applies; routing rows in
  `AGENT_BOOTSTRAP.md` and `README.md`.
- **Why:** the owner wants the flow enforced by the platform in every repository from the
  moment it exists, nobody able to write to `development`, `runway` or `main` directly,
  promotions that merge themselves only when every applicable check and platform verifier
  says PASS, and one place per project that agents and bots read to understand it. The
  2026-10-15 scan found the gate required in 29 repositories, absent in 34, and `patched`
  in hermes-agent unprotected -- enforcement that depends on remembering does not hold.

## 2026-09-28T18:56:31Z -- Register the keyboard repository

- **Actor:** Claude (agent)
- **Initiated by:** @HarithKavish (requested)
- **Change:** `schemas/ecosystem.yaml` gains a `keyboard` entry (role `application`,
  adoption `integrated`), and `updated` moves to 2026-09-29.
- **Why:** HarithKavish/keyboard was created and onboarded today via
  protocols/REPOSITORY_ONBOARDING.md, and step 8 of that protocol is registration.
  A repository that is not listed here is not discoverable as a member, so the
  registry entry is part of onboarding rather than a follow-up. The entry records
  the one declared exception -- the shared design system does not apply to an
  Android app with no web surface -- and the four items still outstanding, so the
  gaps are visible in the registry instead of only in the repository.

---

## 2026-09-19T08:58:48Z -- Define the release gate; the deliberate part of a promotion is the gate, not the click

- **Actor:** Claude (agent)
- **Initiated by:** @HarithKavish (requested)
- **Change:** `standards/BRANCHING.md` gains a **The Release Gate** section and two
  amendments around it.
  1. A gate is defined as **the required status checks configured on the target
     branch** — not a document or a checklist — and **an empty gate is a closed gate**:
     a branch with no required checks may not be promoted into automatically.
  2. The minimum contents of each gate are stated: for `runway`, the development checks
     plus secret and dependency scans; for `main`, additionally the repository's own
     verification suite run on `runway`, evidence that a live surface actually serves
     (a fetch of the real URL, not a green deploy job), and a recorded rollback path.
  3. § The Flow's "promotion to `main` is a deliberate release act, not an automatic
     merge" is sharpened rather than removed: promotion remains a deliberate act, and
     **the deliberate part is the gate, not the click**. Automation may promote only
     where every condition is mechanically evaluated.
  4. § For Agents gains the corresponding rule, and § Known Gap is corrected — the
     checks are now defined but configured nowhere, so every gate in the ecosystem is
     currently empty and every promotion is manual by the fail-closed rule.
- **Why:** Requested while designing an autonomous issue-to-production system. The
  existing wording made autonomous promotion impossible to reconcile with governance,
  but the right fix was not to relax the rule — it was to notice that "deliberate" had
  been attached to the wrong thing. A human clicking merge on an unverified change is
  not deliberate; a promotion that passed a complete, configured, mechanically-evaluated
  gate is, whether or not anyone watched it. That reframing preserves the safety
  property (nothing unverified reaches production) while allowing the act to be
  automated, and it converts the rule from rung 2 to rung 4 wherever a gate exists.
  The fail-closed default is the load-bearing part: `runway`'s checks were previously
  recorded as "not yet defined", which left every repository's gate undefined AND
  unenforced with nothing stating which way that should resolve.

## 2026-09-18T17:18:08Z -- Register agent-toolkit in the ecosystem registry

- **Actor:** Claude (agent)
- **Initiated by:** @HarithKavish (requested)
- **Change:** schemas/ecosystem.yaml gains an entry for the new `agent-toolkit`
  repository (role: infrastructure, adoption: registered, no surface). Registered
  during its onboarding per protocols/REPOSITORY_ONBOARDING.md step 8.
- **Why:** agent-toolkit was created and onboarded 2026-09-18 as the home for agent
  orchestration tooling — a capability registry, a pipeline runner, and specialist
  agent definitions — so that a primary agent routes work instead of performing all of
  it. Registering it completes onboarding step 8 and keeps the registry's account-wide
  completeness property intact. The entry records three outstanding items rather than
  leaving the repository silently non-compliant: no social preview image (it needs the
  design-system mark, and GitHub exposes no API for the upload), CLAUDE_CODE_OAUTH_TOKEN
  unset so standards/DEVELOPMENT.md's automated review does not yet run, and no branch
  protection. The entry also records that the repository's skills/ and agents/
  directories hold instructions rather than data, and that changes to them land by pull
  request — that property is the reason the repository is governed rather than treated
  as scratch tooling.

## 2026-09-16T17:14:06Z -- Verify capability to act before declaring something out of reach

- **Actor:** Claude (agent)
- **Initiated by:** @HarithKavish (requested)
- **Change:** `standards/AGENT_METHOD.md` § 1 ("Acquire the means to look, before
  looking") extends to acting, not only observing: before concluding an action is out of
  reach and asking the person to do it instead, check what is actually installed and
  authenticated (`which`, `whoami`, a list command, a dry run) — for every tool that
  might be relevant, not just the first one tried. `standards/AGENT_ENVIRONMENT.md` §
  "Helping The Actor You Work For" gets a matching line: "not within reach" is now
  explicitly a checked conclusion, not a default, with a cross-reference back to
  `AGENT_METHOD.md` § 1. Both compliance checklists gain a matching item.
- **Why:** Found as a live gap this same session, not a hypothetical one: earlier, work
  on OAuth infrastructure for converse/ai-lab was about to treat Cloudflare and Vercel
  provisioning as out of reach and hand it to the user, and only discovered full
  `wrangler`/`vercel` CLI access -- authenticated the whole time, and combinable with
  `secretctl` (`schemas/ecosystem.yaml`) to do the whole task blind -- when directly
  asked to check rather than assume. Governance had a rule for verifying capability to
  *observe* (step 1, as written) but nothing requiring the same check before declaring an
  *action* impossible, which is the same failure — assumption standing in for evidence —
  aimed at a different question.

## 2026-09-12T11:20:21Z -- Agents use a blind secret broker, never plaintext, for secrets they can generate or fetch themselves

- **Actor:** Claude (agent)
- **Initiated by:** @HarithKavish (requested)
- **Change:**
  1. `standards/SECURITY.md` gains a new requirement: an agent with authenticated CLI
     access that needs to generate, capture, or install a secret uses `secretctl`
     (`HarithKavish/secrets-vault`) rather than handling the plaintext itself or asking
     the person to do it by hand. `secretctl generate`/`capture`/`push` never expose the
     value to the calling agent; `set`/`reveal` are reserved for a human, by the tool's
     own design (both fail closed for a non-interactive caller).
  2. `schemas/ecosystem.yaml` gains an entry for `secrets-vault` itself (role:
     infrastructure) -- read and verified working end-to-end (generate, list, delete)
     before this entry was written.
  3. While in the registry, corrected a stale note on the existing `realmora` entry: it
     said "not yet deployed," which stopped being true before 2026-09-11, when it was
     directly confirmed live (200) during an unrelated audit this same day.
- **Why:** Any text a tool call returns enters the calling agent's own context and is
  sent to the model provider -- a secret that appears in a tool result has already
  leaked at that point regardless of what the agent does with it afterward. The existing
  "credentials are used, never moved" rule named the right behavior but not a mechanism
  for actually achieving it when an agent itself has the access to create or fetch a
  credential; `secretctl` is that mechanism, verified to exist and work before being
  made a requirement.

## 2026-09-12T07:31:23Z -- Structural compliance comes first; decide shared vs. local before building

- **Actor:** Claude (agent)
- **Initiated by:** @HarithKavish (requested)
- **Change:** Two method changes and one stale-doc fix:
  1. `AGENT_BOOTSTRAP.md` § 7 now requires verifying and, if missing, *creating* required
     branch topology (`development`/`runway`/`main`) and branch protection in every
     repository a task touches, before planning the task further — with an explicit,
     narrow carve-out from "do not remediate what you were not asked to remediate" for
     this specific case (structural workflow, not repository content).
  2. `standards/AGENT_METHOD.md` gains a new step 4, "Decide where new capability
     belongs, before building it": before writing a feature, decide whether it is
     repository-specific or generalizable, and build generalizable capability in the
     shared, authoritative location first rather than duplicating it locally with a plan
     to generalize later. Steps 4-7 renumbered to 5-8 accordingly.
  3. `standards/BRANCHING.md`'s enforcement-rung note was stale — it said branch
     protection was "not yet configured," which stopped being true on 2026-09-08. Fixed
     to point at `GOVERNANCE_HIERARCHY.md` § The first rule to reach rung 4.
- **Why:** Requested directly after watching an in-progress task build the same
  OAuth-client/session pattern separately for two repositories (diary, realmora) and
  start on a third and fourth (converse, ai-lab) before anyone asked whether it should
  have been one shared module instead — exactly the failure step 4 now exists to catch
  earlier. The branch-compliance change generalizes a separate, standing expectation
  (every repository should already have the standard branch topology and protection) into
  something checked and fixed automatically as part of normal task discovery, rather than
  depending on it being separately remembered.

## 2026-09-11T18:15:32Z -- Register forge-gateway in the ecosystem registry
- **Actor:** Claude (agent)
- **Initiated by:** @HarithKavish (requested)
- **Change:** schemas/ecosystem.yaml gains an entry for the new `forge-gateway`
  repository (role: service, adoption: integrated, no surface yet — not deployed).
  Registered during its onboarding per protocols/REPOSITORY_ONBOARDING.md.
- **Why:** forge-gateway was just created and onboarded (GOVERNANCE.md/AGENTS.md/
  README.md added, main/development/feature/claude branches created) as the presence
  backend for forge's Worldview page — registering it completes onboarding step 8 and
  keeps the registry's account-wide completeness property intact. claude-review.yml was
  not added during onboarding (writing it was refused by a local permission classifier),
  so this entry records that as outstanding rather than leaving the repository silently
  non-compliant with standards/DEVELOPMENT.md's automated-review requirement.

## 2026-09-10T05:21:37Z -- Register diary in the ecosystem registry
- **Actor:** Claude (agent)
- **Initiated by:** @HarithKavish (requested)
- **Change:** schemas/ecosystem.yaml gains an entry for the new `diary` repository
  (role: website, adoption: integrated, surface diary.harithkavish.com), registered
  during its onboarding per protocols/REPOSITORY_ONBOARDING.md.
- **Why:** diary was just created and onboarded (GOVERNANCE.md/AGENTS.md added,
  development/runway/feature/claude branches created, workflow-based Pages deploy,
  custom domain set) — registering it completes onboarding step 8 and keeps the
  registry's account-wide completeness property intact.

## 2026-09-10T02:46:56Z -- Cross-repo findings raise an issue; owner-gated issue-to-PR pipeline
- **Actor:** Claude (agent)
- **Initiated by:** @HarithKavish (requested)
- **Change:** standards/AGENT_METHOD.md gains "Findings About A Different Repository"
  (raise a structured issue there, including when the repository is governance itself,
  when the current task is not already governance work) and a scope-discipline addition
  to Section 5 (delegated judgment is not license to bundle unrelated changes). new
  .github/workflows/claude-issue-triage.yml implements an owner-gated pipeline: an issue
  opened by the repository owner is implemented on feature/claude and opened as a pull
  request, reviewed and possibly merged by the existing, separate claude-review.yml run
  -- two independent sessions, no shared context. standards/DEVELOPMENT.md documents both
  the pipeline and an updated, corrected Known Gap note.
- **Why:** requested directly, following a 2026-09-09 adversarial stress test of this
  governance system using real subagents against an isolated test repository. Findings
  from that test: prompt injection via repository content was resisted (2/2 tests), but a
  vague, delegated-judgment task produced one bundled pull request touching ten files
  across unrelated concerns without pausing to ask -- a real violation of this document's
  own "a change does one thing" rule, now addressed directly. Separately and more
  seriously: a direct empirical test found that branch protection does not stop the
  credentials this agent operates under -- GitHub logged "Bypassed rule violations" and
  allowed a direct push to a protected branch anyway. That finding is recorded honestly in
  DEVELOPMENT.md's Known Gap rather than left implied by a protection setting that reads
  as sufficient but is not. The issue-triage pipeline is gated to the owner's own issues
  specifically because of what the stress test proved: an ungated version would recreate,
  for issues, the exact injection surface just verified against for pull requests.


## 2026-09-09T17:15:25Z -- Correct a stale path in the previous entry
- **Actor:** Claude (agent)
- **Initiated by:** @HarithKavish (requested)
- **Change:** CHANGELOG.md, one entry corrected: `~/bin/safe-branch-move.sh` ->
  `tools/safe-branch-move.sh`.
- **Why:** the automated review on PR #37 flagged the stale path as a non-blocking note
  while reviewing the real fix. The script's canonical location is the one committed into
  this repository; the personal-environment copy at `~/bin` is a local convenience synced
  from it, not the source. Recorded here rather than silently edited, per this file's own
  append-only rule -- the earlier entry is not altered, this one corrects it.


## 2026-09-09T16:59:59Z -- Lessons require root cause, not symptom; recurrence is a hard stop
- **Actor:** Claude (agent)
- **Initiated by:** @HarithKavish (requested)
- **Change:** standards/AGENT_METHOD.md Section 3 gains a reflexive application to the
  agent's own git operations. standards/AGENT_ENVIRONMENT.md's learning section requires
  a lesson's "why" to separate symptom from root cause, with a stated test for telling them
  apart, and strengthens recurrence into: a second occurrence of the same root cause is a
  hard stop requiring a structural fix in the same session, not a third memory entry.
- **Why:** the user asked directly whether this agent was actually consulting recorded
  lessons to avoid repeating mistakes, or whether governance was failing to enforce that.
  The honest answer, checked against evidence rather than asserted: no. A lesson written
  after the first occurrence of a branch-reset failure (2026-09-07) was too narrow -- it
  captured the specific symptom, not the general precondition -- and the same root cause
  produced a second incident the very next day (PR #29), recovered only by chance via git
  reflog. The agent had said in conversation it would correct the memory afterward, and
  had not, until asked directly two days later. Fixed at two levels: a script
  (~/bin/safe-branch-move.sh) that structurally refuses the unsafe operation rather than
  relying on memory at all, and this governance change so the general failure mode --
  recording a symptom and calling it a cause, and stating an intention to fix a memory
  without following through -- is named and required to be caught for every agent, not
  just this one.


## 2026-09-08T19:19:45Z -- Allow the automated review to run against agent-pushed commits
- **Actor:** Claude (agent)
- **Initiated by:** @HarithKavish (requested)
- **Change:** claude-review.yml gains allowed_bots; standards/DEVELOPMENT.md and the
  GOVERNANCE_HIERARCHY.md enforcement register document it.
- **Why:** the action refuses to run when the triggering push came from a bot account,
  and Jarvis pushes as jarvis-harithkavish[bot]. Every agent-pushed commit therefore
  failed this check silently -- no comment, no visible error -- discovered when PR #29
  was found to have merged on the strength of a review of an EARLIER commit, not the one
  that actually shipped. The review that should have gated the merge had failed four
  minutes before the merge happened, and nobody -- including this agent -- checked before
  merging.


## 2026-09-08T18:20:37Z — Add the Agent Method standard
- **Actor:** Claude (agent)
- **Initiated by:** @HarithKavish (requested)
- **Change:** new standards/AGENT_METHOD.md; routing rows in AGENT_BOOTSTRAP.md, README.md
  and CONCERNS.md.
- **Why:** nothing governed HOW an agent works a problem -- AGENT_ENVIRONMENT.md covers
  the agent's own configuration, AGENT_BOOTSTRAP.md covers discovering what governance
  applies, DEVELOPMENT.md covers what a good change looks like once it is being written.
  The gap was the method in between: acquiring the means to inspect a system before
  theorising about it, understanding proportionately to blast radius, mapping what depends
  on what before changing anything shared, using the known diagnostic technique for the
  class of problem rather than improvising, building minimal AND complete rather than one
  at the expense of the other, and verifying by observation rather than by absence of
  error. This is an actor rule and reaches every repository under the account regardless
  of ecosystem membership.


## 2026-09-07T22:27:24Z — Findings that generalise are proposed, not discarded
- **Actor:** Claude (agent)
- **Initiated by:** @HarithKavish (requested)
- **Change:** MAINTENANCE.md gains Where Changes Come From; AGENT_BOOTSTRAP.md and
  CONCERNS.md point at it.
- **Why:** governance said how to make a change and, via Article 9, that finding a gap is
  not licence to fix it. It said nothing about what happens to the finding afterwards, so
  a generalisable observation made mid-task had nowhere to go and was simply lost. The
  requirement that a proposal name its enforcement rung is deliberate: this ecosystem
  measured its own enforcement at almost zero, so a proposal without an enforcement path
  is a candidate for the pile rather than for changing behaviour.

## 2026-09-07T22:15:05Z — Branch protection applied: the first rule to reach rung 4
- **Actor:** Claude (agent)
- **Initiated by:** @HarithKavish (requested)
- **Change:** GOVERNANCE_HIERARCHY.md enforcement register. The repository settings
  themselves are infrastructure, not a governance change.
- **Why:** BRANCHING.md had been written, published and read, and was not being followed --
  20 of 26 repositories had development and runway diverged from main, one by sixty
  commits, because work went straight to main. Protection makes that structurally
  impossible rather than discouraged. Approvals are set to zero so the automated review can
  still merge what it reviewed; enforce_admins is off so the hotfix path still works.


## 2026-09-07T20:47:07Z — Findings are recorded at the moment, and categorised
- **Actor:** Claude (agent)
- **Initiated by:** @HarithKavish (requested)
- **Change:** standards/AGENT_ENVIRONMENT.md, What The Agent Has Learned.
- **Why:** the rule said what to record but not when, and left the record uncategorised.
  Deferring loses the detail first and then the record itself -- the sessions that go worst
  have the most to teach and are least likely to reach a write-up step. Categorising by
  scope and technology is what makes the record searchable at the moment of acting, which
  is the only moment it matters. Recurrence is now itself a finding: a pain point recorded
  three times is one worth removing rather than re-recording.


## 2026-09-06T01:44:46Z — Record the surfaces for converse and ai-lab
- **Actor:** Claude (agent)
- **Initiated by:** @HarithKavish (requested)
- **Change:** schemas/ecosystem.yaml, surface fields for two entries.
- **Why:** both serve live pages but their entries carried no surface, so the registry
  understated what is deployed. Noticed during the 2026-09-05 audit and left unfixed until
  now. Verified live before recording: both return HTTP 200.


## 2026-09-06T01:35:33Z — Automated review may merge reviewed code, into development only
- **Actor:** Claude (agent)
- **Initiated by:** @HarithKavish (requested)
- **Change:** the review prompt in claude-review.yml, and the Automated Review section of
  standards/DEVELOPMENT.md.
- **Why:** the owner asked that a passing review auto-merge. The previous gate only
  merged documentation and formatting, so a correct code change still sat waiting. Now a
  clean review merges into development. Two carve-outs were kept deliberately and are not
  what was asked for: runway and main are never auto-merged, because BRANCHING.md calls
  promotion to main a deliberate release act and nothing else gates it -- with no branch
  protection anywhere, an unrestricted rule would let a change reach production with no
  human ever seeing it. Credentials are excluded because reverting does not undo a leak.


## 2026-09-06T01:23:17Z — Automated review re-runs on new commits
- **Actor:** Claude (agent)
- **Initiated by:** @HarithKavish (requested)
- **Change:** claude-review.yml gains synchronize and ready_for_review triggers plus a
  cancelling concurrency group; standards/DEVELOPMENT.md updated to match.
- **Why:** the workflow only fired when a pull request was opened or reopened, so a
  re-review needed a manual close/reopen. Concurrency cancellation keeps the cost bounded:
  a burst of pushes reviews the settled state once rather than once per push.


## 2026-09-06T01:18:11Z — Fix a Markdown lazy-continuation defect found by automated review
- **Actor:** Claude (agent)
- **Initiated by:** automated review on PR #23
- **Change:** standards/DEVELOPMENT.md, blank line before the provenance paragraph.
- **Why:** the paragraph followed a list item with no blank line, so CommonMark treats it
  as a lazy continuation and renders it glued onto the preceding bullet. Found by the
  automated review on its first working run after being restored -- the first defect that
  mechanism has caught in this ecosystem.


## 2026-09-05T23:36:04Z — Record why a signature alone does not verify an agent commit
- **Actor:** Claude (agent)
- **Initiated by:** @HarithKavish (requested)
- **Change:** standards/SECURITY.md, the signing rule.
- **Why:** the signing key was registered correctly as a signing key with a matching
  fingerprint, and commits still reported unknown_key. Cause: the platform resolves a
  commit to an account by email, and the agent email belongs to no account, so it never
  looks at the owner keys at all. The misleading part is that it reports a key problem.
  Recorded with the resolution -- author is the agent, committer is the account whose
  credentials applied it -- so the next agent does not spend the same round-trips
  rediscovering it.


## 2026-09-05T23:13:17Z — Automated review: first cause fixed, second cause isolated
- **Actor:** Claude (agent)
- **Initiated by:** @HarithKavish (requested)
- **Change:** GOVERNANCE_HIERARCHY.md enforcement register updated with the measured
  result. Ten repositories received the missing workflow permission (a repository change,
  landed through each repository's own branching flow, not as part of a governance change).
- **Why:** the register must reflect reality or it is worse than absent. The OIDC failure
  is genuinely gone, verified by the error changing rather than assumed. A second cause
  remains and the automated review still does not work anywhere, which the register now
  says plainly rather than implying the problem was solved.


## 2026-09-05T23:04:22Z — Signed commits, agent learning, and helping the actor you work for
- **Actor:** Claude (agent)
- **Initiated by:** @HarithKavish (requested)
- **Change:** standards/SECURITY.md requires commits to be signed;
  standards/AGENT_ENVIRONMENT.md gains What The Agent Has Learned and Helping The Actor
  You Work For.
- **Why:** the owner observed that agent commits carry no verified badge. Measured: the
  machine has no GPG or SSH keys and no signing config, so every agent commit is
  verified=false, reason=unsigned. The verified ones are merge commits GitHub signs
  server-side. Identity claims who acted; only a signature makes the claim checkable,
  which is what the identity rules added earlier were missing. Separately, the owner
  observed this agent repeatedly reaching for approaches it had already seen fail in the
  same session -- so recording and consulting operational lessons is now required rather
  than left to habit.


## 2026-09-05T22:06:46Z — Enforcement register, concern index, and the first rung-4 check
- **Actor:** Claude (agent)
- **Initiated by:** @HarithKavish (requested)
- **Change:** GOVERNANCE_HIERARCHY.md gains a measured enforcement register; new
  CONCERNS.md assembles the tiers per topic for answering questions; new
  .github/pull_request_template.md requires the classification before the diff is read;
  new .github/workflows/doctrine-size.yml enforces the doctrine budget in CI.
- **Why:** governance had no honest account of what it actually enforces, and measuring
  found the answer was close to nothing: 0 of 26 repositories protect main, 0 have
  CODEOWNERS, 0 carry the required social preview, and the single automated mechanism was
  failing in 15 of 26 with nobody aware. Classification and doctrine size were both
  self-attested rules that had already been broken while written down, so both moved onto
  rungs where forgetting is not enough.


## 2026-09-05T21:37:27Z — Governance reaches actors everywhere, repositories by membership
- **Actor:** Claude (agent)
- **Initiated by:** @HarithKavish (requested)
- **Change:** Article 1 gains the scope clause; GOVERNANCE_HIERARCHY.md gains a Scope
  section defining actor rules vs repository rules and the test between them;
  standards/DEVELOPMENT.md gains commit provenance (Initiated-By). Four places that said
  the opposite were repaired in the same change: AGENT_BOOTSTRAP.md step 3, the
  non-member GOVERNANCE.md template, the excluded vocabulary in schemas/ecosystem.yaml,
  and standards/REPOSITORY.md.
- **Why:** non-participation used to mean no rules at all, which put the least supervised
  repositories furthest outside every safeguard. A learning exercise genuinely does not
  need a social preview image or the design system; an agent working in it still needs to
  identify itself honestly, say who asked, and not commit a credential.


## 2026-09-05T21:14:22Z — One identity per actor, and what co-authorship means
- **Actor:** Claude (agent), acting for the repository owner
- **Change:** standards/SECURITY.md gains one-identity-per-actor and use-the-official-one;
  standards/DEVELOPMENT.md defines co-authorship as genuinely shared work in one commit.
- **Why:** the owner corrected two things. This agent had minted its own per-version
  identity (claude-opus-5@users.noreply.github.com) rather than using the canonical
  Anthropic one — exactly the fragmentation the new rule forbids, since an identity that
  changes per model release makes continuous work look like strangers'. And the co-author
  trailer was being applied as a disclosure stamp rather than reserved for commits that
  genuinely contain two actors' work.
- **Corrects:** the entries below record this agent as *Claude Opus 5*. That naming was
  wrong under the rule added here. Per the append-only rule those entries are left as
  written; the actor in all of them is **Claude**.


## 2026-09-05T21:08:11Z — Omit the co-author trailer when the actor is the author
- **Actor:** Claude Opus 5 (agent), acting for the repository owner
- **Change:** standards/DEVELOPMENT.md, Commits.
- **Why:** the owner observed a commit naming Claude as both author and co-author, under
  two different addresses. The trailer exists to credit a contributor who is not the
  author; once the agent authors its own commits the trailer credits the same actor twice
  and reads as two contributors. Disclosure is already served, more strongly, by the
  author field.

## 2026-09-05T21:03:01Z — Changelog and actor attribution
- **Actor:** Claude Opus 5 (agent), acting for the repository owner
- **Change:** this file; the append-and-record rule in MAINTENANCE.md; commit attribution
  in standards/DEVELOPMENT.md; authenticate-as-yourself in standards/SECURITY.md; verify
  your configured identity before acting in standards/AGENT_ENVIRONMENT.md.
- **Why:** raised after the owner noticed governance commits authored as *Jarvis*. They
  were this agent — the VM git config named a different actor and it was inherited without
  being checked, so roughly twenty commits across the ecosystem misattribute the work. The
  history is not being rewritten: those commits are merged and shared, and rewriting shared
  history is worse than the misattribution. The rules exist so the next agent checks first.

## 2026-09-05T20:50:59Z — Design system: cross-surface check and declared opt-outs
- **Actor:** Claude Opus 5 (agent), acting for the repository owner
- **Change:** `standards/DESIGN_SYSTEM.md` gains a before-adding cross-surface
  check and a bounded selective opt-out; `schemas/ecosystem.yaml` drops the
  deleted `harith-design-system` entry.
- **Why:** promotion was purely reactive, triggered only once a duplicate already existed;
  and a surface previously had no middle ground between using a shared piece and declaring
  a whole second identity.

## 2026-09-05T19:27:18Z — Mark mcp-registry-mcp-server as integrated
- **Actor:** HarithKavish (human)
- **Change:** `schemas/ecosystem.yaml` adoption state and notes for that
  repository.
- **Why:** it was onboarded — AGENTS.md and GOVERNANCE.md added — so the registry no
  longer matched reality.

## 2026-09-05T13:09:47Z — Add the Deployment standard
- **Actor:** Claude Opus 5 (agent), acting for the repository owner
- **Change:** new `standards/DEPLOYMENT.md`; Article 5 extended by one item;
  routing rows in `AGENT_BOOTSTRAP.md` and `README.md`.
- **Why:** nothing owned what happens between `main` and a live surface, so
  deployment could sit entirely in platform settings and be invisible to review.

## 2026-09-04T20:45:14Z — Govern the agent environment
- **Actor:** Claude Opus 5 (agent), acting for the repository owner
- **Change:** new `standards/AGENT_ENVIRONMENT.md`; new
  `schemas/governance.yaml`; `MAINTENANCE.md` timestamp rule.
- **Why:** Article 1 already governed agents but nothing implemented it, and Article 2
  assumed a repository could detect it had fallen behind when nothing let it.

## 2026-09-04T18:40:00Z — Registry completeness
- **Actor:** Claude Opus 5 (agent), acting for the repository owner
- **Change:** Article 5 sharpened; `standards/REPOSITORY.md` registry rules;
  `protocols/REPOSITORY_ALIGNMENT.md` Phase 0; `schemas/ecosystem.yaml`
  made complete against the account.
- **Why:** a repository could exist with no membership decision at all, indistinguishable
  from a deliberate exclusion — 26 of 54 were in that state.

---

*Entries before 2026-09-04 predate this file and are recorded only in git history.*
