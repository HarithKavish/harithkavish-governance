// Merges a pull request into development or runway once its review and its checks have passed.
// Never merges into main: a person does that, and it is the approval of a release.
//
// The reviewer cannot do this itself. `gh pr merge --auto` waits only for checks the branch
// requires, and an unprotected branch requires none, so it merged before the checks finished.
//
// Environment: GH_TOKEN, REPO, SHA (the pull request's head commit),
//              REQUIRED (comma-separated check names)

import { pathToFileURL } from 'node:url';
import { checksOf, github, verdictOf } from './github.mjs';

// The verdict is asked for here as well as in the gate: the gate passes the owner's own workflow
// changes unread, because he would merge those himself. Here nobody does.
export function judgeMerge(pr, checks, verdict) {
  if (pr.draft) return { leave: 'it is a draft' };
  if (!['development', 'runway'].includes(pr.base.ref)) return { leave: `a person merges into ${pr.base.ref}` };
  if (pr.head.repo?.full_name !== pr.base.repo.full_name) return { leave: 'it comes from a fork' };
  const open = Object.entries(checks).filter(([, c]) => c !== 'success');
  if (open.length) return { leave: open.map(([n, c]) => `${n} is ${c}`).join(', ') };
  if (verdict !== 'PASS') return { leave: `the reviewer's verdict on it is ${verdict ?? 'missing'}, not PASS` };
  // A promotion keeps every commit, so the three branches stay one history.
  const promotion = pr.base.ref === 'runway' || pr.head.ref.startsWith('sync/');
  return { method: promotion ? 'merge' : 'squash' };
}

async function main() {
  const { REPO, SHA } = process.env;
  const required = (process.env.REQUIRED || 'checks / result,gate').split(',').map((s) => s.trim());
  const pulls = await github(`repos/${REPO}/commits/${SHA}/pulls`);
  const head = await github(`repos/${REPO}/git/commits/${SHA}`);
  for (const pr of pulls.filter((p) => p.state === 'open' && p.head.sha === SHA)) {
    const checks = await checksOf(REPO, SHA, required, pr.created_at);
    const verdict = await verdictOf(REPO, pr.number, head.committer.date);
    const { method, leave } = judgeMerge(pr, checks, verdict);
    if (leave) {
      console.log(`#${pr.number} left alone: ${leave}.`);
      continue;
    }
    try {
      await github(`repos/${REPO}/pulls/${pr.number}/merge`, { method: 'PUT', body: { merge_method: method, sha: SHA } });
      console.log(`#${pr.number} merged (${method}) into ${pr.base.ref}.`);
    } catch (e) {
      // 403: GitHub refused the workflow token. 405 and 409: a conflict, or another run of this
      // workflow merged it first.
      if (![403, 405, 409].includes(e.status)) throw e;
      console.log(`::warning::#${pr.number} passed, but GitHub did not let this workflow merge it: ${e.message}`);
    }
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main();
