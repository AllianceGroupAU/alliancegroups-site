import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { lintDraft, parseCsv, toCsv, revenueSummary, normName, normPhone, advanceStage, brisbaneToday, isIsoDate, dollarsToCents } from '../src/domain.js';
import { startCrm } from './helpers.js';

const ok = { channel: 'email', recipient: 'a@example.test', consent_basis: 'express' };
const foot = '\n0403 126 276 · Reply "unsubscribe" to opt out.';

test('claims lint: blocks unsupported claims, allows honest negations', () => {
  const blocked = ['We are Class A licensed.', 'QBCC licensed builder.', 'Guaranteed results.', 'You will pass your audit.', 'Avoid fines with us.', 'Your building will be fully compliant.', 'We issue a compliance certificate.', 'We certify the site is asbestos-free.', 'Our team will verify site conditions on-site from your documents.'];
  for (const b of blocked) assert.ok(lintDraft({ ...ok, body: b + foot }).length >= 1, b);
  const allowed = ['It is not a compliance certificate.', "It isn't an inspection or a compliance certification.", 'We cannot verify physical site conditions from documents.'];
  for (const a of allowed) assert.deepEqual(lintDraft({ ...ok, body: a + foot }), [], a);
  assert.ok(lintDraft({ ...ok, body: '24/7 response.' + foot }).length === 1);
  assert.deepEqual(lintDraft({ ...ok, body: '24/7 response.' + foot }, { emergencyVerified: true }), []);
  assert.ok(lintDraft({ ...ok, body: 'Hi [CONTACT NAME]' + foot }).some(i => /PLACEHOLDER/.test(i)));
  assert.ok(lintDraft({ ...ok, body: 'No footer' }).some(i => /unsubscribe/.test(i)));
  assert.ok(lintDraft({ ...ok, channel: 'sms', recipient: 'abc', body: 'x' + foot }).some(i => /phone/.test(i)));
});

test('normalisation, stage advance, dates and money parsing', () => {
  assert.equal(normName('The SSKB Strata Managers Pty Ltd'), normName('sskb'));
  assert.equal(normPhone('+61 7 3010 5555'), normPhone('(07) 3010 5555'));
  assert.equal(advanceStage('interested', 'snapshot_offered'), 'snapshot_offered');
  assert.equal(advanceStage('awaiting_approval', 'snapshot_offered'), 'awaiting_approval', 'never moves backwards');
  assert.equal(advanceStage('lost', 'won'), 'lost', 'never reopens a lost prospect automatically');
  assert.equal(brisbaneToday(Date.UTC(2026, 11, 10, 14, 30)), '2026-12-11', 'Brisbane is UTC+10');
  assert.ok(isIsoDate('2026-02-28') && !isIsoDate('2026-02-30') && !isIsoDate('10/12/2026'));
  assert.equal(dollarsToCents('$1,815.50'), 181550);
  assert.ok(Number.isNaN(dollarsToCents('abc')));
});

test('revenue ladder never counts a proposal, draft invoice or void invoice as earned', () => {
  const r = revenueSummary({
    prospects: [{ stage: 'interested', est_value_cents: 100000 }, { stage: 'won', est_value_cents: 999 }],
    reviews: [{ status: 'proposed', fee_ex_gst_cents: 39500 }, { status: 'completed', fee_ex_gst_cents: 39500 }, { status: 'declined', fee_ex_gst_cents: 39500 }],
    memberships: [{ status: 'proposed', agreed_price_ex_gst_cents: 181500 }],
    invoices: [{ status: 'draft', amount_ex_gst_cents: 39500, gst_cents: 3950, paid_cents: 0 }, { status: 'void', amount_ex_gst_cents: 1000, gst_cents: 100, paid_cents: 0 }, { status: 'part_paid', amount_ex_gst_cents: 39500, gst_cents: 3950, paid_cents: 20000 }],
  });
  assert.deepEqual(r, { potential: 100000, quoted: 221000, approved: 39500, invoiced_ex: 39500, invoiced_inc: 43450, collected_ex: 18182, collected_inc: 20000, outstanding_inc: 23450 });
});

test('CSV parser handles quotes, commas, CRLF, BOM; writer neutralises formulas', () => {
  const rows = parseCsv('﻿business_name,notes\r\n"A, B Co","He said ""hi"""\r\nC Co,\r\n');
  assert.deepEqual(rows, [{ business_name: 'A, B Co', notes: 'He said "hi"' }, { business_name: 'C Co', notes: '' }]);
  assert.equal(toCsv([{ a: '=1+1', b: 'x,y' }], ['a', 'b']), "a,b\r\n'=1+1,\"x,y\"\r\n");
});

test('data persists across a Worker restart', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'crm-persist-'));
  const a = await startCrm({ persist: dir, dbName: 'persist-db' });
  const created = await a.call('POST', '/api/prospects', { business_name: 'Persistence Check Strata', source: 'manual' });
  await a.call('POST', `/api/prospects/${created.data.prospect.id}/followups`, { due_date: '2027-01-15', note: 'after restart' });
  await a.dispose();
  const b = await startCrm({ persist: dir, dbName: 'persist-db', withLeadsTable: false });
  try {
    const d = await b.call('GET', '/api/prospects/' + created.data.prospect.id);
    assert.equal(d.status, 200);
    assert.equal(d.data.prospect.business_name, 'Persistence Check Strata');
    assert.equal(d.data.prospect.next_follow_up, '2027-01-15');
    assert.equal(d.data.followups[0].note, 'after restart');
  } finally { await b.dispose(); fs.rmSync(dir, { recursive: true, force: true }); }
});

test('migration is additive and idempotent: re-running it changes nothing and never touches `leads`', () => {
  const sql = fs.readFileSync(new URL('../migrations/0001_revenue_engine.sql', import.meta.url), 'utf8');
  const code = sql.replace(/--.*$/gm, '');
  assert.ok(!/\bDROP\b|\bALTER\s+TABLE\s+leads\b|\bDELETE\b|\bUPDATE\s+leads\b|INSERT\s+INTO\s+leads/i.test(code));
  for (const m of code.matchAll(/CREATE (TABLE|INDEX|TRIGGER)\s+(\S+\s+\S+\s+\S+)/gi)) assert.match(m[2], /^IF NOT EXISTS/i, m[0]);
  assert.match(code, /INSERT OR IGNORE INTO crm_tiers/);
});
