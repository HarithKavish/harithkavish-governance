// Opens a static site in Chrome, Firefox and Safari's engine, at two sizes, then checks accessibility and speed.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const TYPES = { html: 'text/html', js: 'text/javascript', mjs: 'text/javascript', css: 'text/css', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp', woff2: 'font/woff2' }, HERE = path.join(import.meta.dirname, 'site');
export async function siteChecks(dir, run) {
  const start = Date.now(), one = (id, name, blocks, list, bad) => ({ id, name, blocks, private: false, state: list.length ? bad ? 'fail' : 'advice' : 'ok', fresh: list.length, findings: list.slice(0, 12).map(t => ({ file: '', text: t.slice(0, 240) })), ms: Date.now() - start });
  for (const list of [['npm', 'ci', '--ignore-scripts', '--no-audit', '--no-fund'], ['npx', 'playwright', 'install', '--with-deps', 'chromium', 'firefox', 'webkit']]) { const r = await run(list[0], list.slice(1), { cwd: HERE, limit: 400 }); if (r.code) return [{ id: 'site', name: 'Browsers, accessibility and speed', blocks: false, private: false, state: 'error', why: 'the browsers could not be installed' }]; }
  const server = http.createServer((q, s) => { let f = path.join(dir, path.normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname))); if (!f.startsWith(dir) || /[\\/]\.git([\\/]|$)/.test(f)) { s.statusCode = 403; return s.end(); } if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html'); if (!fs.existsSync(f)) { s.statusCode = 404; return s.end(); } s.setHeader('content-type', TYPES[path.extname(f).slice(1)] ?? 'application/octet-stream'); fs.createReadStream(f).pipe(s); });
  await new Promise(r => server.listen(0, '127.0.0.1', r)); const url = `http://127.0.0.1:${server.address().port}/`, out = [];
  try {
    const { createRequire } = await import('node:module'), need = createRequire(path.join(HERE, 'package.json')), pw = need('playwright'), { AxeBuilder } = need('@axe-core/playwright'), notes = [], broken = []; let axe = [];
    for (const [name, type] of [['Chrome', pw.chromium], ['Firefox', pw.firefox], ['Safari', pw.webkit]]) {
      const b = await type.launch(); try {
        for (const [size, viewport] of [['wide', { width: 1366, height: 800 }], ['phone', { width: 390, height: 844 }]]) {
          const ctx = await b.newContext({ viewport }), page = await ctx.newPage(); page.on('pageerror', e => notes.push(`${name} ${size}: ${e.message.split('\n')[0]}`));
          try { await page.goto(url, { waitUntil: 'load', timeout: 30000 }); } catch { broken.push(`${name} ${size}: the page does not open`); continue; }
          await page.waitForTimeout(800); const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (over > 1) notes.push(`${name} ${size}: ${over} px too wide`);
          if (name === 'Chrome' && size === 'wide') axe = (await new AxeBuilder({ page }).analyze()).violations.map(v => `${v.impact}: ${v.help} (${v.nodes.length})`);
          await ctx.close();
        }
      } finally { await b.close(); }
    }
    out.push(one('browsers', 'Chrome, Firefox and Safari', true, [...broken, ...new Set(notes)], broken.length > 0), one('access', 'Accessibility', false, axe));
    const file = path.join(HERE, 'lighthouse.json'), r = await run('npx', ['lighthouse', url, '--quiet', '--chrome-flags=--headless=new --no-sandbox', '--only-categories=performance,accessibility,best-practices,seo', '--output=json', `--output-path=${file}`], { cwd: HERE, limit: 150, more: { CHROME_PATH: pw.chromium.executablePath() } });
    if (r.code || !fs.existsSync(file)) out.push({ id: 'lighthouse', name: 'Speed and search engines (Lighthouse)', blocks: false, private: false, state: 'error', why: 'Lighthouse gave no answer' });
    else out.push(one('lighthouse', 'Speed and search engines (Lighthouse)', false, Object.values(JSON.parse(fs.readFileSync(file, 'utf8')).categories).filter(c => c.score < 0.9).map(c => `${c.title}: ${Math.round(c.score * 100)} of 100`)));
  } finally { server.close(); }
  return out;
}
