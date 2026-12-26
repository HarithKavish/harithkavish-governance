// The project's own type check, lint, tests and build, the branch rule, and a look at a static site in real browsers.
// These run the project's code. When one fails, the same step runs on the old version: if that failed too, the pull
// request did not cause it and it does not block.
import fs from 'node:fs';
import path from 'node:path';

const HOSTED = process.env.RUNNER_ENVIRONMENT !== 'self-hosted', LINUX = process.platform === 'linux';
const ALLOWED = { development: /^(feature|hotfix|dependabot|policy)\//, runway: /^development$/, main: /^(runway$|hotfix\/)/ };
const last = s => s.replace(/\x1b\[[0-9;]*m/g, '').trim().split('\n').filter(l => l.trim()).slice(-12).join('\n').slice(-900);

export async function projectChecks(c) {
  const { root, basePath, all, touched, full, layer, baseBranch, headBranch, run, text } = c, out = [];
  const row = (id, name, blocks, state, more = {}) => out.push({ id, name, blocks, private: false, state, ...more });

  const rule = ALLOWED[baseBranch];
  if (rule) row('branch', 'Comes from the right branch', true, rule.test(headBranch) ? 'ok' : 'fail', rule.test(headBranch) ? {} : { fresh: 1, findings: [{ file: '', text: `${headBranch} may not go into ${baseBranch}. Allowed: ${{ development: 'feature/*, hotfix/*, dependabot/*', runway: 'development', main: 'runway, hotfix/*' }[baseBranch]}` }] });

  // One step on the new version, and only when it fails, on the old one.
  async function step(id, name, dir, prepare, list, limit = 900) {
    const start = Date.now(), go = async cwd => { for (const p of prepare) { const r = await run(p[0], p.slice(1), { cwd, limit: 400 }); if (r.code) return { ...r, prepare: true }; } return run(list[0], list.slice(1), { cwd, limit }); };
    const now = await go(path.join(root, dir)), where = dir && dir !== '.' ? ` (${dir})` : '';
    if (!now.code) return row(id, name + where, true, 'ok', { ms: Date.now() - start });
    if (now.code === -1) return row(id, name + where, true, 'na', { why: now.err.slice(0, 120) });
    const old = fs.existsSync(path.join(basePath, dir)) ? await go(path.join(basePath, dir)) : { code: 0 };
    row(id, name + where, true, old.code ? 'old' : 'fail', { ms: Date.now() - start, fresh: old.code ? 0 : 1, why: old.code ? 'fails, but it already failed before this pull request' : undefined, findings: old.code ? [] : [{ file: dir === '.' ? '' : dir, text: `${now.prepare ? 'the packages could not be installed' : list.join(' ')} failed`, detail: last(now.out + '\n' + now.err) }] });
  }
  const homes = (file, inside) => [...new Set(all.filter(f => path.posix.basename(f) === file).map(f => path.posix.dirname(f)))].filter(d => full || touched.some(f => (d === '.' || f.startsWith(d + '/')) && inside.test(f))).slice(0, 5);

  const node = homes('package.json', /\.([cm]?[jt]sx?|json|css|html|vue|svelte|ya?ml)$/); let ran = 0;
  for (const dir of node) {
    const pkg = (() => { try { return JSON.parse(text(path.posix.join(dir, 'package.json'))); } catch { return {}; } })(), at = f => fs.existsSync(path.join(root, dir, f)), s = pkg.scripts ?? {}, name = dir === '.' ? '' : ` (${dir})`;
    const install = at('package-lock.json') ? ['npm', 'ci', '--ignore-scripts', '--no-audit', '--no-fund'] : at('pnpm-lock.yaml') ? ['npx', '--yes', 'pnpm@10', 'install', '--frozen-lockfile', '--ignore-scripts'] : at('yarn.lock') ? ['npx', '--yes', 'yarn@1', 'install', '--frozen-lockfile', '--ignore-scripts'] : null;
    const steps = [['typecheck', 'Type check', s.typecheck ? ['npm', 'run', 'typecheck'] : at('tsconfig.json') && pkg.devDependencies?.typescript ? ['npx', 'tsc', '--noEmit', '-p', '.'] : null], ['lint', "The project's own lint", s.lint ? ['npm', 'run', 'lint'] : null], ['test', 'Tests', s.test && !/no test specified/.test(s.test) ? ['npm', 'test'] : null], ['build', 'Build', s.build ? ['npm', 'run', 'build'] : null]].filter(x => x[2]);
    if (!steps.length) continue; ran++;
    const packages = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies }).length;
    if (packages && !install) { row('npm', `Type check, tests and build${name}`, true, 'na', { why: 'there is no package lock file, so the packages cannot be installed the same way twice' }); continue; }
    let first = true; for (const [id, title, list] of steps) { await step(id, title, dir, first && packages ? [install] : [], list); first = false; }
  }
  if (!ran) row('npm', 'Type check, tests and build of JavaScript', true, 'na', { why: node.length ? 'the project has no such scripts' : 'this pull request changes no JavaScript project' });

  const maven = homes('pom.xml', /\.(java|xml|properties|jsp)$/);
  if (maven.length) for (const dir of maven) await step('maven', 'Java compiles', dir, [], ['mvn', '-B', '-q', 'test-compile'], 400);

  const gradle = homes('gradlew', /\.(kts?|java|xml|gradle|properties|toml)$/);
  if (gradle.length && !HOSTED) row('gradle', 'Android tests', true, 'na', { why: "this project builds on the owner's PC, where its own Build workflow runs them" });
  else for (const dir of gradle) await step('gradle', 'Android tests', dir, [], ['bash', './gradlew', 'testDebugUnitTest', '--console=plain', '-q'], 1500);

  const tests = all.filter(f => /(^|\/)(test_[^/]+|[^/]+_test)\.py$/.test(f));
  if (tests.length && (full || touched.some(f => f.endsWith('.py')))) {
    const req = text('requirements.txt'), heavy = /^(torch|tensorflow|ultralytics|transformers|onnx)/im.test(req);
    if (heavy) row('pytest', 'Python tests', true, 'na', { why: 'its packages are too large to install for every pull request' });
    else await step('pytest', 'Python tests', '.', [], ['uv', 'run', '--no-project', '--with', 'pytest', ...(req ? ['--with-requirements', 'requirements.txt'] : []), 'pytest', '-q', '-x', '-p', 'no:cacheprovider'], 600);
  } else row('pytest', 'Python tests', true, 'na', { why: tests.length ? 'this pull request changes no Python' : 'the project has no Python tests' });

  if (layer === 'main') {
    const version = d => { const f = p => { try { return fs.readFileSync(path.join(d, p), 'utf8'); } catch { return ''; } }; return f('package.json').match(/"version"\s*:\s*"([^"]+)/)?.[1] ?? (f('app/build.gradle.kts') || f('app/build.gradle')).match(/versionName\s*=?\s*"([^"]+)/)?.[1]; }, now = version(root);
    row('version', 'Version number', false, now ? 'ok' : 'na', { why: now ? undefined : 'the project has no version number' });
    if (now && now === version(basePath)) Object.assign(out.at(-1), { state: 'advice', fresh: 1, findings: [{ file: '', text: `still ${now}: raise it if people install this` }] });
  }

  const site = all.includes('index.html') ? '.' : ['dist', 'out', 'build'].find(d => fs.existsSync(path.join(root, d, 'index.html')));
  const why = !full ? 'runs on the way into runway' : !site ? 'the project has no page that can be opened as plain files' : !HOSTED || !LINUX ? 'browsers run only when GitHub\'s own machines do the checks' : '';
  if (why) row('site', 'Browsers, accessibility and speed', false, full ? 'na' : 'later', { why });
  else { const { siteChecks } = await import('./site.mjs'); out.push(...await siteChecks(path.join(root, site), run)); }
  return out;
}
