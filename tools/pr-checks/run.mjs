// Runs the checks a pull request needs and writes report.json. It only reads the project; the comment is made by
// comment.mjs in a separate job, because this one also runs the project's own code and so holds no right to write.
//   node run.mjs --phase tools|project --root <checkout> --base <branch> --head <branch> [--fork-point <commit>] [--out <folder>] [--no-install] [--only a,b]
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { TOOLS } from './tools.mjs';
import { projectChecks } from './project.mjs';

const arg = (n, d) => { const i = process.argv.indexOf('--' + n); return i < 0 ? d : process.argv[i + 1]; }, HERE = import.meta.dirname, WIN = process.platform === 'win32';
const root = path.resolve(arg('root', '.')), baseBranch = arg('base', 'development'), headBranch = arg('head', 'feature/local'), out = path.resolve(arg('out', path.join(os.tmpdir(), 'pr-checks')));
const phase = arg('phase'); // the project's own code runs in a later step, when the answer of the tools is already handed over
if (!phase || !['tools', 'project'].includes(phase)) throw Error('--phase tools or --phase project');
fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true });
const LAYERS = ['development', 'runway', 'main'], layer = LAYERS.includes(baseBranch) ? baseBranch : 'development', level = LAYERS.indexOf(layer), full = level > 0;
const git = (...a) => execFileSync('git', ['-C', root, '-c', 'core.quotePath=false', ...a], { encoding: 'utf8', maxBuffer: 5e8, stdio: ['ignore', 'pipe', 'pipe'] }).trim(), tryGit = (...a) => { try { return git(...a); } catch { return ''; } };

// What the pull request is compared with. A promotion carries work from long before these checks existed, so there the
// comparison starts where the checks were added: what is older counts as "already there", what is newer must be clean.
const CALLER = '.github/workflows/checks.yml';
let since = arg('fork-point') || git('merge-base', `origin/${baseBranch}`, 'HEAD'), from = `origin/${baseBranch}`;
if (full) { const start = tryGit('log', '--diff-filter=A', '--format=%H', '-1', `${since}..HEAD`, '--', CALLER); if (start) { since = start; from = 'the day these checks were added'; } }
const SKIP = /(^|\/)(node_modules|vendor|dist|build|out|\.next|\.venv|venv|target|\.gradle|third_party)\//;
const clean = list => list.split('\0').filter(f => f && !SKIP.test(f));
const all = clean(git('ls-files', '-z')).filter(f => { try { return fs.lstatSync(path.join(root, f)).isFile(); } catch { return false; } });
const diff = git('diff', '--name-status', '-z', '-M', since, 'HEAD').split('\0'), renamed = new Map(), changed = [];
for (let i = 0; i < diff.length - 1;) { const s = diff[i++]; if (/^[RC]/.test(s)) { const a = diff[i++], b = diff[i++]; renamed.set(a, b); changed.push(b); } else changed.push(diff[i++]); }
const touched = clean(changed.join('\0')), present = new Set(all), scopeFiles = full ? all : touched.filter(f => present.has(f));
const basePath = path.join(out, 'base'); git('worktree', 'prune'); git('worktree', 'add', '--detach', '--force', basePath, since);
const cleanup = () => tryGit('worktree', 'remove', '--force', basePath);

