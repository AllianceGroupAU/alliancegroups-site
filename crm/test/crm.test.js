import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { startCrm, sample } from './helpers.js';
import { brisbaneToday } from '../src/domain.js';

let c;
before(async () => { c = await startCrm(); });
after(async () => c.dispose());
const T = brisbaneToday();
const plusDays = n => brisbaneToday(Date.now() + n * 86400000);

// ---------------- Phase 2: leads ----------------
test('lead creation stores every field, normalises match keys and logs history', async () => {
  const r = await c.call('POST', '/api/prospects', sample({ contact_name: 'Pat Example', position: 'Strata Manager', business_type: 'Strata manager', website: 'https://www.example-strata.example.test/contact', service_area: 'Brisbane North', est_value: '1,185', notes: 'Met at job', priority: 'high' }));
  assert.equal(r.status, 201);
  const p = r.data.prospect;
  assert.equal(p.stage, 'identified');
  assert.equal(p.est_value_cents, 118500);
  assert.equal(p.phone_norm, '0400000001');
  assert.equal(p.website_domain, 'example-strata.example.test');
  assert.equal(p.date_identified, T);
  const d = await c.call('GET', '/api/prospects/' + p.id);
  assert.equal(d.data.activities[0].kind, 'created');
});

test('lead validation: required fields, bad email/phone, evidence for external sources, unverified property counts', async () => {
  const cases = [
    [{ source: 'manual' }, /Business name/],
    [{ business_name: 'A Co' }, /Source is required/],
    [{ business_name: 'A Co', source: 'manual', email: 'not-an-email' }, /Email/],
    [{ business_name: 'A Co', source: 'manual', phone: '12' }, /Phone/],
    [{ business_name: 'A Co', source: 'desk_research' }, /source URL/],
    [{ business_name: 'A Co', source: 'manual', managed_properties: 40 }, /verified/],
    [{ business_name: 'A Co', source: 'manual', verification_status: 'verified' }, /date/],
    [{ business_name: 'A Co', source: 'manual', stage: 'won' }, /cannot start as won/],
  ];
  for (const [body, re] of cases) {
    const r = await c.call('POST', '/api/prospects', body);
    assert.equal(r.status, 400, JSON.stringify(body));
    assert.match(r.data.error, re);
  }
  const ok = await c.call('POST', '/api/prospects', { business_name: 'Verified Count Co', source: 'desk_research', source_url: 'https://example.test/about', managed_properties: 40, managed_properties_verified: true, verification_status: 'desk_verified', verified_on: T });
  assert.equal(ok.status, 201);
  assert.equal(ok.data.prospect.managed_properties, 40);
});

test('duplicate detection: name variants, phone formats, email, website domain; override is logged', async () => {
  const variants = [
    { business_name: 'EXAMPLE STRATA', source: 'manual' },                       // same normalised name
    { business_name: 'Totally Different', source: 'manual', phone: '+61 400 000 001' }, // same phone, other format
    { business_name: 'Other Name', source: 'manual', email: 'OFFICE@example-strata.example.test' },
    { business_name: 'Third Name', source: 'manual', website: 'example-strata.example.test' },
  ];
  for (const v of variants) {
    const r = await c.call('POST', '/api/prospects', v);
    assert.equal(r.status, 409, JSON.stringify(v));
    assert.equal(r.data.duplicates[0].business_name, 'Example Strata Pty Ltd');
  }
  const forced = await c.call('POST', '/api/prospects', { ...variants[0], confirm_duplicate: true });
  assert.equal(forced.status, 201);
  const d = await c.call('GET', '/api/prospects/' + forced.data.prospect.id);
  assert.match(d.data.activities[0].detail, /despite possible duplicate/);
  await c.call('PATCH', '/api/prospects/' + forced.data.prospect.id, { archived: true });
});

test('lead editing updates fields, re-checks duplicates and records what changed', async () => {
  const a = (await c.call('POST', '/api/prospects', { business_name: 'Edit Me Body Corporate', source: 'referral' })).data.prospect;
  const r = await c.call('PATCH', '/api/prospects/' + a.id, { contact_name: 'Sam Example', suburb: 'Chermside', est_value: 395 });
  assert.equal(r.status, 200);
  assert.equal(r.data.prospect.contact_name, 'Sam Example');
  assert.equal(r.data.prospect.est_value_cents, 39500);
  const dup = await c.call('PATCH', '/api/prospects/' + a.id, { phone: '0400000001' });
  assert.equal(dup.status, 409);
  const d = await c.call('GET', '/api/prospects/' + a.id);
  assert.ok(d.data.activities.some(x => x.kind === 'edited' && /contact_name/.test(x.detail)));
});

