// Run: node --test test.mjs
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { judgeChecks, judgeVerdict } from './github.mjs';
import { judgeOrigin, judgeResults } from './may-publish.mjs';
import { judgeMerge } from './merge.mjs';
import { addressOf, verify } from './verify-live.mjs';

const T0 = '2026-01-01T10:00:00Z', T1 = '2026-01-01T11:00:00Z', T2 = '2026-01-01T12:00:00Z';
const run = (id, name, conclusion, started_at = T1, status = 'completed') => ({ id, name, conclusion, started_at, status });

test('the newest run of a check counts, and only runs from this pull request', () => {
  const runs = [run(1, 'gate', 'failure'), run(3, 'gate', 'success'), run(2, 'gate', 'cancelled'), run(4, 'checks / result', 'success', T0)];
  assert.deepEqual(judgeChecks(runs, ['gate', 'checks / result'], T1), { gate: 'success', 'checks / result': 'missing' });
  assert.equal(judgeChecks([run(1, 'gate', 'success'), run(2, 'gate', null, T1, 'in_progress')], ['gate'], T1).gate, 'running');
});

test('only the reviewer gives a verdict, and only after the commit', () => {
  const say = (login, body, created_at = T2) => ({ user: { login }, body, created_at });
  assert.equal(judgeVerdict([say('someone', 'VERDICT: PASS')], T1), null);
  assert.equal(judgeVerdict([say('claude[bot]', 'VERDICT: PASS', T0)], T1), null);
  assert.equal(judgeVerdict([say('claude[bot]', '**VERDICT: PASS**'), say('claude[bot]', 'VERDICT: HOLD\nwhy')], T1), 'HOLD');
});

test('a release must be the approver\'s merge of exactly the checked files', () => {
  const ok = { pr: { number: 1, merge_commit_sha: 's', merged_by: { login: 'owner' } }, sha: 's', tree: 't', headTree: 't', approver: 'owner' };
  assert.equal(judgeOrigin(ok), null);
  assert.match(judgeOrigin({ ...ok, pr: undefined }), /did not come from/);
  assert.match(judgeOrigin({ ...ok, pr: { ...ok.pr, merged_by: { login: 'claude[bot]' } } }), /Only owner approves/);
  assert.match(judgeOrigin({ ...ok, tree: 'other' }), /differ/);
  assert.match(judgeOrigin({ ...ok, sha: 'x' }), /not merged as this commit/);
});

test('failed checks refuse, unfinished ones wait, and a HOLD the owner merged is allowed', () => {
  assert.deepEqual(judgeResults({ a: 'success', gate: 'success' }), { allow: true });
  assert.ok(judgeResults({ a: 'failure', gate: 'running' }).refuse);
  assert.ok(judgeResults({ a: 'skipped', gate: 'success' }).refuse);
  assert.ok(judgeResults({ a: 'missing', gate: 'success' }).wait);
  assert.ok(judgeResults({ a: 'success', gate: 'failure' }, 'FAIL').refuse);
  assert.ok(judgeResults({ a: 'success', gate: 'failure' }, null).refuse);
  assert.ok(judgeResults({ a: 'success', gate: 'failure' }, 'HOLD').allow);
  assert.ok(judgeResults({ a: 'failure', gate: 'failure' }, 'HOLD').refuse);
});

test('nothing merges into main by itself, or before every check has passed', () => {
  const pr = (base, head = 'feature/x', more = {}) => ({ base: { ref: base, repo: { full_name: 'o/r' } }, head: { ref: head, repo: { full_name: 'o/r' } }, ...more });
  const green = { gate: 'success', 'checks / result': 'success' };
  assert.equal(judgeMerge(pr('development'), green, 'PASS').method, 'squash');
  assert.equal(judgeMerge(pr('development', 'sync/main'), green, 'PASS').method, 'merge');
  assert.equal(judgeMerge(pr('runway', 'development'), green, 'PASS').method, 'merge');
  assert.ok(judgeMerge(pr('main', 'runway'), green, 'PASS').leave);
  // The gate can be green without a PASS: it lets the owner's workflow changes through unread.
  for (const verdict of ['HOLD', 'FAIL', null]) assert.match(judgeMerge(pr('development'), green, verdict).leave, /not PASS/);
  assert.ok(judgeMerge(pr('development'), { ...green, gate: 'running' }, 'PASS').leave);
  assert.ok(judgeMerge(pr('development', 'feature/x', { draft: true }), green, 'PASS').leave);
  const fork = pr('development');
  fork.head.repo = { full_name: 'x/r' };
  assert.ok(judgeMerge(fork, green, 'PASS').leave);
});

test('files are looked for where Cloudflare Pages serves them', () => {
  assert.equal(addressOf('index.html'), '/');
  assert.equal(addressOf('contact/index.html'), '/contact/');
  assert.equal(addressOf('contact.html'), '/contact');
  assert.equal(addressOf('assets\\a b.png'), '/assets/a%20b.png');
});

test('a good site passes, and each kind of fault is reported', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'site-'));
  await mkdir(join(dir, 'contact'));
  const page = (title) => `<!doctype html><title>${title}</title>`;
  const files = { '/': page('Home'), '/contact/': page('Contact'), '/style.css': 'a{}', '/release.txt': 'r1\n' };
  await writeFile(join(dir, 'index.html'), files['/']);
  await writeFile(join(dir, 'contact/index.html'), files['/contact/']);
  await writeFile(join(dir, 'style.css'), files['/style.css']);
  await writeFile(join(dir, '_headers'), 'not served');
  let live = files, softNotFound = false;
  const server = createServer((req, res) => {
    const path = req.url.split('?')[0];
    if (path === '/old') return res.writeHead(301, { location: '/' }).end();
    if (path === '/temporary') return res.writeHead(302, { location: '/' }).end();
    if (path in live) return res.end(live[path]);
    res.writeHead(softNotFound ? 200 : 404).end('none');
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  t.after(() => server.close());
  const origin = `http://127.0.0.1:${server.address().port}`;
  const look = (more) => verify({ dir, origin, release: 'r1', waitMs: 0, pauseMs: 1, ...more });

  assert.deepEqual(await look({ redirects: [`${origin}/old`] }), []);
  live = { ...files, '/contact/': page('Wrong'), '/style.css': 'b{}' };
  softNotFound = true;
  const found = (await look({ redirects: [`${origin}/temporary`] })).join('\n');
  for (const part of [/title "Wrong"/, /style.css is not the published file/, /unknown address gave 200/i, /gave 302/]) assert.match(found, part);
  const { '/contact/': _, ...gone } = files;
  live = gone;
  softNotFound = false;
  assert.match((await look()).join(), /contact\/ gave 404/);
  assert.match((await look({ release: 'r2' })).join(), /does not serve release r2/);
});