const env = { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0', CI: 'true', PYTHONUTF8: '1', DO_NOT_TRACK: '1', FALLOW_TELEMETRY: '0', MISE_TRUSTED_CONFIG_PATHS: HERE, MISE_YES: '1' };
const pathKey = Object.keys(env).find(k => k.toLowerCase() === 'path') ?? 'PATH';
const where = cmd => { for (const d of env[pathKey].split(path.delimiter)) for (const x of WIN ? ['.exe', '.cmd', '.bat', ''] : ['']) { const f = path.join(d, cmd + x); try { if (d && fs.statSync(f).isFile()) return f; } catch { /* not here */ } } return ''; };
function run(cmd, list, { cwd = root, limit = 600, more = {} } = {}) {
  return new Promise(done => {
    const file = path.isAbsolute(cmd) ? cmd : where(cmd), t = Date.now(); if (!file) return done({ code: -1, out: '', err: `${cmd} is not installed`, ms: 0 });
    const script = /\.(cmd|bat)$/i.test(file), quote = a => /[\s&()^|<>"%!]/.test(a) ? `"${a.replaceAll('"', '""')}"` : a, opt = { cwd, env: { ...env, ...more }, windowsHide: true, detached: !WIN };
    // A .cmd file on Windows needs a shell; every argument is quoted above.
    const p = script ? spawn(`"${file}" ${list.map(quote).join(' ')}`, { ...opt, shell: true }) : spawn(file, list, opt); let o = '', e = '', late = false; // nosemgrep: spawn-shell-true
    p.stdout.on('data', d => { if (o.length < 5e7) o += d; }); p.stderr.on('data', d => { if (e.length < 1e6) e += d; });
    const timer = setTimeout(() => { late = true; try { WIN ? spawn('taskkill', ['/pid', String(p.pid), '/t', '/f']) : process.kill(-p.pid, 'SIGKILL'); } catch { /* already gone */ } }, limit * 1000);
    p.on('error', x => { clearTimeout(timer); done({ code: -1, out: o, err: String(x), ms: Date.now() - t }); });
    p.on('close', code => { clearTimeout(timer); done({ code: late ? -2 : code ?? -3, out: o, err: late ? `stopped after ${limit} s` : e, ms: Date.now() - t }); }); p.stdin.on('error', () => {}); p.stdin.end();
  });
}
const has = re => all.some(f => re.test(f)), text = f => { try { return fs.readFileSync(path.join(root, f), 'utf8'); } catch { return ''; } };
const groups = list => { const g = [[]]; let n = 0; for (const f of list) { if (n + f.length > 6000) { g.push([]); n = 0; } g.at(-1).push(f); n += f.length + 3; } return g; };
const rulesHome = path.join(out, 'rules');
function context(t, side, files) {
  const cwd = side === 'base' ? basePath : root, dir = path.join(out, `${t.id}-${side}`); fs.mkdirSync(dir, { recursive: true });
  const c = {
    root: cwd, files, range: `${since}..HEAD`, has, where, out: f => path.join(dir, f), config: f => path.join(HERE, 'config', f),
    ruffSettings: () => has(/(^|\/)\.?ruff\.toml$/) || /\[tool\.ruff/.test(text('pyproject.toml')),
    postgres: () => /neon|"pg"|postgres|drizzle-orm\/pg|supabase/.test(all.filter(f => /package\.json$|drizzle\.config|requirements.*\.txt$|pyproject\.toml$/.test(f)).map(text).join()),
    rules: () => ['generic/secrets', JSRE.test(files.join('\n')) && 'javascript', /\.tsx?$/m.test(files.join('\n')) && 'typescript', /\.py$/m.test(files.join('\n')) && 'python', /\.java$/m.test(files.join('\n')) && 'java', /\.kts?$/m.test(files.join('\n')) && 'kotlin', /\.html?$/m.test(files.join('\n')) && 'html', /Dockerfile/.test(files.join('\n')) && 'dockerfile', /^\.github\//m.test(files.join('\n')) && 'yaml/github-actions'].filter(Boolean).flatMap(r => ['--config', path.join(rulesHome, r)]),
    // A tool that stops with an unexpected code has not checked anything, and that must never look like a pass.
    exec: async (cmd, list, { ok = [0], after } = {}) => { const r = await run(cmd, list, { cwd }); if (!ok.includes(r.code)) throw Error(`${cmd} stopped with code ${r.code}: ${(r.err || r.out).trim().split('\n').slice(-3).join(' ').slice(0, 300)}`); return after ? after(r.out, r.code) : r.out; },
    each: async (cmd, before, opt = {}) => { const o = []; for (const g of groups(files)) if (g.length) o.push(await c.exec(cmd, [...before, ...g], opt)); return o.join(/json/.test(before.join()) ? '\0' : '\n'); },
    changedPairs: async (cmd, list) => { const o = []; for (const f of files) { const old = [...renamed].find(([, b]) => b === f)?.[0] ?? f; if (fs.existsSync(path.join(basePath, old))) o.push(await c.exec(cmd, list(path.join(basePath, old), path.join(root, f)), { ok: [0, 1] })); } return o.join('\n'); },
  };
  return c;
}
const JSRE = /\.[cm]?[jt]sx?$/m;

// Which checks apply. Each one says why not, in words for the comment.
const only = arg('only')?.split(','), results = [], todo = [];
if (phase === 'tools') for (const t of TOOLS) {
  const files = scopeFiles.filter(f => t.files.test(f) && !/\.min\.(js|css)$/.test(f)), row = { id: t.id, name: t.name, blocks: !!t.blocks, private: !!t.private };
  if (only && !only.includes(t.id)) continue;
  if (LAYERS.indexOf(t.from) > level) { results.push({ ...row, state: 'later', why: `runs on the way into ${t.from}` }); continue; }
  if (!files.length) { results.push({ ...row, state: 'na', why: full ? `the project has no ${t.what}` : `this pull request changes no ${t.what}` }); continue; }
  const why = t.needs && t.use ? '' : t.needs?.(context(t, 'head', files)); if (why) { results.push({ ...row, state: 'na', why }); continue; }
  todo.push({ t, row, files });
}

// Only what is needed gets installed. mise checks every file against the checksums in mise.lock.
if (!process.argv.includes('--no-install')) {
  const want = [...new Set(phase === 'project' ? ['uv'] : todo.flatMap(x => x.t.use ?? []))];
  if (want.length) { const r = await run('mise', ['install', '--locked', ...want], { cwd: HERE, limit: 300 }); console.log(r.out + r.err); if (r.code) console.log(`::warning::mise stopped with code ${r.code}`); }
}
const bins = await run('mise', ['bin-paths'], { cwd: process.argv.includes('--no-install') ? os.homedir() : HERE });
env[pathKey] = [...bins.out.trim().split(/\r?\n/).filter(Boolean), env[pathKey]].join(path.delimiter);
if (todo.some(x => x.t.rules)) {
  const r = arg('rules'); if (r) fs.symlinkSync(path.resolve(r), rulesHome, 'junction');
  else { execFileSync('git', ['init', '-q', rulesHome]); const g = (...a) => execFileSync('git', ['-C', rulesHome, ...a], { stdio: 'pipe' }); g('fetch', '-q', '--depth', '1', 'https://github.com/semgrep/semgrep-rules', fs.readFileSync(path.join(HERE, 'config/rules-commit.txt'), 'utf8').trim()); g('checkout', '-q', 'FETCH_HEAD'); }
}

// The same tool runs on both sides; a finding is new when the other side does not have it. Line numbers are left out,
// because adding a line above an old finding does not make it new.
const plain = s => { let t = String(s).replaceAll('\\', '/'); for (const r of [basePath, root]) t = t.replaceAll(r.replaceAll('\\', '/') + '/', ''); return t.replaceAll('file:///', '').replaceAll('file://', ''); };
const tidy = (f, base) => { let p = String(f ?? '').replaceAll('\\', '/'); for (const r of [basePath, root]) { const q = r.replaceAll('\\', '/'); if (p.toLowerCase().startsWith(q.toLowerCase() + '/')) p = p.slice(q.length + 1); } p = p.replace(/^(\.\/)+/, ''); return base ? renamed.get(p) ?? p : p; };
const key = f => `${f.file}|${f.text.replaceAll('\\', '/').replace(/\d+/g, '#')}`;
async function check({ t, row, files }) {
  const start = Date.now();
  try {
    const why = t.use ? t.needs?.(context(t, 'head', files)) : ''; if (why) return results.push({ ...row, state: 'na', why });
    const inScope = new Set(files), read = (s, base) => t.read(s).map(f => ({ ...f, file: tidy(f.file, base), text: plain(f.text) })).filter(f => full || t.history || !f.file || inScope.has(f.file) || t.id === 'osv-scanner');
    const now = read(await t.run(context(t, 'head', files)), false); let old = [];
    if (now.length && !t.history && !t.once) {
      const back = new Map([...renamed].map(([a, b]) => [b, a])), was = files.map(f => back.get(f) ?? f).filter(f => fs.existsSync(path.join(basePath, f)));
      if (was.length) old = read(await t.run(context(t, 'base', was)), true);
    }
    const count = new Map(); for (const f of old) count.set(key(f), (count.get(key(f)) ?? 0) + 1);
    const fresh = now.filter(f => { const n = count.get(key(f)) ?? 0; if (n) count.set(key(f), n - 1); return !n; });
    results.push({ ...row, state: fresh.length ? t.blocks ? 'fail' : 'advice' : 'ok', files: files.length, fresh: fresh.length, old: now.length - fresh.length, findings: fresh.slice(0, 15).map(f => ({ file: f.file, line: f.line, text: f.text.slice(0, 260) })), ms: Date.now() - start });
  } catch (e) { results.push({ ...row, state: 'error', why: String(e.message).split(basePath).join('').split(root).join('').slice(0, 300), ms: Date.now() - start }); }
}
const waiting = [...todo], size = Math.min(4, os.availableParallelism()); const began = Date.now();
await Promise.all(Array.from({ length: size }, async () => { while (waiting.length) await check(waiting.shift()); }));
if (phase === 'project') results.push(...await projectChecks({ root, basePath, out, all, touched, layer, level, full, baseBranch, headBranch, run, where, text, tryGit, since }));
cleanup();
const report = { repo: process.env.GITHUB_REPOSITORY ?? path.basename(root), layer, baseBranch, headBranch, from, sha: git('rev-parse', 'HEAD'), changed: touched.length, seconds: Math.round((Date.now() - began) / 1000), results };
fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report));
for (const r of results) console.log(`${r.state.padEnd(7)}${r.id.padEnd(18)}${r.private ? '' : r.why ?? (r.fresh ? `${r.fresh} new` : '')}`);