test('search and filtering', async () => {
  const s = await c.call('GET', '/api/prospects?q=chermside');
  assert.deepEqual(s.data.prospects.map(p => p.business_name), ['Edit Me Body Corporate']);
  const hi = await c.call('GET', '/api/prospects?priority=high');
  assert.ok(hi.data.prospects.every(p => p.priority === 'high') && hi.data.prospects.length >= 1);
  const dv = await c.call('GET', '/api/prospects?verification=desk_verified');
  assert.deepEqual(dv.data.prospects.map(p => p.business_name), ['Verified Count Co']);
  const arch = await c.call('GET', '/api/prospects?q=EXAMPLE STRATA');
  assert.equal(arch.data.prospects.length, 1, 'archived duplicate hidden by default');
});

// ---------------- Phase 4: pipeline & follow-ups ----------------
test('pipeline movement: manual stage changes are logged; lost needs a reason', async () => {
  const p = (await c.call('POST', '/api/prospects', { business_name: 'Pipeline Mover Strata', source: 'job_site' })).data.prospect;
  for (const st of ['researching', 'contact_identified', 'conversation_started', 'interested']) {
    assert.equal((await c.call('PATCH', '/api/prospects/' + p.id, { stage: st })).status, 200);
  }
  const lostNoReason = await c.call('PATCH', '/api/prospects/' + p.id, { stage: 'lost' });
  assert.equal(lostNoReason.status, 400);
  const lost = await c.call('PATCH', '/api/prospects/' + p.id, { stage: 'lost', lost_reason: 'Uses an in-house panel' });
  assert.equal(lost.status, 200);
  const d = await c.call('GET', '/api/prospects/' + p.id);
  assert.equal(d.data.activities.filter(a => a.kind === 'stage_change').length, 5);
  const dash = await c.call('GET', '/api/dashboard');
  assert.ok(dash.data.metrics.conversations_started >= 1, 'history counts even after the prospect is lost');
  assert.ok(dash.data.views.lost.some(x => x.lost_reason === 'Uses an in-house panel'));
});

test('follow-ups: create, due-today/overdue views, complete, move; next_follow_up stays in sync', async () => {
  const p = (await c.call('POST', '/api/prospects', { business_name: 'Follow Up Property Group', source: 'manual' })).data.prospect;
  assert.equal((await c.call('POST', `/api/prospects/${p.id}/followups`, { due_date: 'tomorrow' })).status, 400);
  const f1 = (await c.call('POST', `/api/prospects/${p.id}/followups`, { due_date: T, note: 'Call re snapshot' })).data.followup;
  const f2 = (await c.call('POST', `/api/prospects/${p.id}/followups`, { due_date: plusDays(-2), note: 'Overdue one' })).data.followup;
  let d = (await c.call('GET', '/api/prospects/' + p.id)).data.prospect;
  assert.equal(d.next_follow_up, plusDays(-2));
  const dash = (await c.call('GET', '/api/dashboard')).data;
  assert.ok(dash.metrics.follow_ups_due_today >= 1 && dash.metrics.follow_ups_overdue >= 1);
  assert.ok(dash.views.priorities.some(x => x.type === 'follow_up' && x.prospect_id === p.id));
  const dueToday = (await c.call('GET', '/api/prospects?due=today')).data.prospects;
  assert.ok(dueToday.some(x => x.id === p.id));
  await c.call('PATCH', '/api/followups/' + f2.id, { status: 'done' });
  await c.call('PATCH', '/api/followups/' + f1.id, { due_date: plusDays(7) });
  d = (await c.call('GET', '/api/prospects/' + p.id)).data.prospect;
  assert.equal(d.next_follow_up, plusDays(7));
  assert.equal((await c.call('PATCH', '/api/followups/' + f2.id, { status: 'done' })).status, 400, 'closed follow-ups stay closed');
});

