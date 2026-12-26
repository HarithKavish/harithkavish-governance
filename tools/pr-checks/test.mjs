// Plants one fault per tool in a throwaway project and proves three things:
//   1. new faults are found by every tool        2. the same faults do not block once they are old
//   3. a change to one text file only starts the tools that text needs, and every other one says why not
// Run: node test.mjs   (add --no-install to use tools that are already on this computer)
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { TOOLS } from './tools.mjs';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pr-checks-test-')), root = path.join(tmp, 'project'), pass = process.argv.slice(2), g = (...a) => execFileSync('git', ['-C', root, '-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', '-c', 'core.autocrlf=false', ...a], { encoding: 'utf8', stdio: 'pipe' }).trim();
const put = (f, s) => { fs.mkdirSync(path.dirname(path.join(root, f)), { recursive: true }); fs.writeFileSync(path.join(root, f), s); }, commit = m => { g('add', '-A'); g('commit', '-qm', m); return g('rev-parse', 'HEAD'); };
fs.mkdirSync(root); g('init', '-q'); put('README.md', '# Title\n'); put('biome.json', '{}\n'); put('ruff.toml', ''); put('openapi.yaml', 'openapi: 3.0.0\ninfo:\n  title: x\n  version: "1"\npaths:\n  /a:\n    get:\n      responses:\n        "200":\n          description: ok\n  /b:\n    get:\n      responses:\n        "200":\n          description: ok\n');
put('package.json', '{"name":"t","version":"1.0.0","main":"src/index.ts","scripts":{"test":"node -e \\"process.exit(require(\'fs\').existsSync(\'broken\')?1:0)\\""}}\n'); const clean = commit('clean');

const rnd = (n, a) => Array.from({ length: n }, () => a[Math.floor(Math.random() * a.length)]).join('');
put('src/token.js', `const t = "ghp_${rnd(36, 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ0123456789')}";\nconsole.log(t);\n`); // random, never a real one
put('src/index.ts', 'const n = 1;\nif (n === n) debugger;\nexport default n;\n'); put('src/unused.ts', 'export const nobody = 1;\n'); put('src/ugly.js', 'const   a = {b:1}\nconsole.log( a )\n');
const block = Array.from({ length: 30 }, (_, i) => `  total += values[${i}] * weights[${i}] + offsets[${i}];`).join('\n'); for (const x of ['one', 'two']) put(`src/copy_${x}.js`, `export function add_${x}(values, weights, offsets) {\n  let total = 0;\n${block}\n  return total;\n}\n`);
put('app.py', 'import os\nimport subprocess, sys\ndef f(x: int) -> str:\n    return x\ndef g():\n    return 1\n    print("never")\nprint(undefined_name)\nsubprocess.call("ls " + sys.argv[1], shell=True)\n');
put('deep.py', 'def deep(x):\n' + Array.from({ length: 25 }, (_, i) => `    if x == ${i}:\n        return ${i}\n`).join(''));
put('App.kt', 'package a\nimport java.util.*\nfun f( ) {\n    try { println("a") } catch (e: Exception) {}\n}\n'); put('AndroidManifest.xml', '<manifest xmlns:android="http://schemas.android.com/apk/res/android"><application android:debuggable="true" android:allowBackup="true"/></manifest>\n'); put('Main.java', 'class Main { void a() throws Exception { java.security.MessageDigest.getInstance("MD5"); } }\n');
put('do.ps1', '$p = ConvertTo-SecureString "abc" -AsPlainText -Force\n$p\n'); put('do.sh', '#!/bin/bash\ncd $1\nrm $2\n'); put('.github/workflows/a.yml', 'on: issues\njobs:\n  a:\n    runs-on: ubuntu-latest\n    steps:\n      - run: echo ${{ github.event.issue.title }}\n      - run: echo ${{ nothing.here }}\n');
put('Dockerfile', 'FROM ubuntu:latest\nRUN sudo apt-get install curl\nUSER root\n'); put('migrations/1.sql', 'ALTER TABLE a ADD COLUMN b integer NOT NULL;\nDROP TABLE c;\n'); put('requirements.txt', 'psycopg2==2.9.9\npostgres==4.0\njinja2==2.10\nrequests==2.19.0\nurllib3==1.24\n');
put('openapi.yaml', 'openapi: 3.0.0\ninfo:\n  title: x\npaths:\n  /a:\n    get:\n      responses: {}\n'); put('page.html', '<!doctype html><html><head></head><body><img src="a.png"><p><div></p></body></html>\n'); put('notes.md', '# Title\n### Skipped level\nWe recieve it. [gone](missing.md) and [dead](https://www.rfc-editor.org/no-such-page-here).\n'); put('broken', ''); const faults = commit('faults');

