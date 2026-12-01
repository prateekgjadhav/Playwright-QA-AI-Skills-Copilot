// Single target allowlist check shared by Playwright egressGuard, config validation, verify-scope hook, and self-healer.
const norm = (h) => String(h ?? '').trim().toLowerCase().replace(/\.$/, '').replace(/^\[|\]$/g, '');
const under = (host, base) => host === base || host.endsWith('.' + base);
const isIp = (h) => /^\d{1,3}(\.\d{1,3}){3}$/.test(h) || h.includes(':');
export const PRODUCTION_LIKE = /(^|[.-])(prod|production|live)([.-]|$)|^www\./i;

export function allowedHostsOf(qa = {}) {
  if (Array.isArray(qa.allowedHosts)) return qa.allowedHosts.map(norm).filter(Boolean);
  return (qa.environments ?? []).flatMap((e) => e?.hosts ?? []).map(norm).filter(Boolean);
}

export function checkTarget(urlOrHost, qa = {}) {
  let host;
  try {
    host = norm(/^[a-z][a-z0-9+.-]*:\/\//i.test(urlOrHost) ? new URL(urlOrHost).hostname : urlOrHost);
  } catch {
    return { ok: false, host: String(urlOrHost), reason: 'not a valid URL' };
  }
  if (!host) return { ok: false, host, reason: 'empty host' };
  if (PRODUCTION_LIKE.test(host)) return { ok: false, host, reason: `${host} looks like a production host` };
  const prod = (qa.productionHosts ?? []).map(norm).filter(Boolean).find((p) => under(host, p));
  if (prod) return { ok: false, host, reason: `${host} is under productionHosts (${prod})` };
  const allowed = allowedHostsOf(qa);
  if (!allowed.length) return { ok: false, host, reason: 'no environments configured: fail closed' };
  if (isIp(host)) {
    return allowed.includes(host)
      ? { ok: true, host, reason: 'listed IP address' }
      : { ok: false, host, reason: `${host} is an unlisted IP address` };
  }
  const hit = allowed.find((a) => !isIp(a) && under(host, a));
  return hit ? { ok: true, host, reason: `allowed by ${hit}` } : { ok: false, host, reason: `${host} is not in environments[].hosts` };
}
