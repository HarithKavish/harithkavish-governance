// What GitHub knows about a pull request: its checks, its review verdict, who merged it.
// Shared by may-publish.mjs and merge.mjs, so both judge a pull request the same way.

const API = process.env.GITHUB_API_URL || 'https://api.github.com';

export async function github(path, { method = 'GET', body } = {}) {
  const res = await fetch(`${API}/${path}`, {
    method,
    headers: {
      authorization: `Bearer ${process.env.GH_TOKEN}`,
      accept: 'application/vnd.github+json',
      'x-github-api-version': '2022-11-28',
    },
    body: body && JSON.stringify(body),
  });
  const text = await res.text();
  if (!res.ok) throw Object.assign(new Error(`GitHub ${method} ${path}: ${res.status} ${text.slice(0, 300)}`), { status: res.status });
  return text ? JSON.parse(text) : null;
}

// The newest run of each required check that started after the pull request was opened.
// Older runs may belong to another pull request with the same commit and lighter checks.
export function judgeChecks(runs, required, openedAt) {
  const result = {};
  for (const name of required) {
    const newest = runs
      .filter((r) => r.name === name && r.started_at && new Date(r.started_at) >= new Date(openedAt))
      .sort((a, b) => b.id - a.id)[0];
    if (!newest) result[name] = 'missing';
    else if (newest.status !== 'completed') result[name] = 'running';
    else result[name] = newest.conclusion;
  }
  return result;
}

export async function checksOf(repo, sha, required, openedAt) {
  const runs = [];
  for (let page = 1; ; page++) {
    const got = await github(`repos/${repo}/commits/${sha}/check-runs?per_page=100&page=${page}`);
    runs.push(...got.check_runs);
    if (got.check_runs.length < 100) break;
  }
  return judgeChecks(runs, required, openedAt);
}

// The reviewer's last verdict that was posted after the commit it is about.
export function judgeVerdict(comments, committedAt) {
  const said = comments
    .filter((c) => c.user?.login === 'claude[bot]' && new Date(c.created_at) > new Date(committedAt))
    .at(-1)?.body;
  return said?.match(/^[^A-Za-z\n]*VERDICT:\s*(PASS|FAIL|HOLD)/im)?.[1].toUpperCase() ?? null;
}

export async function verdictOf(repo, number, committedAt) {
  const comments = [];
  for (let page = 1; ; page++) {
    const got = await github(`repos/${repo}/issues/${number}/comments?per_page=100&page=${page}`);
    comments.push(...got);
    if (got.length < 100) break;
  }
  return judgeVerdict(comments, committedAt);
}
