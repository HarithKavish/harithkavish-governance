// Checks a published site against the files it was built from: every page and every file is
// there, pages have the right title, an unknown address gives 404, and duplicate addresses
// redirect to the real one.
//
//   node verify-live.mjs --dir dist --origin https://example.com [--release <id>]
//        [--redirect https://www.example.com/]...

import { createHash } from 'node:crypto';
import { readdir, readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { pathToFileURL } from 'node:url';

export const RELEASE_FILE = 'release.txt';
const NOT_SERVED = new Set(['_headers', '_routes.json', '_redirects', '_worker.js', '404.html', RELEASE_FILE]);
const COMPARE_BYTES_BELOW = 2 * 1024 * 1024;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// The address Cloudflare Pages serves a file at.
export function addressOf(file) {
  const path = file.replaceAll('\\', '/');
  const page = path === 'index.html' ? '' : path.replace(/\/index\.html$/, '/').replace(/\.html$/, '');
  return '/' + page.split('/').map(encodeURIComponent).join('/');
}

export const titleOf = (html) => html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1].replace(/\s+/g, ' ').trim() ?? null;

async function get(url, options = {}) {
  return fetch(url, { signal: AbortSignal.timeout(20_000), headers: { 'cache-control': 'no-cache', 'user-agent': 'site-publish-check' }, ...options });
}

async function checkFile(dir, file, origin) {
  const url = origin + addressOf(file);
  const full = join(dir, file);
  if (file.endsWith('.html')) {
    const res = await get(url);
    const body = await res.text();
    if (res.status !== 200) return `${url} gave ${res.status}`;
    if (new URL(res.url).origin !== origin) return `${url} went to ${res.url}`;
    // A redirect inside the site leads to another page, which has its own title.
    if (res.redirected && new URL(res.url).pathname.replace(/\/$/, '') !== new URL(url).pathname.replace(/\/$/, '')) return null;
    const want = titleOf(await readFile(full, 'utf8'));
    return titleOf(body) === want ? null : `${url} has the title "${titleOf(body)}", not "${want}"`;
  }
  if ((await stat(full)).size >= COMPARE_BYTES_BELOW) {
    const res = await get(url, { method: 'HEAD' });
    return res.status === 200 ? null : `${url} gave ${res.status}`;
  }
  const res = await get(url);
  if (res.status !== 200) return `${url} gave ${res.status}`;
  const hash = (b) => createHash('sha256').update(b).digest('hex');
  return hash(Buffer.from(await res.arrayBuffer())) === hash(await readFile(full)) ? null : `${url} is not the published file`;
}

async function retry(check, pauseMs, times = 3) {
  let problem;
  for (let i = 0; i < times; i++) {
    if (i) await sleep(pauseMs * i);
    problem = await check().catch((e) => e.cause?.message || e.message);
    if (!problem) return null;
  }
  return problem;
}

export async function verify({ dir, origin, release, redirects = [], waitMs = 180_000, pauseMs = 4000 }) {
  origin = origin.replace(/\/$/, '');
  if (release) {
    const deadline = Date.now() + waitMs;
    for (;;) {
      const live = await get(`${origin}/${RELEASE_FILE}?${Date.now()}`)
        .then(async (r) => (r.status === 200 ? (await r.text()).trim() : `status ${r.status}`))
        .catch((e) => e.cause?.message || e.message);
      if (live === release) break;
      if (Date.now() > deadline) return [`${origin} does not serve release ${release} (it answers: ${live.slice(0, 80)})`];
      await sleep(5000);
    }
  }

  const files = (await readdir(dir, { recursive: true, withFileTypes: true }))
    .filter((f) => f.isFile())
    .map((f) => join(f.parentPath, f.name).slice(join(dir).length + 1))
    .filter((f) => !NOT_SERVED.has(f));
  if (!files.some((f) => f.endsWith('.html'))) return [`${dir} has no pages`];

  const problems = [];
  const queue = [...files];
  await Promise.all(Array.from({ length: 16 }, async () => {
    // Ten faults are enough to know the release is bad; putting the old one back matters more.
    while (queue.length && problems.length < 10) {
      const file = queue.shift();
      const problem = await retry(() => checkFile(dir, file, origin), pauseMs);
      if (problem) problems.push(problem);
    }
  }));

  const missing = `${origin}/no-such-page-${Date.now()}`;
  const unknown = await retry(async () => {
    const res = await get(missing);
    return res.status === 404 ? null : `An unknown address gave ${res.status}, not 404`;
  }, pauseMs);
  if (unknown) problems.push(unknown);

  for (const from of redirects) {
    const problem = await retry(async () => {
      const res = await get(from, { redirect: 'manual' });
      const to = res.headers.get('location');
      return [301, 308].includes(res.status) && to && new URL(to, from).origin === origin ? null : `${from} gave ${res.status} to ${to}, not a permanent redirect to ${origin}`;
    }, pauseMs);
    if (problem) problems.push(problem);
  }

  console.log(`Checked ${files.length} files on ${origin}: ${problems.length ? `${problems.length} problem(s)` : 'all good'}.`);
  return problems;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { values } = parseArgs({
    options: { dir: { type: 'string' }, origin: { type: 'string' }, release: { type: 'string' }, redirect: { type: 'string', multiple: true } },
  });
  const problems = await verify({ ...values, redirects: values.redirect });
  problems.forEach((p) => console.log(`::error::${p}`));
  process.exitCode = problems.length ? 1 : 0;
}