test('logging a call updates last contact and moves an untouched prospect to contact attempted', async () => {
  const p = (await c.call('POST', '/api/prospects', { business_name: 'Call Log Managers', source: 'manual' })).data.prospect;
  assert.equal((await c.call('POST', `/api/prospects/${p.id}/activities`, { kind: 'call', detail: 'Left voicemail' })).status, 201);
  const d = (await c.call('GET', '/api/prospects/' + p.id)).data.prospect;
  assert.equal(d.last_contact, T);
  assert.equal(d.stage, 'contact_attempted');
});

// ---------------- Phase 3: products, revenue ----------------
test('snapshot → $395 review → approval → invoice → payment: stages advance and revenue stays separated', async () => {
  const p = (await c.call('POST', '/api/prospects', { business_name: 'Revenue Path Strata', source: 'referral', est_value: 2000 })).data.prospect;
  const before = (await c.call('GET', '/api/dashboard')).data.revenue;

  const s = (await c.call('POST', `/api/prospects/${p.id}/snapshots`, { property_address: '1 Example St, Kedron QLD', property_type: 'Strata, 12 lots' })).data.snapshot;
  assert.equal((await c.call('GET', '/api/prospects/' + p.id)).data.prospect.stage, 'snapshot_offered');
  assert.equal((await c.call('PATCH', '/api/snapshots/' + s.id, { register_exists: 'maybe' })).status, 400);
  const sc = await c.call('PATCH', '/api/snapshots/' + s.id, { construction_era: '1970s', register_exists: 'yes', amp_exists: 'no', records_available: 'partial', wants_assistance: 'yes', status: 'completed' });
  assert.equal(sc.status, 200);
  assert.equal((await c.call('GET', '/api/prospects/' + p.id)).data.prospect.stage, 'snapshot_completed');
  const sdoc = await c.call('GET', '/doc/snapshot/' + s.id);
  assert.match(sdoc.data, /not a physical inspection, an asbestos register/);
  assert.match(sdoc.data, /No asbestos management plan was reported/);

  assert.equal((await c.call('POST', `/api/prospects/${p.id}/reviews`, { property_address: 'x', fee_ex_gst: 300 })).status, 400, 'fee floor is $395');
  const v = (await c.call('POST', `/api/prospects/${p.id}/reviews`, { property_address: '1 Example St, Kedron QLD', snapshot_id: s.id })).data.review;
  assert.equal(v.fee_ex_gst_cents, 39500);
  assert.equal(v.gst_cents, 3950);
  const prop = await c.call('GET', '/doc/proposal/' + v.id);
  assert.match(prop.data, /\$434\.50/);
  assert.match(prop.data, /cannot verify physical site conditions/);
  assert.equal((await c.call('GET', '/doc/findings/' + v.id)).status, 400, 'no findings report before approval');

  let rev = (await c.call('GET', '/api/dashboard')).data.revenue;
  assert.equal(rev.quoted - before.quoted, 39500);
  assert.equal(rev.approved - before.approved, 0, 'a proposal is not approved revenue');
  assert.equal(rev.invoiced_inc - before.invoiced_inc, 0);

  assert.equal((await c.call('PATCH', '/api/reviews/' + v.id, { status: 'approved' })).status, 400, 'cannot skip awaiting approval');
  await c.call('PATCH', '/api/reviews/' + v.id, { status: 'awaiting_approval' });
  assert.equal((await c.call('PATCH', '/api/reviews/' + v.id, { status: 'approved' })).status, 400, 'approval needs evidence');
  assert.equal((await c.call('PATCH', '/api/reviews/' + v.id, { status: 'approved', approval_evidence: 'Email 10 Dec from committee chair' })).status, 200);
  assert.equal((await c.call('GET', '/api/prospects/' + p.id)).data.prospect.stage, 'won');

  rev = (await c.call('GET', '/api/dashboard')).data.revenue;
  assert.equal(rev.approved - before.approved, 39500);
  assert.equal(rev.quoted - before.quoted, 0);
  assert.equal(rev.potential - before.potential, -200000, 'won prospects leave the potential estimate');

  const inv = (await c.call('POST', `/api/prospects/${p.id}/invoices`, { review_id: v.id, amount_ex_gst: 395, description: 'Document review' })).data.invoice;
  assert.equal(inv.status, 'draft');
  rev = (await c.call('GET', '/api/dashboard')).data.revenue;
  assert.equal(rev.invoiced_inc - before.invoiced_inc, 0, 'a draft invoice is not invoiced revenue');
  assert.equal((await c.call('PATCH', '/api/invoices/' + inv.id, { action: 'record_payment', paid_total_inc_gst: 100, paid_date: T, payment_reference: 'x' })).status, 400, 'no payment on a draft');
  assert.equal((await c.call('PATCH', '/api/invoices/' + inv.id, { action: 'issue', issued_date: T })).status, 400, 'issuing needs the invoice number');
  await c.call('PATCH', '/api/invoices/' + inv.id, { action: 'issue', invoice_number: 'TEST-0001', issued_date: T, due_date: plusDays(-1) });
  rev = (await c.call('GET', '/api/dashboard')).data;
  assert.equal(rev.revenue.invoiced_inc - before.invoiced_inc, 43450);
  assert.equal(rev.revenue.collected_inc - before.collected_inc, 0);
  assert.ok(rev.views.priorities.some(x => x.type === 'invoice'), 'overdue invoice surfaces in priorities');

  assert.equal((await c.call('PATCH', '/api/invoices/' + inv.id, { action: 'record_payment', paid_total_inc_gst: 200, paid_date: T })).status, 400, 'payment needs a reference');
  assert.equal((await c.call('PATCH', '/api/invoices/' + inv.id, { action: 'record_payment', paid_total_inc_gst: 500, paid_date: T, payment_reference: 'stmt' })).status, 400, 'cannot overpay');
  let pay = await c.call('PATCH', '/api/invoices/' + inv.id, { action: 'record_payment', paid_total_inc_gst: 200, paid_date: T, payment_reference: 'Bank statement line 10/12' });
  assert.equal(pay.data.invoice.status, 'part_paid');
  pay = await c.call('PATCH', '/api/invoices/' + inv.id, { action: 'record_payment', paid_total_inc_gst: '434.50', paid_date: T, payment_reference: 'Bank statement line 11/12' });
  assert.equal(pay.data.invoice.status, 'paid');
  assert.equal((await c.call('PATCH', '/api/invoices/' + inv.id, { action: 'void' })).status, 400, 'cannot void a paid invoice');
  rev = (await c.call('GET', '/api/dashboard')).data.revenue;
  assert.equal(rev.collected_inc - before.collected_inc, 43450);
  assert.equal(rev.collected_ex - before.collected_ex, 39500);
  assert.equal(rev.outstanding_inc - before.outstanding_inc, 0);

  // findings report
  assert.equal((await c.call('PATCH', '/api/reviews/' + v.id, { status: 'in_progress' })).status, 200);
  assert.equal((await c.call('PATCH', '/api/reviews/' + v.id, { status: 'completed' })).status, 400, 'completion needs findings');
  await c.call('PATCH', '/api/reviews/' + v.id, { review_date: T, documents_received: 'Asbestos register (2014)\nRemoval report (2019)', documents_not_supplied: 'Asbestos management plan', inconsistencies: 'Register lists eaves as removed; 2019 report covers bathroom only', next_steps: 'Ask the committee for the current AMP' });
  assert.equal((await c.call('PATCH', '/api/reviews/' + v.id, { status: 'completed' })).status, 200);
  const findings = await c.call('GET', '/doc/findings/' + v.id);
  assert.match(findings.data, /Removal report \(2019\)/);
  assert.match(findings.data, /Documents not supplied/);
  assert.match(findings.data, /cannot verify physical site conditions/);
  assert.equal((await c.call('PATCH', '/api/reviews/' + v.id, { next_steps: 'changed' })).status, 400, 'completed findings are locked');
  const dash = (await c.call('GET', '/api/dashboard')).data.metrics;
  assert.ok(dash.reviews_completed >= 1 && dash.snapshots_completed >= 1);
});

