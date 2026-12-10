// Cloudflare Access JWT verification. Fail closed: any missing config, bad signature, wrong
// issuer/audience, expiry or email outside the allow-list returns null.
// Access at the edge is the first gate; this is the second, so a mis-scoped Access app cannot expose data.

let certCache = { team: '', at: 0, keys: [] };

function b64urlToBytes(s) {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  return Uint8Array.from(b, c => c.charCodeAt(0));
}
function b64urlJson(s) { return JSON.parse(new TextDecoder().decode(b64urlToBytes(s))); }

async function teamKeys(team, fetcher) {
  if (certCache.team === team && Date.now() - certCache.at < 600000 && certCache.keys.length) return certCache.keys;
  const res = await fetcher(`https://${team}/cdn-cgi/access/certs`);
  if (!res.ok) throw new Error('certs_unavailable');
  const body = await res.json();
  certCache = { team, at: Date.now(), keys: Array.isArray(body.keys) ? body.keys : [] };
  return certCache.keys;
}

export function resetAuthCache() { certCache = { team: '', at: 0, keys: [] }; }

export async function verifyAccess(request, env, fetcher = fetch) {
  const team = String(env.ACCESS_TEAM_DOMAIN || '').trim().toLowerCase();
  const aud = String(env.ACCESS_AUD || '').trim();
  const allowed = String(env.ACCESS_ALLOWED_EMAILS || '').toLowerCase().split(',').map(s => s.trim()).filter(Boolean);
  if (!team || !aud || !allowed.length || !/^[a-z0-9-]+\.cloudflareaccess\.com$/.test(team)) return null;
  const token = request.headers.get('Cf-Access-Jwt-Assertion') || '';
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const header = b64urlJson(parts[0]);
    const claims = b64urlJson(parts[1]);
    if (header.alg !== 'RS256' || !header.kid) return null;
    const jwk = (await teamKeys(team, fetcher)).find(k => k.kid === header.kid);
    if (!jwk) return null;
    const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
    const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, b64urlToBytes(parts[2]), new TextEncoder().encode(parts[0] + '.' + parts[1]));
    if (!ok) return null;
    const now = Math.floor(Date.now() / 1000);
    const auds = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
    if (claims.iss !== `https://${team}`) return null;
    if (!auds.includes(aud)) return null;
    if (typeof claims.exp !== 'number' || claims.exp < now) return null;
    if (typeof claims.nbf === 'number' && claims.nbf > now + 60) return null;
    const email = String(claims.email || '').toLowerCase();
    if (!email || !allowed.includes(email)) return null;
    return { email };
  } catch {
    return null;
  }
}
