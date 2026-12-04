// Checks that links shown to users actually resolve, so the app never shows invented URLs.

// Sites that block automated requests (403/429) but are legitimate prep sources
const BOT_BLOCKING_TRUSTED = [
  'glassdoor.com', 'glassdoor.co.in', 'linkedin.com', 'leetcode.com', 'indeed.com', 'medium.com',
  'ambitionbox.com', 'naukri.com', 'geeksforgeeks.org', 'interviewbit.com', 'prepinsta.com',
];

const hostOf = url => { try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; } };
const isTrustedHost = host => BOT_BLOCKING_TRUSTED.some(d => host === d || host.endsWith('.' + d));

async function checkUrl(url, timeoutMs = 6000) {
  if (!/^https?:\/\//i.test(url || '')) return { ok: false, reason: 'invalid' };
  const host = hostOf(url);
  const opts = { redirect: 'follow', signal: AbortSignal.timeout(timeoutMs), headers: { 'User-Agent': 'Mozilla/5.0 (link-check)' } };
  try {
    let res = await fetch(url, { ...opts, method: 'HEAD' });
    if (res.status === 405 || res.status === 501) res = await fetch(url, { ...opts, method: 'GET' });
    if (res.status < 400) return { ok: true, finalUrl: res.url || url };
    if ([401, 403, 429, 999].includes(res.status) && isTrustedHost(host)) return { ok: true, finalUrl: url, unverified: true };
    return { ok: false, reason: `HTTP ${res.status}` };
  } catch (err) {
    return { ok: false, reason: err.name === 'TimeoutError' ? 'timeout' : 'unreachable' };
  }
}

// Verify many links in parallel; returns the same list with `verified` set, dropping dead URLs.
async function verifyLinks(items, { keepWithoutUrl = true } = {}) {
  const results = await Promise.all(items.map(async item => {
    if (!item.url) return keepWithoutUrl ? item : null;
    const r = await checkUrl(item.url);
    if (r.ok) return { ...item, url: r.finalUrl || item.url, verified: !r.unverified };
    return keepWithoutUrl ? { title: item.title, note: item.note } : null;
  }));
  return results.filter(Boolean);
}

module.exports = { checkUrl, verifyLinks, hostOf };