test('membership tiers: no invented prices; emergency response blocked until capacity AND terms verified', async () => {
  const { tiers } = (await c.call('GET', '/api/tiers')).data;
  assert.equal(tiers.length, 3);
  assert.ok(tiers.every(t => t.price_ex_gst_cents === null && t.emergency_response === 0));
  assert.equal((await c.call('PATCH', '/api/tiers/tier-3', { emergency_response: true })).status, 400);
  assert.equal((await c.call('PATCH', '/api/tiers/tier-3', { emergency_response: true, capacity_verified: true })).status, 400);
  // direct DB write is refused too (CHECK constraint)
  await assert.rejects(c.db.prepare("UPDATE crm_tiers SET emergency_response=1 WHERE id='tier-2'").run());
  const doc = (await c.call('GET', '/doc/membership')).data;
  assert.ok(!/24\s*\/\s*7|3-hour|three-hour/i.test(doc), 'comparison does not advertise unverified emergency response');
  assert.match(doc, /Quoted to suit portfolio/);
  const named = await c.call('PATCH', '/api/tiers/tier-1', { name: 'Shield Review', price_ex_gst: 395, billing_period: 'annual', features: ['Documentation support', 'Annual review'] });
  assert.equal(named.data.tier.price_ex_gst_cents, 39500);
});

