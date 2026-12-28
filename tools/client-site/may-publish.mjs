// Decides whether the commit now on main may be published. Exit 0 yes, 1 no.
//
// GitHub's free plan cannot protect a branch of a private repository, so nothing there stops
// a merge or a direct push that skipped the checks. This does: such a commit can reach main,
// but it never reaches visitors.
//
// Environment: GH_TOKEN, REPO (owner/name), SHA, APPROVER (a GitHub login),
//              REQUIRED (comma-separated check names), WAIT_MINUTES (default 10)

import { pathToFileURL } from 'node:url';
import { checksOf, github, verdictOf } from './github.mjs';

// Everything but the checks, which may still be running.
export function judgeOrigin({ pr, sha, tree, headTree, approver }) {
  if (!pr) return 'This commit did not come from a merged pull request into main.';
  if (pr.merge_commit_sha !== sha) return `Pull request #${pr.number} was not merged as this commit.`;
  if (pr.merged_by?.login !== approver) {
    return `Pull request #${pr.number} was merged by ${pr.merged_by?.login ?? 'nobody'}. Only ${approver} approves a release, by merging it.`;
  }
  if (tree !== headTree) {
    return `The files on main differ from the files checked in pull request #${pr.number}, because main had changes of its own. Bring main into the branch, and open the release again.`;
  }
  return null;
}

// Returns { wait } while something is running, { refuse } or { allow }.
export function judgeResults(checks, verdict) {
  const waiting = Object.entries(checks).filter(([, c]) => c === 'running' || c === 'missing');
  const bad = Object.entries(checks).filter(([name, c]) => {
    if (c === 'success' || c === 'running' || c === 'missing') return false;
    // The gate stops at HOLD because the owner has to decide. Merging it was that decision.
    return !(name === 'gate' && c === 'failure' && verdict === 'HOLD');
  });
  if (bad.length) return { refuse: `Did not pass: ${bad.map(([n, c]) => `${n} (${c})`).join(', ')}.` };
  if (waiting.length) return { wait: waiting.map(([n, c]) => `${n} (${c})`).join(', ') };
  return { allow: true };
}

async function main() {
  const { REPO, SHA, APPROVER } = process.env;
  const required = (process.env.REQUIRED || 'checks / result,gate').split(',').map((s) => s.trim());
  const deadline = Date.now() + Number(process.env.WAIT_MINUTES || 10) * 60_000;

  const pulls = await github(`repos/${REPO}/commits/${SHA}/pulls`);
  const found = pulls.find((p) => p.base.ref === 'main' && p.merged_at && p.merge_commit_sha === SHA);
  const pr = found && (await github(`repos/${REPO}/pulls/${found.number}`));
  const [commit, head] = pr
    ? await Promise.all([github(`repos/${REPO}/git/commits/${SHA}`), github(`repos/${REPO}/git/commits/${pr.head.sha}`)])
    : [];

  const problem = judgeOrigin({ pr, sha: SHA, tree: commit?.tree.sha, headTree: head?.tree.sha, approver: APPROVER });
  if (problem) return refuse(problem);

  for (;;) {
    const checks = await checksOf(REPO, pr.head.sha, required, pr.created_at);
    const verdict = checks.gate === 'failure' ? await verdictOf(REPO, pr.number, head.committer.date) : null;
    const result = judgeResults(checks, verdict);
    if (result.refuse) return refuse(`Pull request #${pr.number}. ${result.refuse}`);
    if (result.allow) {
      console.log(`May publish: pull request #${pr.number}, merged by ${APPROVER}, passed ${required.join(', ')}.`);
      return;
    }
    if (Date.now() > deadline) return refuse(`Pull request #${pr.number}. Still not finished: ${result.wait}.`);
    console.log(`Waiting for ${result.wait}`);
    await new Promise((r) => setTimeout(r, 15_000));
  }
}

function refuse(why) {
  console.log(`::error title=Not published::${why} The live site is unchanged.`);
  process.exitCode = 1;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main();
