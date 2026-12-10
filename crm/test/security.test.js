import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { startCrm, signJwt, makeKeys, AUD, TEAM } from './helpers.js';

let c;
before(async () => { c = await startCrm(); });
after(async () => c.dispose());

const routes = ['/', '/index.html', '/app.js', '/styles.css', '/api/me', '/api/dashboard', '/api/prospects', '/api/prospects/export.csv', '/api/website-leads', '/api/tiers', '/doc/overview', '/doc/membership'];

test('no route, page, script or document is served without an Access token', async () => {
  for (const r of routes) {
    const res = await c.call('GET', r, undefined, { auth: null });
    assert.equal(res.status, 403, r);
    assert.ok(!JSON.stringify(res.data).includes('Compliance Shield'), 'no content leaks on ' + r);
  }
});

test('valid owner token is accepted', async () => {
  const res = await c.call('GET', '/api/me');
  assert.equal(res.status, 200);
  assert.equal(res.data.email, 'owner@example.test');
});

test('forged, expired, wrong-audience, wrong-issuer and non-allow-listed tokens are refused', async () => {
  const other = await makeKeys();
  const now = Math.floor(Date.now() / 1000);
  const bad = {
    'signed by an unknown key': await signJwt(other.kp, {}),
    'unknown kid': await signJwt(c.kp, {}, { kid: 'other-kid' }),
    expired: await signJwt(c.kp, { exp: now - 10 }),
    'wrong audience': await signJwt(c.kp, { aud: ['someone-elses-app'] }),
    'wrong issuer': await signJwt(c.kp, { iss: 'https://evil.cloudflareaccess.com' }),
    'not on allow-list': await signJwt(c.kp, { email: 'intruder@example.test' }),
    'no email': await signJwt(c.kp, { email: '' }),
    garbage: 'abc.def.ghi',
  };
  // tampered payload with the original signature
  const [hd, , sg] = c.token.split('.');
  bad['tampered payload'] = hd + '.' + Buffer.from(JSON.stringify({ iss: `https://${TEAM}`, aud: [AUD], email: 'intruder@example.test', exp: now + 999 })).toString('base64url') + '.' + sg;
  for (const [why, tok] of Object.entries(bad)) {
    const res = await c.call('GET', '/api/prospects', undefined, { auth: tok });
    assert.equal(res.status, 403, why);
  }
});

test('fails closed when Access configuration is missing', async () => {
  const x = await startCrm({ bindings: { ACCESS_ALLOWED_EMAILS: '' } });
  try { assert.equal((await x.call('GET', '/api/me')).status, 403); } finally { await x.dispose(); }
  const y = await startCrm({ bindings: { ACCESS_AUD: '' } });
  try { assert.equal((await y.call('GET', '/api/me')).status, 403); } finally { await y.dispose(); }
});

test('mutations need the CSRF header and same origin', async () => {
  const noHeader = await c.call('POST', '/api/prospects', { business_name: 'X Co', source: 'manual' }, { headers: { 'X-Alliance-CRM': '' } });
  assert.equal(noHeader.status, 403);
  const crossSite = await c.call('POST', '/api/prospects', { business_name: 'X Co', source: 'manual' }, { headers: { Origin: 'https://evil.example' } });
  assert.equal(crossSite.status, 403);
  const count = await c.db.prepare('SELECT COUNT(*) n FROM crm_prospects').first();
  assert.equal(count.n, 0);
});

test('responses carry no-store, noindex and a strict CSP', async () => {
  const res = await c.call('GET', '/');
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('cache-control'), 'no-store');
  assert.match(res.headers.get('x-robots-tag'), /noindex/);
  assert.match(res.headers.get('content-security-policy'), /script-src 'self'/);
  assert.equal(res.headers.get('x-frame-options'), 'DENY');
});

test('the only outbound request the Worker ever makes is to the Access certs endpoint', () => {
  assert.ok(c.outbound.length > 0);
  for (const u of c.outbound) assert.equal(u, `https://${TEAM}/cdn-cgi/access/certs`);
});

test('source code has no email, SMS or payment capability', () => {
  const src = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'src');
  const code = ['worker.js', 'domain.js', 'templates.js', 'documents.js', 'auth.js'].map(f => fs.readFileSync(path.join(src, f), 'utf8')).join('\n');
  assert.ok(!/\.send\(|send_email|sendEmail|twilio|mailchannels|resend\.com|sendgrid|paypal|stripe|messagebird/i.test(code));
  const fetches = code.match(/\bfetch\(|fetcher\(/g) || [];
  assert.ok(fetches.length <= 2, 'only the Access certs fetch exists');
  const cfg = fs.readFileSync(path.join(src, '..', 'wrangler.jsonc'), 'utf8').replace(/^\s*\/\/.*$/gm, '');
  assert.ok(!/send_email|services|queues|r2_buckets/.test(cfg), 'no send/queue/storage bindings in deploy config');
});

test('XSS: stored prospect data is escaped in generated documents', async () => {
  const p = await c.call('POST', '/api/prospects', { business_name: '<script>alert(1)</script> Pty', source: 'manual' });
  assert.equal(p.status, 201);
  const doc = await c.call('GET', '/doc/onboarding/' + p.data.prospect.id);
  assert.equal(doc.status, 200);
  assert.ok(!doc.data.includes('<script>alert(1)</script>'));
  assert.ok(doc.data.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
});