test('membership records: proposal needs a price, activation needs agreement dates, renewals surface', async () => {
  const p = (await c.call('POST', '/api/prospects', { business_name: 'Member Prospect Pty Ltd', source: 'existing_customer' })).data.prospect;
  assert.equal((await c.call('POST', `/api/prospects/${p.id}/memberships`, { tier_id: 'tier-2', status: 'proposed' })).status, 400);
  const m = (await c.call('POST', `/api/prospects/${p.id}/memberships`, { tier_id: 'tier-2' })).data.membership;
  assert.equal(m.status, 'opportunity');
  assert.equal((await c.call('PATCH', '/api/memberships/' + m.id, { status: 'active' })).status, 400, 'cannot jump to active');
  await c.call('PATCH', '/api/memberships/' + m.id, { status: 'proposed', agreed_price_ex_gst: 1815 });
  assert.equal((await c.call('PATCH', '/api/memberships/' + m.id, { status: 'active' })).status, 400, 'activation needs dates');
  assert.equal((await c.call('PATCH', '/api/memberships/' + m.id, { status: 'active', start_date: T, renewal_date: plusDays(30) })).status, 200);
  const d = (await c.call('GET', '/api/dashboard')).data;
  assert.ok(d.metrics.membership_customers >= 1);
  assert.ok(d.views.membership_renewals.some(x => x.prospect_id === p.id));
  assert.equal((await c.call('GET', '/api/prospects/' + p.id)).data.prospect.stage, 'won');
});

// ---------------- Phase 5: drafts & approval ----------------
test('all ten templates render with correct business details and a recipient', async () => {
  const p = (await c.call('POST', '/api/prospects', { business_name: 'Template Check Strata', contact_name: 'Jordan Example', source: 'manual', email: 'jordan@template-check.example.test', phone: '0400 000 222' })).data.prospect;
  const { templates } = (await c.call('GET', '/api/me')).data;
  assert.equal(templates.length, 10);
  for (const t of templates) {
    const r = await c.call('POST', `/api/prospects/${p.id}/drafts`, { template_key: t.key });
    assert.equal(r.status, 201, t.key);
    const d = r.data.draft;
    assert.ok(d.body.includes('Alliance Building & Hazmat Group'), t.key);
    if (t.channel === 'email') {
      assert.equal(d.recipient, 'jordan@template-check.example.test');
      assert.ok(d.body.startsWith('Hi Jordan,'));
      assert.ok(d.body.includes('0403 126 276') && d.body.includes('info@alliancegroups.com.au'));
      assert.match(d.body, /unsubscribe/);
      assert.match(d.body, /Class B asbestos removal licence 2331898/);
    }
    assert.ok(!/class\s*a\b|qbcc|guarantee/i.test(d.body + d.subject), t.key + ' makes no unsupported claims');
    assert.equal(d.status, 'draft');
  }
});

