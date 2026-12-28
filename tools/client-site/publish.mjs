// Publishes a built site to Cloudflare Pages, checks the live site, and puts the previous
// version back if the check fails.
//
// Environment: CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID
//              PROJECT    the Pages project
//              DIR        the built site
//              ORIGIN     the address to check, e.g. https://example.com; for a preview, the
//                         preview's own address, https://<branch>.<project>.pages.dev
//              RELEASE    an id for this release, normally the commit
//              BRANCH     "main" publishes for real; any other name makes a preview
//              REDIRECTS  space-separated addresses that must redirect to ORIGIN

import { execFileSync } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { RELEASE_FILE, verify } from './verify-live.mjs';

const { PROJECT, DIR, ORIGIN, RELEASE, BRANCH = 'main', REDIRECTS = '' } = process.env;
const WRANGLER = 'wrangler@4.171.0';
const production = BRANCH === 'main';
for (const [name, value] of Object.entries({ PROJECT, DIR, ORIGIN, RELEASE })) if (!value) throw new Error(`${name} is not set`);

async function cloudflare(path, method = 'GET') {
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${process.env.CLOUDFLARE_ACCOUNT_ID}/pages/projects/${PROJECT}${path}`, {
    method,
    headers: { authorization: `Bearer ${process.env.CLOUDFLARE_API_TOKEN}` },
  });
  const body = await res.json();
  if (!body.success) throw new Error(`Cloudflare ${method} ${path}: ${res.status} ${JSON.stringify(body.errors)}`);
  return body.result;
}

const previous = production ? (await cloudflare('')).canonical_deployment?.id : null;
console.log(production ? `Live before this release: ${previous ?? 'nothing'}` : `Preview "${BRANCH}"; the live site is not touched.`);

await writeFile(join(DIR, RELEASE_FILE), RELEASE + '\n');
let problems;
try {
  execFileSync('npx', ['--yes', WRANGLER, 'pages', 'deploy', DIR, '--project-name', PROJECT, '--branch', BRANCH, '--commit-hash', RELEASE, '--commit-dirty=true'], { stdio: 'inherit' });
  problems = await verify({ dir: DIR, origin: ORIGIN, release: RELEASE, redirects: production ? REDIRECTS.split(/\s+/).filter(Boolean) : [] });
} catch (e) {
  problems = [`Publishing stopped: ${e.message}`];
}
if (!problems.length) {
  console.log(`Published ${RELEASE} to ${ORIGIN}.`);
  process.exit(0);
}

problems.slice(0, 20).forEach((p) => console.log(`::error title=Release failed::${p}`));
process.exitCode = 1;
if (production && previous) {
  try {
    await putBack();
  } catch (e) {
    console.log(`::error title=ROLLBACK FAILED::${e.message}. The faulty version may be live. Roll back by hand in Cloudflare to ${previous}.`);
  }
}

async function putBack() {
  const now = (await cloudflare('')).canonical_deployment?.id;
  if (now === previous) {
    console.log('::notice::The new version never went live, so there was nothing to put back.');
  } else {
    await cloudflare(`/deployments/${previous}/rollback`, 'POST');
    const live = (await cloudflare('')).canonical_deployment?.id;
    const home = await fetch(ORIGIN, { signal: AbortSignal.timeout(20_000) }).then((r) => r.status, (e) => e.message);
    console.log(live === previous && home === 200
      ? `::notice title=Rolled back::The previous version is live again (${previous}).`
      : `::error title=ROLLBACK NOT CONFIRMED::Live deployment is ${live}, wanted ${previous}; the home page gave ${home}. Roll back by hand in Cloudflare.`);
  }
}