// The same faults, every one a line lower.
for (const [f, c] of Object.entries({ 'src/token.js': '//', 'src/index.ts': '//', 'src/ugly.js': '//', 'src/copy_one.js': '//', 'src/copy_two.js': '//', 'src/unused.ts': '//', 'app.py': '#', 'deep.py': '#', 'App.kt': '//', 'Main.java': '//', 'do.ps1': '#', '.github/workflows/a.yml': '#', Dockerfile: '#', 'migrations/1.sql': '--', 'openapi.yaml': '#', 'requirements.txt': '#' })) put(f, `${c} a note\n${fs.readFileSync(path.join(root, f), 'utf8')}`);
put('page.html', fs.readFileSync(path.join(root, 'page.html'), 'utf8') + '\n'); put('notes.md', fs.readFileSync(path.join(root, 'notes.md'), 'utf8') + '\nMore words.\n'); put('do.sh', '#!/bin/bash\n# a note\ncd $1\nrm $2\n'); put('AndroidManifest.xml', fs.readFileSync(path.join(root, 'AndroidManifest.xml'), 'utf8') + '\n'); const moved = commit('moved');
g('checkout', '-q', clean); put('README.md', '# Title\n\nPlain words.\n'); const words = commit('words');

let bad = 0; const say = (good, text) => { if (!good) bad++; console.log(`${good ? 'ok  ' : 'BAD '} ${text}`); };
function go(name, at, fork, head = 'development', base = 'runway') {
  g('checkout', '-q', at); const out = path.join(tmp, name), files = [];
  for (const phase of ['tools', 'project']) {
    const r = spawnSync(process.execPath, [path.join(import.meta.dirname, 'run.mjs'), '--phase', phase, '--root', root, '--base', base, '--head', head, '--fork-point', fork, '--out', path.join(out, phase), ...pass], { encoding: 'utf8', env: { ...process.env, RUNNER_ENVIRONMENT: 'self-hosted' } }), f = path.join(out, phase, 'report.json'); files.push(f);
    if (!fs.existsSync(f) || /mise stopped/.test(r.stdout)) console.log(r.stdout, r.stderr); if (!fs.existsSync(f)) process.exit(1);
  }
  const c = spawnSync(process.execPath, [path.join(import.meta.dirname, 'comment.mjs'), ...files, '--print'], { encoding: 'utf8', env: { ...process.env, GITHUB_REPOSITORY: 'x/y', IS_PUBLIC: 'true', GITHUB_RUN_ID: '1', GITHUB_STEP_SUMMARY: '' } }); fs.writeFileSync(path.join(out, 'comment.md'), c.stdout);
  return { by: Object.fromEntries(files.flatMap(f => JSON.parse(fs.readFileSync(f, 'utf8')).results).map(x => [x.id, x])), code: c.status, comment: c.stdout };
}
const skip = new Set(process.platform === 'win32' ? [] : spawnSync('pwsh', ['-v']).error ? ['psscriptanalyzer'] : []);
const a = go('new', faults, clean); for (const t of TOOLS) if (!skip.has(t.id)) say(a.by[t.id].state === (t.blocks ? 'fail' : 'advice'), `new fault, ${t.id}: ${a.by[t.id].state} ${a.by[t.id].fresh ?? a.by[t.id].why}`);
say(a.by.test?.state === 'fail', `new fault, the project's own test: ${a.by.test?.state}`); say(a.code === 1, 'new faults block the merge'); say(!/ghp_/.test(a.comment), 'the planted key is not in the comment'); say(!/@[a-z]/i.test(a.comment.replace(/@\u200b/g, '')), 'nothing in the comment mentions a person');
const b = go('old', moved, faults); for (const t of TOOLS.filter(t => !t.once && !skip.has(t.id))) say(b.by[t.id].state === 'ok' && (t.history || b.by[t.id].old > 0), `old fault, ${t.id}: ${b.by[t.id].state}, ${b.by[t.id].fresh ?? b.by[t.id].why} new, ${b.by[t.id].old} old ${b.by[t.id].findings?.[0]?.text ?? ''}`);
say(b.by.test?.state === 'old', `old fault, the project's own test: ${b.by.test?.state}`); say(b.code === 0, 'old faults do not block'); say(!/opengrep \| nothing new,? \d+ older/.test(b.comment), 'a public comment does not count old security findings');
const w = go('words', words, clean, 'feature/x', 'development'), ran = Object.values(w.by).filter(x => ['ok', 'advice', 'fail', 'error'].includes(x.state)).map(x => x.id).sort().join(); say(ran === 'betterleaks,branch,links,rumdl,typos', `one text file starts only: ${ran}`); say(Object.values(w.by).every(x => !['na', 'later'].includes(x.state) || x.why), 'every other tool says why not');
const wrong = go('branch', words, clean, 'feature/x', 'main'); say(wrong.by.branch.state === 'fail', 'a feature branch cannot go into main');
const lost = spawnSync(process.execPath, [path.join(import.meta.dirname, 'comment.mjs'), path.join(tmp, 'words/tools/report.json'), path.join(tmp, 'nothing.json'), '--print'], { encoding: 'utf8', env: { ...process.env, GITHUB_STEP_SUMMARY: '' } }); say(lost.status === 1 && /stopped before it gave an answer/.test(lost.stdout), 'a part that did not finish blocks, and the comment says so');
if (process.env.KEEP) console.log(tmp); else fs.rmSync(tmp, { recursive: true, force: true });
console.log(bad ? `${bad} wrong` : 'All good'); process.exit(bad ? 1 : 0);