test('no message can be sent or marked sent without explicit owner approval', async () => {
  const p = (await c.call('POST', '/api/prospects', { business_name: 'Approval Gate Strata', source: 'manual', email: 'gate@approval-gate.example.test' })).data.prospect;
  const d = (await c.call('POST', `/api/prospects/${p.id}/drafts`, { template_key: 'snapshot_invite' })).data.draft;
  // 1. no consent basis → cannot approve
  let r = await c.call('POST', `/api/drafts/${d.id}/approve`, {});
  assert.equal(r.status, 422);
  assert.ok(r.data.issues.some(i => /consent/i.test(i)));
  // 2. cannot mark an unapproved draft as sent (API)
  r = await c.call('POST', `/api/drafts/${d.id}/mark-sent`, {});
  assert.equal(r.status, 400);
  // 3. cannot do it straight in the database either (trigger)
  await assert.rejects(c.db.prepare("UPDATE crm_drafts SET status='sent_manually', sent_ms=1, approved_by='x', approved_ms=1 WHERE id=?").bind(d.id).run());
  // 4. unsupported claims block approval
  await c.call('PATCH', `/api/drafts/${d.id}`, { consent_basis: 'express', body: d.body + '\nWe guarantee you will pass your audit. Class A licensed.' });
  r = await c.call('POST', `/api/drafts/${d.id}/approve`, {});
  assert.equal(r.status, 422);
  assert.ok(r.data.issues.length >= 3);
  // 5. emergency promises blocked while no tier is verified
  await c.call('PATCH', `/api/drafts/${d.id}`, { body: d.body + '\nWe offer 24/7 response within 3 hours.' });
  r = await c.call('POST', `/api/drafts/${d.id}/approve`, {});
  assert.equal(r.status, 422);
  // 6. clean draft with consent → approved, records who approved
  await c.call('PATCH', `/api/drafts/${d.id}`, { body: d.body });
  r = await c.call('POST', `/api/drafts/${d.id}/approve`, {});
  assert.equal(r.status, 200, JSON.stringify(r.data));
  assert.equal(r.data.draft.status, 'approved');
  assert.equal(r.data.draft.approved_by, 'owner@example.test');
  // 7. approved drafts are locked
  assert.equal((await c.call('PATCH', `/api/drafts/${d.id}`, { body: 'changed' })).status, 400);
  await assert.rejects(c.db.prepare("UPDATE crm_drafts SET body='changed' WHERE id=?").bind(d.id).run());
  // 8. Liam records that he sent it himself
  r = await c.call('POST', `/api/drafts/${d.id}/mark-sent`, {});
  assert.equal(r.data.draft.status, 'sent_manually');
  const pd = (await c.call('GET', '/api/prospects/' + p.id)).data;
  assert.equal(pd.prospect.last_contact, T);
  assert.ok(pd.activities.some(a => a.kind === 'email_manual' && /Liam sent approved email/.test(a.detail)));
  // 9. a sent draft can never change again
  await assert.rejects(c.db.prepare("UPDATE crm_drafts SET status='approved' WHERE id=?").bind(d.id).run());
  // 10. phone scripts are never "sent"
  const ph = (await c.call('POST', `/api/prospects/${p.id}/drafts`, { template_key: 'phone_intro' })).data.draft;
  await c.call('PATCH', `/api/drafts/${ph.id}`, { consent_basis: 'not_applicable' });
  assert.equal((await c.call('POST', `/api/drafts/${ph.id}/approve`, {})).status, 200);
  assert.equal((await c.call('POST', `/api/drafts/${ph.id}/mark-sent`, {})).status, 400);
  // 11. no route exists that sends anything
  for (const path of [`/api/drafts/${d.id}/send`, '/api/send', '/api/email', '/api/sms']) assert.equal((await c.call('POST', path, {})).status, 404, path);
});

test('drafts without an email address cannot be approved (recipient must be identified)', async () => {
  const p = (await c.call('POST', '/api/prospects', { business_name: 'No Email Strata', source: 'manual' })).data.prospect;
  const d = (await c.call('POST', `/api/prospects/${p.id}/drafts`, { template_key: 'permission_email' })).data.draft;
  assert.ok(d.body.startsWith('Hello No Email Strata team,'));
  await c.call('PATCH', `/api/drafts/${d.id}`, { consent_basis: 'express' });
  const r = await c.call('POST', `/api/drafts/${d.id}/approve`, {});
  assert.equal(r.status, 422);
  assert.ok(r.data.issues.some(i => /recipient/i.test(i)));
});

