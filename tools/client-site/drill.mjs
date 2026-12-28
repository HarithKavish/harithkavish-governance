// Proves the rollback on a throwaway Pages project, never on a real site: publishes a good
// version, then a broken one, and expects the good one to be live again. Deletes the project.
//
// Environment: CLOUDFLARE_API_TOKEN, CLOUDFLARE_ACCOUNT_ID

import { execFileSync, spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const project = `publish-drill-${Date.now().toString(36)}`;
const origin = `https://${project}.pages.dev`;
const root = await mkdtemp(join(tmpdir(), 'drill-'));
const wrangler = (...args) => execFileSync('npx', ['--yes', 'wrangler@4.171.0', 'pages', 'project', ...args], { cwd: root, stdio: 'inherit' });

async function publish(name, broken) {
  const dir = join(root, name);
  await mkdir(join(dir, 'node_modules'), { recursive: true });
  await writeFile(join(dir, 'index.html'), `<!doctype html><title>${name}</title>`);
  await writeFile(join(dir, '404.html'), '<!doctype html><title>Not found</title>');
  // Wrangler never uploads node_modules, so this page is missing from the live site.
  if (broken) await writeFile(join(dir, 'node_modules/lost.html'), '<!doctype html><title>Lost</title>');
  const env = { ...process.env, PROJECT: project, DIR: dir, ORIGIN: origin, RELEASE: name, BRANCH: 'main', REDIRECTS: '' };
  return spawnSync(process.execPath, [join(import.meta.dirname, 'publish.mjs')], { cwd: root, env, stdio: 'inherit' }).status;
}

wrangler('create', project, '--production-branch', 'main');
try {
  const good = await publish('good', false);
  const bad = await publish('bad', true);
  let live;
  for (let i = 0; i < 12 && live !== 'good'; i++) {
    if (i) await new Promise((r) => setTimeout(r, 5000));
    live = (await fetch(`${origin}/release.txt?${Date.now()}`).then((r) => r.text())).trim();
  }
  const passed = good === 0 && bad === 1 && live === 'good';
  console.log(`${passed ? '::notice title=Drill passed::' : '::error title=Drill failed::'}good version exit ${good}, broken version exit ${bad}, live afterwards: ${live.slice(0, 60)}`);
  process.exitCode = passed ? 0 : 1;
} finally {
  wrangler('delete', project, '--yes');
}
