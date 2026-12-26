// Turns report.json into one comment on the pull request, updated in place, and decides whether it may merge.
import fs from 'node:fs';

// Two reports, one per phase. A missing one means that part did not finish, and that is never a pass.
const parts = process.argv.slice(2).filter(a => !a.startsWith('--')).map(f => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return null; } }), some = parts.find(Boolean) ?? { layer: process.env.BASE || 'development', from: 'origin/' + (process.env.BASE || 'development'), sha: process.env.SHA ?? '', results: [], seconds: 0 };
const r = { ...some, seconds: parts.reduce((s, p) => s + (p?.seconds ?? 0), 0), results: parts.flatMap((p, i) => p?.results ?? [{ id: ['tools', 'project'][i], name: ['The tools', "The project's own checks"][i], blocks: true, private: false, state: 'error', why: 'this part stopped before it gave an answer; open the run, then run it again' }]) }, { GH_TOKEN, GITHUB_REPOSITORY: repo, PR, GITHUB_STEP_SUMMARY, IS_PUBLIC, GITHUB_RUN_ID } = process.env;
const MARK = '<!-- pr-checks -->', pub = IS_PUBLIC === 'true';
// Everything shown comes from the pull request, so nothing in it may act as markup, a mention or a link.
const safe = s => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/([\\`*_{}[\]()#|~])/g, '\\$1').replace(/@/g, '@\u200b').replace(/:\/\//g, ':\u200b//');
const by = s => r.results.filter(x => x.state === s), fail = by('fail'), broken = by('error'), blocked = [...fail, ...broken.filter(x => x.blocks)], advice = [...by('advice'), ...broken.filter(x => !x.blocks)], ok = by('ok'), old = by('old'), na = by('na'), later = by('later');
const place = f => f.file ? `${safe(f.file)}${f.line ? ` line ${f.line}` : ''}: ` : '';
const detail = x => x.state === 'error' ? `- the tool did not work, so nothing was checked: ${safe(x.why)}` : [...x.findings.map(f => `- ${place(f)}${safe(f.text)}${f.detail ? `\n\n  <details><summary>Last lines</summary>\n\n${f.detail.replace(/`{3,}/g, "'''").split('\n').reduce((s, l) => s + '      ' + l + '\n', '')}\n  </details>\n` : ''}`), ...(x.fresh > x.findings.length ? [`- and ${x.fresh - x.findings.length} more`] : [])].join('\n');
// Older findings of the security tools stay out of public comments: they would be a list of open weak spots.
const before = x => !x.old ? '' : pub && x.private ? '' : `, ${x.old} older`;
const table = (title, list, say) => list.length ? `\n<details><summary>${title} (${list.length})</summary>\n\n| Check | Tool | Result |\n| --- | --- | --- |\n${list.map(x => `| ${safe(x.name)} | ${safe(x.id)} | ${say(x)} |`).join('\n')}\n\n</details>\n` : '';
const NAMES = { development: 'quick checks on what this pull request changes', runway: 'full checks on the whole project', main: 'full checks before release' };
const body = `${MARK}
### ${blocked.length ? `Checks: ${blocked.length} to fix before this can merge` : 'Checks: passed'}

Into \`${r.layer}\`: ${NAMES[r.layer]}. ${ok.length + old.length + advice.length + blocked.length} of ${r.results.length} checks applied, ${r.seconds} s. Only what is new since ${r.from.startsWith('origin/') ? `\`${safe(r.from.slice(7))}\`` : safe(r.from)} can block.
${blocked.length ? `\n#### Fix these\n${blocked.map(x => `\n**${safe(x.name)}** (${safe(x.id)})\n${detail(x)}\n`).join('')}` : ''}${advice.length ? `\n<details><summary>Worth a look, does not block (${advice.length})</summary>\n${advice.map(x => `\n**${safe(x.name)}** (${safe(x.id)})\n${detail(x)}\n`).join('')}\n</details>\n` : ''}${table('Passed', ok, x => `nothing new${before(x)}${x.files ? `, ${x.files} file${x.files > 1 ? 's' : ''}` : ''}`)}${table('Already failing before this pull request', old, x => safe(x.why))}${table('Not needed here', na, x => safe(x.why))}${table('Comes later', later, x => safe(x.why))}
<sub>Commit ${r.sha.slice(0, 7)}. ${GITHUB_RUN_ID ? `[Run](https://github.com/${repo}/actions/runs/${GITHUB_RUN_ID})` : 'Ran on our own pipeline'}. [How this works](https://github.com/HarithKavish/harithkavish-governance/tree/development/tools/pr-checks)</sub>
`.slice(0, 64000);
if (GITHUB_STEP_SUMMARY) fs.appendFileSync(GITHUB_STEP_SUMMARY, body);
if (process.argv.includes('--print')) console.log(body);
else {
  const api = async (method, p, data) => { const x = await fetch(`https://api.github.com/repos/${repo}/${p}`, { method, headers: { authorization: `Bearer ${GH_TOKEN}`, accept: 'application/vnd.github+json', 'user-agent': 'pr-checks' }, body: data && JSON.stringify(data) }); if (!x.ok) throw Error(`${method} ${p}: ${x.status}`); return x.json(); };
  try {
    let mine; for (let page = 1; !mine; page++) { const list = await api('GET', `issues/${PR}/comments?per_page=100&page=${page}`); mine = list.find(c => ['github-actions[bot]', 'harithkavish-fleet[bot]'].includes(c.user.login) && c.body.startsWith(MARK)); if (list.length < 100) break; }
    await (mine ? api('PATCH', `issues/comments/${mine.id}`, { body }) : api('POST', `issues/${PR}/comments`, { body }));
  } catch (e) { console.log(`::warning::The comment could not be written (${e.message}); the result is in the run summary.`); }
}
if (blocked.length) { console.log(`::error::${blocked.map(x => x.name).join(', ')}: see the comment on the pull request.`); process.exit(1); }