// ---------------- CSV, website enquiries ----------------
test('CSV import: preview, duplicates (DB and in-file), invalid rows, stage guard; export round-trip', async () => {
  const csv = [
    'business_name,source,source_url,phone,email,suburb,verification_status,verified_on,stage,notes',
    'CSV Strata One,desk_research,https://csv-one.example.test/contact,0400 000 301,,Toowong,desk_verified,' + T + ',identified,"has, comma"',
    'CSV Strata Two,directory,,0400 000 302,,,,,,',
    'Example Strata,manual,,,,,,,,',
    'CSV Strata One Pty Ltd,manual,,,,,,,,',
    'CSV Strata Three,manual,,,,,,,won,',
    '=HYPERLINK("http://evil"),manual,,,,,,,,',
  ].join('\n');
  const prev = await c.call('POST', '/api/prospects/import', { csv });
  assert.equal(prev.data.dry_run, true);
  assert.deepEqual(prev.data.summary, { ready: 2, created: 0, duplicate: 2, invalid: 2 });
  assert.equal((await c.call('GET', '/api/prospects?q=CSV Strata')).data.prospects.length, 0, 'preview writes nothing');
  const imp = await c.call('POST', '/api/prospects/import', { csv, dry_run: false });
  assert.equal(imp.data.summary.created, 2);
  const exp = await c.call('GET', '/api/prospects/export.csv');
  assert.equal(exp.status, 200);
  assert.match(exp.headers.get('content-disposition'), /alliance-prospects-/);
  assert.match(exp.data, /CSV Strata One,.*"has, comma"/);
  assert.match(exp.data, /'=HYPERLINK/, 'formula injection neutralised on export');
});

test('website enquiries are read-only and can be promoted once', async () => {
  await c.db.prepare("INSERT INTO leads (id,created_at,name,email,phone,service,site_address,urgency,message) VALUES ('test-lead-1','2026-12-09T22:00:00Z','Test Enquirer','enquirer@example.test','0400 000 999','Asbestos','5 Test St','Normal','Fictional test enquiry')").run();
  const l = (await c.call('GET', '/api/website-leads')).data.leads;
  assert.equal(l[0].id, 'test-lead-1');
  const pr = await c.call('POST', '/api/website-leads/test-lead-1/promote', {});
  assert.equal(pr.status, 201);
  const again = await c.call('POST', '/api/website-leads/test-lead-1/promote', {});
  assert.equal(again.data.already, true);
  const p = (await c.call('GET', '/api/prospects/' + pr.data.prospect_id)).data.prospect;
  assert.equal(p.source, 'website_enquiry');
  assert.equal(p.website_lead_id, 'test-lead-1');
  const lead = await c.db.prepare("SELECT * FROM leads WHERE id='test-lead-1'").first();
  assert.equal(lead.message, 'Fictional test enquiry', 'website lead row untouched');
});

test('all six commercial documents render with brand, real logo and safe wording', async () => {
  const p = (await c.call('GET', '/api/prospects?q=Revenue Path')).data.prospects[0];
  for (const path of ['/doc/overview', '/doc/snapshot-form', '/doc/membership', '/doc/onboarding', '/doc/onboarding/' + p.id]) {
    const r = await c.call('GET', path);
    assert.equal(r.status, 200, path);
    assert.match(r.data, /data:image\/png;base64,/);
    assert.match(r.data, /WorkSafe QLD Class B asbestos removal licence 2331898/);
    assert.match(r.data, /0403 126 276/);
    assert.ok(!/class\s*a\b|qbcc|guarantee(?!s? any)/i.test(r.data.replace(/does not guarantee any/gi, '')), path + ' has no unsupported claims');
  }
  const ov = (await c.call('GET', '/doc/overview')).data;
  assert.match(ov, /data:image\/jpeg;base64,/);
  assert.match(ov, /\$395\.00/);
});

test('the Phase 6 research file imports cleanly: 8 candidates, all at Identified, none invalid', async () => {
  const fs = await import('node:fs');
  const csv = fs.readFileSync(new URL('../data/prospect-research-2026-12-10.csv', import.meta.url), 'utf8');
  const r = await c.call('POST', '/api/prospects/import', { csv });
  assert.equal(r.status, 200);
  assert.deepEqual(r.data.summary, { ready: 8, created: 0, duplicate: 0, invalid: 0 }, JSON.stringify(r.data.results.filter(x => x.status !== 'ready')));
  assert.ok(!/contact_name/.test(csv.split('\n')[0]), 'no individual contact names');
});
