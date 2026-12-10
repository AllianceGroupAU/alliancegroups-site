// Test harness: real workerd runtime (Miniflare) + local D1 + real RS256-signed Access JWTs.
// All records created in tests are fictitious (example.test domains, 0400 000 xxx numbers).
import { Miniflare } from 'miniflare';
import fs from 'node:fs';
import path from 'node:path';
import { webcrypto as crypto } from 'node:crypto';

const root = path.dirname(path.dirname(new URL(import.meta.url).pathname));
export const TEAM = 'alliance-test.cloudflareaccess.com';
export const AUD = 'test-aud-0123456789';
export const OWNER = 'owner@example.test';

function b64url(bytes) { return Buffer.from(bytes).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }

export function splitSql(sql) {
  const out = []; let cur = ''; let inTrigger = false;
  for (const line of sql.split('\n')) {
    if (/^\s*--/.test(line)) continue;
    cur += line + '\n';
    if (/CREATE TRIGGER/i.test(line)) inTrigger = true;
    if (inTrigger ? /^\s*END;\s*$/i.test(line) : /;\s*$/.test(line)) { if (cur.trim()) out.push(cur.trim()); cur = ''; inTrigger = false; }
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

export async function makeKeys() {
  const kp = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const jwk = await crypto.subtle.exportKey('jwk', kp.publicKey);
  return { kp, jwk: { ...jwk, kid: 'test-kid-1', alg: 'RS256', use: 'sig' } };
}

export async function signJwt(kp, claims, { kid = 'test-kid-1' } = {}) {
  const now = Math.floor(Date.now() / 1000);
  const header = b64url(JSON.stringify({ alg: 'RS256', kid, typ: 'JWT' }));
  const body = b64url(JSON.stringify({ iss: `https://${TEAM}`, aud: [AUD], email: OWNER, iat: now, nbf: now - 5, exp: now + 3600, ...claims }));
  const sig = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', kp.privateKey, new TextEncoder().encode(header + '.' + body));
  return `${header}.${body}.${b64url(new Uint8Array(sig))}`;
}

export async function startCrm({ withLeadsTable = true, bindings = {}, persist = undefined, dbName = undefined } = {}) {
  const { kp, jwk } = await makeKeys();
  const outbound = [];
  const mf = new Miniflare({
    modules: true,
    scriptPath: path.join(root, 'src/worker.js'),
    modulesRoot: root,
    modulesRules: [{ type: 'ESModule', include: ['**/*.js'] }],
    compatibilityDate: '2026-08-01',
    d1Databases: { DB: dbName || 'crm-test-' + Math.random().toString(36).slice(2) },
    d1Persist: persist,
    bindings: { ACCESS_TEAM_DOMAIN: TEAM, ACCESS_AUD: AUD, ACCESS_ALLOWED_EMAILS: OWNER, ...bindings },
    outboundService: async (req) => {
      outbound.push(req.url);
      if (req.url === `https://${TEAM}/cdn-cgi/access/certs`) return new Response(JSON.stringify({ keys: [jwk] }), { headers: { 'Content-Type': 'application/json' } });
      return new Response('blocked in tests', { status: 599 });
    },
  });
  const db = await mf.getD1Database('DB');
  if (withLeadsTable) {
    // Mirror of the production website intake table (schema read from D1 on 10 Dec 2026).
    await db.prepare('CREATE TABLE leads (id TEXT PRIMARY KEY, created_at TEXT NOT NULL, name TEXT NOT NULL, email TEXT, phone TEXT, service TEXT, site_address TEXT, urgency TEXT, message TEXT NOT NULL, raw_json TEXT, fingerprint TEXT, origin TEXT, notification_status TEXT NOT NULL DEFAULT \'pending\', notification_id TEXT, file_count INTEGER DEFAULT 0)').run();
  }
  for (const stmt of splitSql(fs.readFileSync(path.join(root, 'migrations/0001_revenue_engine.sql'), 'utf8'))) await db.prepare(stmt).run();
  const token = await signJwt(kp, {});
  const base = 'https://crm.example.test';
  async function call(method, p, body, { auth = token, headers = {} } = {}) {
    const h = { ...headers };
    if (auth) h['Cf-Access-Jwt-Assertion'] = auth;
    if (method !== 'GET' && !('X-Alliance-CRM' in headers)) h['X-Alliance-CRM'] = '1';
    if (body !== undefined) h['Content-Type'] = 'application/json';
    const res = await mf.dispatchFetch(base + p, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
    const type = res.headers.get('content-type') || '';
    const data = type.includes('json') ? await res.json() : await res.text();
    return { status: res.status, data, headers: res.headers };
  }
  return { mf, db, kp, token, call, outbound, dispose: () => mf.dispose() };
}

export const sample = (over = {}) => ({ business_name: 'Example Strata Pty Ltd', source: 'manual', phone: '0400 000 001', email: 'office@example-strata.example.test', suburb: 'Brisbane City', ...over });
