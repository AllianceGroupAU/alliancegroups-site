// Alliance Compliance Shield Revenue Engine — private Cloudflare Worker.
// Every route (UI, API, documents) sits behind Cloudflare Access AND an in-Worker JWT check.
// This Worker has NO email, SMS or payment binding. It cannot send messages or move money.
import { verifyAccess } from './auth.js';
import {
  STAGES, STAGE_KEYS, CLOSED_STAGES, advanceStage, brisbaneToday, isIsoDate, matchKeys, duplicateReasons,
  dollarsToCents, gstOf, revenueSummary, invoiceStatusForPayment, lintDraft, parseCsv, toCsv,
  PROSPECT_EXPORT_COLUMNS, normEmail, normPhone, BUSINESS,
} from './domain.js';
import { TEMPLATES, renderTemplate } from './templates.js';
import { overviewDoc, snapshotDoc, proposalDoc, findingsDoc, membershipDoc, onboardingDoc } from './documents.js';
import { UI } from './ui.generated.js';

const SECURITY_HEADERS = {
  'Cache-Control': 'no-store',
  'X-Robots-Tag': 'noindex, nofollow',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
};

class HttpError extends Error { constructor(status, message, extra = {}) { super(message); this.status = status; this.extra = extra; } }
const bad = (msg, extra) => { throw new HttpError(400, msg, extra); };

function respond(body, status = 200, type = 'application/json; charset=utf-8', extra = {}) {
  return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status, headers: { 'Content-Type': type, ...SECURITY_HEADERS, ...extra } });
}
const json = (b, s = 200) => respond(b, s);
const html = (b) => respond(b, 200, 'text/html; charset=utf-8');

const PROSPECT_SOURCES = ['manual', 'website_enquiry', 'job_site', 'referral', 'existing_customer', 'desk_research', 'directory'];
const EXTERNAL_SOURCES = new Set(['desk_research', 'directory']);
const VERIFICATION = ['unverified', 'desk_verified', 'verified', 'rejected'];
const PRIORITIES = ['high', 'medium', 'low'];
const IMPORT_STAGES = new Set(['identified', 'researching', 'contact_identified', 'future_follow_up']);
const ACTIVITY_KINDS = ['note', 'call', 'meeting', 'email_manual', 'sms_manual', 'site_visit'];
const CONTACT_KINDS = new Set(['call', 'meeting', 'email_manual', 'sms_manual', 'site_visit']);
const STAGE_ORDER = Object.fromEntries(STAGE_KEYS.map((k, i) => [k, i]));

const uid = () => crypto.randomUUID();
const str = (v, max = 500) => String(v ?? '').trim().slice(0, max);
const today = () => brisbaneToday();

async function readJson(request) {
  const text = await request.text();
  if (text.length > 1_000_000) throw new HttpError(413, 'Request too large.');
  if (!text) return {};
  try { const v = JSON.parse(text); if (v && typeof v === 'object' && !Array.isArray(v)) return v; } catch {}
  bad('Body must be a JSON object.');
}

// ---------------- data helpers ----------------
async function getProspect(env, id) {
  const p = await env.DB.prepare('SELECT * FROM crm_prospects WHERE id=?').bind(id).first();
  if (!p) throw new HttpError(404, 'Prospect not found.');
  return p;
}
function activityStmt(env, prospectId, kind, detail, actor) {
  return env.DB.prepare('INSERT INTO crm_activities(id,prospect_id,kind,detail,actor,created_ms) VALUES(?,?,?,?,?,?)')
    .bind(uid(), prospectId, kind, str(detail, 4000), actor, Date.now());
}
async function setStage(env, p, target, actor, why) {
  const next = advanceStage(p.stage, target);
  if (next === p.stage) return p.stage;
  await env.DB.batch([
    env.DB.prepare('UPDATE crm_prospects SET stage=?,updated_ms=? WHERE id=?').bind(next, Date.now(), p.id),
    activityStmt(env, p.id, 'stage_change', `${p.stage} → ${next} (${why})`, actor),
  ]);
  p.stage = next;
  return next;
}
async function refreshNextFollowUp(env, prospectId) {
  await env.DB.prepare(`UPDATE crm_prospects SET next_follow_up=COALESCE((SELECT MIN(due_date) FROM crm_followups WHERE prospect_id=? AND status='open'),''),updated_ms=? WHERE id=?`)
    .bind(prospectId, Date.now(), prospectId).run();
}
async function emergencyVerified(env) {
  const r = await env.DB.prepare('SELECT COUNT(*) n FROM crm_tiers WHERE active=1 AND emergency_response=1 AND capacity_verified=1 AND terms_verified=1').first();
  return (r?.n || 0) > 0;
}

// ---------------- prospect validation & duplicates ----------------
function cleanProspect(input, { partial = false, existing = null } = {}) {
  const out = {};
  const has = k => Object.prototype.hasOwnProperty.call(input, k);
  const take = (k, max = 300) => { if (has(k)) out[k] = str(input[k], max); };
  ['business_name', 'contact_name', 'position', 'business_type', 'phone', 'email', 'website', 'suburb', 'service_area', 'source', 'source_url', 'lost_reason'].forEach(k => take(k));
  take('notes', 8000);
  if (!partial || has('business_name')) {
    if (!out.business_name || out.business_name.length < 2) bad('Business name is required.');
  }
  if (!partial || has('source')) {
    if (!PROSPECT_SOURCES.includes(out.source)) bad(`Source is required: one of ${PROSPECT_SOURCES.join(', ')}.`);
  }
  if (out.email && !normEmail(out.email)) bad('Email address is not valid.');
  if (out.phone && !normPhone(out.phone)) bad('Phone number is not valid.');
  if (out.source_url && !/^https?:\/\/[^\s]+$/i.test(out.source_url)) bad('Source URL must start with http:// or https://.');
  const source = out.source ?? existing?.source;
  const sourceUrl = out.source_url ?? existing?.source_url ?? '';
  if (EXTERNAL_SOURCES.has(source) && !sourceUrl) bad('Externally sourced prospects need a source URL (evidence of where they were found).');
  if (has('verification_status')) {
    if (!VERIFICATION.includes(input.verification_status)) bad('Invalid verification status.');
    out.verification_status = input.verification_status;
  }
  if (has('verified_on')) { if (input.verified_on && !isIsoDate(input.verified_on)) bad('Verified date must be YYYY-MM-DD.'); out.verified_on = str(input.verified_on, 10); }
  const vstatus = out.verification_status ?? existing?.verification_status ?? 'unverified';
  const von = out.verified_on ?? existing?.verified_on ?? '';
  if ((vstatus === 'verified' || vstatus === 'desk_verified') && !von) bad('Record the date the prospect was verified.');
  if (has('managed_properties_verified')) out.managed_properties_verified = input.managed_properties_verified ? 1 : 0;
  if (has('managed_properties')) {
    const raw = input.managed_properties;
    if (raw === '' || raw === null) out.managed_properties = null;
    else {
      const n = Number(raw);
      if (!Number.isInteger(n) || n < 0 || n > 100000) bad('Managed properties must be a whole number.');
      out.managed_properties = n;
    }
  }
  const mpv = out.managed_properties_verified ?? existing?.managed_properties_verified ?? 0;
  const mp = has('managed_properties') ? out.managed_properties : existing?.managed_properties ?? null;
  if (mp !== null && mp !== undefined && !mpv) bad('Only record the number of managed properties once it has been verified (tick "verified").');
  for (const k of ['date_identified', 'last_contact']) {
    if (has(k)) { if (input[k] && !isIsoDate(input[k])) bad(`${k} must be YYYY-MM-DD.`); out[k] = str(input[k], 10); }
  }
  if (has('stage')) { if (!STAGE_KEYS.includes(input.stage)) bad('Invalid stage.'); out.stage = input.stage; }
  if (has('priority')) { if (!PRIORITIES.includes(input.priority)) bad('Invalid priority.'); out.priority = input.priority; }
  if (has('est_value')) {
    const c = dollarsToCents(input.est_value);
    if (Number.isNaN(c)) bad('Estimated value must be a dollar amount.');
    out.est_value_cents = c ?? 0;
  }
  const stage = out.stage ?? existing?.stage;
  const lostReason = out.lost_reason ?? existing?.lost_reason ?? '';
  if (stage === 'lost' && !lostReason) bad('Record why the opportunity was lost.');
  return out;
}

async function findDuplicates(env, keys, excludeId = '') {
  const conds = []; const binds = [];
  for (const k of ['business_name_norm', 'phone_norm', 'email_norm', 'website_domain']) if (keys[k]) { conds.push(`${k}=?`); binds.push(keys[k]); }
  if (!conds.length) return [];
  const rows = (await env.DB.prepare(`SELECT id,business_name,business_name_norm,phone_norm,email_norm,website_domain,stage FROM crm_prospects WHERE archived=0 AND id<>? AND (${conds.join(' OR ')}) LIMIT 20`).bind(excludeId, ...binds).all()).results;
  return rows.map(r => ({ id: r.id, business_name: r.business_name, stage: r.stage, reasons: duplicateReasons(keys, r) })).filter(r => r.reasons.length);
}

async function insertProspect(env, data, actor, { activityDetail = 'Prospect created' } = {}) {
  const now = Date.now();
  const keys = matchKeys(data);
  const row = {
    id: uid(), business_name: data.business_name, contact_name: data.contact_name || '', position: data.position || '',
    business_type: data.business_type || '', phone: data.phone || '', email: data.email || '', website: data.website || '',
    suburb: data.suburb || '', service_area: data.service_area || '', managed_properties: data.managed_properties ?? null,
    managed_properties_verified: data.managed_properties_verified || 0, source: data.source, source_url: data.source_url || '',
    verification_status: data.verification_status || 'unverified', verified_on: data.verified_on || '',
    date_identified: data.date_identified || today(), last_contact: data.last_contact || '', next_follow_up: '',
    stage: data.stage || 'identified', priority: data.priority || 'medium', est_value_cents: data.est_value_cents || 0,
    notes: data.notes || '', lost_reason: data.lost_reason || '', website_lead_id: data.website_lead_id || '', archived: 0,
    created_ms: now, updated_ms: now, ...keys,
  };
  const cols = Object.keys(row);
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO crm_prospects(${cols.join(',')}) VALUES(${cols.map(() => '?').join(',')})`).bind(...cols.map(c => row[c])),
    activityStmt(env, row.id, 'created', `${activityDetail} (source: ${row.source}${row.source_url ? ', ' + row.source_url : ''})`, actor),
  ]);
  return row;
}

// ---------------- route handlers ----------------
async function listProspects(env, url) {
  const where = []; const binds = [];
  if (url.searchParams.get('archived') !== '1') where.push('archived=0');
  const q = str(url.searchParams.get('q'), 100);
  if (q) { where.push('(business_name LIKE ? OR contact_name LIKE ? OR suburb LIKE ? OR email LIKE ? OR phone LIKE ? OR notes LIKE ? OR service_area LIKE ?)'); binds.push(...Array(7).fill(`%${q}%`)); }
  const stage = url.searchParams.get('stage'); if (stage && STAGE_KEYS.includes(stage)) { where.push('stage=?'); binds.push(stage); }
  const pr = url.searchParams.get('priority'); if (pr && PRIORITIES.includes(pr)) { where.push('priority=?'); binds.push(pr); }
  const vs = url.searchParams.get('verification'); if (vs && VERIFICATION.includes(vs)) { where.push('verification_status=?'); binds.push(vs); }
  const src = url.searchParams.get('source'); if (src && PROSPECT_SOURCES.includes(src)) { where.push('source=?'); binds.push(src); }
  const due = url.searchParams.get('due');
  if (due === 'today') { where.push("next_follow_up<>'' AND next_follow_up<=?"); binds.push(today()); }
  if (due === 'overdue') { where.push("next_follow_up<>'' AND next_follow_up<?"); binds.push(today()); }
  const sql = `SELECT * FROM crm_prospects ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY CASE priority WHEN 'high' THEN 0 WHEN 'medium' THEN 1 ELSE 2 END, CASE WHEN next_follow_up='' THEN '9999' ELSE next_follow_up END, updated_ms DESC LIMIT 500`;
  return json({ prospects: (await env.DB.prepare(sql).bind(...binds).all()).results });
}

async function prospectDetail(env, id) {
  const p = await getProspect(env, id);
  const q = (sql) => env.DB.prepare(sql).bind(id).all().then(r => r.results);
  const [activities, followups, snapshots, reviews, drafts, invoices, memberships] = await Promise.all([
    q('SELECT * FROM crm_activities WHERE prospect_id=? ORDER BY created_ms DESC LIMIT 200'),
    q('SELECT * FROM crm_followups WHERE prospect_id=? ORDER BY status, due_date'),
    q('SELECT * FROM crm_snapshots WHERE prospect_id=? ORDER BY created_ms DESC'),
    q('SELECT * FROM crm_reviews WHERE prospect_id=? ORDER BY proposed_ms DESC'),
    q('SELECT * FROM crm_drafts WHERE prospect_id=? ORDER BY created_ms DESC'),
    q('SELECT * FROM crm_invoices WHERE prospect_id=? ORDER BY created_ms DESC'),
    q('SELECT m.*, t.name AS tier_name FROM crm_memberships m JOIN crm_tiers t ON t.id=m.tier_id WHERE m.prospect_id=? ORDER BY m.created_ms DESC'),
  ]);
  return json({ prospect: p, activities, followups, snapshots, reviews, drafts, invoices, memberships });
}

async function createProspect(env, body, actor) {
  const data = cleanProspect(body);
  if (data.stage && CLOSED_STAGES.has(data.stage)) bad('New prospects cannot start as won or lost.');
  const dups = await findDuplicates(env, matchKeys(data));
  if (dups.length && body.confirm_duplicate !== true) throw new HttpError(409, 'Possible duplicate.', { duplicates: dups });
  const row = await insertProspect(env, data, actor, { activityDetail: dups.length ? `Prospect created despite possible duplicate of ${dups.map(d => d.business_name).join(', ')}` : 'Prospect created' });
  return json({ prospect: row }, 201);
}

async function updateProspect(env, id, body, actor) {
  const p = await getProspect(env, id);
  const data = cleanProspect(body, { partial: true, existing: p });
  if (Object.prototype.hasOwnProperty.call(body, 'archived')) data.archived = body.archived ? 1 : 0;
  if (!Object.keys(data).length) bad('Nothing to update.');
  const merged = { ...p, ...data };
  const keys = matchKeys(merged);
  if (['business_name', 'phone', 'email', 'website'].some(k => k in data)) {
    const dups = await findDuplicates(env, keys, id);
    if (dups.length && body.confirm_duplicate !== true) throw new HttpError(409, 'Possible duplicate.', { duplicates: dups });
  }
  Object.assign(data, keys, { updated_ms: Date.now() });
  const cols = Object.keys(data);
  const stmts = [env.DB.prepare(`UPDATE crm_prospects SET ${cols.map(c => c + '=?').join(',')} WHERE id=?`).bind(...cols.map(c => data[c]), id)];
  if (data.stage && data.stage !== p.stage) stmts.push(activityStmt(env, id, 'stage_change', `${p.stage} → ${data.stage} (manual)${data.stage === 'lost' ? ': ' + merged.lost_reason : ''}`, actor));
  const changed = cols.filter(c => !['updated_ms', 'stage', 'business_name_norm', 'phone_norm', 'email_norm', 'website_domain'].includes(c) && String(p[c] ?? '') !== String(data[c] ?? ''));
  if (changed.length) stmts.push(activityStmt(env, id, 'edited', `Updated: ${changed.join(', ')}`, actor));
  await env.DB.batch(stmts);
  return json({ prospect: await getProspect(env, id) });
}

async function addActivity(env, id, body, actor) {
  const p = await getProspect(env, id);
  if (!ACTIVITY_KINDS.includes(body.kind)) bad(`Activity kind must be one of ${ACTIVITY_KINDS.join(', ')}.`);
  const detail = str(body.detail, 4000);
  if (!detail) bad('Describe what happened.');
  const date = body.date ? str(body.date, 10) : today();
  if (!isIsoDate(date)) bad('Date must be YYYY-MM-DD.');
  const stmts = [activityStmt(env, id, body.kind, `${date}: ${detail}`, actor)];
  if (CONTACT_KINDS.has(body.kind) && date > (p.last_contact || '')) stmts.push(env.DB.prepare('UPDATE crm_prospects SET last_contact=?,updated_ms=? WHERE id=?').bind(date, Date.now(), id));
  await env.DB.batch(stmts);
  if (CONTACT_KINDS.has(body.kind)) await setStage(env, p, 'contact_attempted', actor, 'contact logged');
  return json({ ok: true }, 201);
}

async function addFollowUp(env, id, body, actor) {
  await getProspect(env, id);
  if (!isIsoDate(body.due_date)) bad('Follow-up date must be YYYY-MM-DD.');
  const f = { id: uid(), due_date: body.due_date, note: str(body.note, 1000) };
  await env.DB.batch([
    env.DB.prepare('INSERT INTO crm_followups(id,prospect_id,due_date,note,status,created_ms) VALUES(?,?,?,?,?,?)').bind(f.id, id, f.due_date, f.note, 'open', Date.now()),
    activityStmt(env, id, 'follow_up_set', `Follow-up ${f.due_date}${f.note ? ': ' + f.note : ''}`, actor),
  ]);
  await refreshNextFollowUp(env, id);
  return json({ followup: f }, 201);
}

async function updateFollowUp(env, fid, body, actor) {
  const f = await env.DB.prepare('SELECT * FROM crm_followups WHERE id=?').bind(fid).first();
  if (!f) throw new HttpError(404, 'Follow-up not found.');
  if (f.status !== 'open') bad('This follow-up is already closed.');
  if (body.status && ['done', 'cancelled'].includes(body.status)) {
    await env.DB.batch([
      env.DB.prepare('UPDATE crm_followups SET status=?,closed_ms=? WHERE id=?').bind(body.status, Date.now(), fid),
      activityStmt(env, f.prospect_id, 'follow_up_' + body.status, `Follow-up ${f.due_date} ${body.status}${body.note ? ': ' + str(body.note, 1000) : ''}`, actor),
    ]);
  } else if (body.due_date) {
    if (!isIsoDate(body.due_date)) bad('Follow-up date must be YYYY-MM-DD.');
    await env.DB.batch([
      env.DB.prepare('UPDATE crm_followups SET due_date=? WHERE id=?').bind(body.due_date, fid),
      activityStmt(env, f.prospect_id, 'follow_up_moved', `Follow-up moved ${f.due_date} → ${body.due_date}`, actor),
    ]);
  } else bad('Set status (done/cancelled) or a new due_date.');
  await refreshNextFollowUp(env, f.prospect_id);
  return json({ ok: true });
}

// ----- Product A: snapshots
const SNAP_ENUMS = { register_exists: ['yes', 'no', 'unknown'], amp_exists: ['yes', 'no', 'unknown'], previous_asbestos_work: ['yes', 'no', 'unknown'], records_available: ['yes', 'no', 'partial', 'unknown'], wants_assistance: ['yes', 'no', 'unknown'] };
function cleanSnapshot(body, partial) {
  const out = {};
  const has = k => Object.prototype.hasOwnProperty.call(body, k);
  for (const k of ['property_name', 'property_address', 'property_type', 'construction_era', 'managed_by']) if (has(k)) out[k] = str(body[k], 300);
  if (has('notes')) out.notes = str(body.notes, 4000);
  if (has('last_review_date')) { if (body.last_review_date && !isIsoDate(body.last_review_date)) bad('Last review date must be YYYY-MM-DD.'); out.last_review_date = str(body.last_review_date, 10); }
  for (const [k, allowed] of Object.entries(SNAP_ENUMS)) if (has(k)) { if (!allowed.includes(body[k])) bad(`${k} must be one of ${allowed.join(', ')}.`); out[k] = body[k]; }
  if (!partial && !out.property_address) bad('Property address is required.');
  if (partial && has('property_address') && !out.property_address) bad('Property address cannot be blank.');
  return out;
}
async function createSnapshot(env, id, body, actor) {
  const p = await getProspect(env, id);
  const s = { id: uid(), prospect_id: id, ...cleanSnapshot(body, false), status: 'offered', created_ms: Date.now() };
  const cols = Object.keys(s);
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO crm_snapshots(${cols.join(',')}) VALUES(${cols.map(() => '?').join(',')})`).bind(...cols.map(c => s[c])),
    activityStmt(env, id, 'snapshot_offered', `Snapshot offered for ${s.property_address}`, actor),
  ]);
  await setStage(env, p, 'snapshot_offered', actor, 'snapshot offered');
  return json({ snapshot: await env.DB.prepare('SELECT * FROM crm_snapshots WHERE id=?').bind(s.id).first() }, 201);
}
async function updateSnapshot(env, sid, body, actor) {
  const s = await env.DB.prepare('SELECT * FROM crm_snapshots WHERE id=?').bind(sid).first();
  if (!s) throw new HttpError(404, 'Snapshot not found.');
  if (s.status === 'completed' && !body.reopen) bad('Snapshot is completed. Create a new one for changes.');
  const data = cleanSnapshot(body, true);
  const stmts = [];
  if (body.status) {
    if (!['completed', 'declined'].includes(body.status)) bad('Status must be completed or declined.');
    data.status = body.status;
    if (body.status === 'completed') data.completed_ms = Date.now();
    stmts.push(activityStmt(env, s.prospect_id, 'snapshot_' + body.status, `Snapshot ${body.status} for ${data.property_address || s.property_address}`, actor));
  }
  if (!Object.keys(data).length) bad('Nothing to update.');
  const cols = Object.keys(data);
  stmts.unshift(env.DB.prepare(`UPDATE crm_snapshots SET ${cols.map(c => c + '=?').join(',')} WHERE id=?`).bind(...cols.map(c => data[c]), sid));
  await env.DB.batch(stmts);
  if (data.status === 'completed') await setStage(env, await getProspect(env, s.prospect_id), 'snapshot_completed', actor, 'snapshot completed');
  return json({ snapshot: await env.DB.prepare('SELECT * FROM crm_snapshots WHERE id=?').bind(sid).first() });
}

// ----- Product B: document reviews
const REVIEW_FLOW = {
  proposed: ['awaiting_approval', 'declined', 'withdrawn'],
  awaiting_approval: ['approved', 'declined', 'withdrawn'],
  approved: ['in_progress', 'withdrawn'],
  in_progress: ['completed'],
  completed: [], declined: [], withdrawn: [],
};
const FINDING_FIELDS = ['documents_received', 'documents_not_supplied', 'inconsistencies', 'clarifications', 'next_steps', 'limitations'];
async function createReview(env, id, body, actor) {
  const p = await getProspect(env, id);
  const address = str(body.property_address, 300);
  if (!address) bad('Property address is required.');
  let fee = BUSINESS.reviewFeeCents;
  if (body.fee_ex_gst !== undefined && body.fee_ex_gst !== '') {
    fee = dollarsToCents(body.fee_ex_gst);
    if (Number.isNaN(fee) || fee < BUSINESS.reviewFeeCents) bad('Review fee starts at $395 + GST.');
  }
  if (body.snapshot_id) {
    const s = await env.DB.prepare('SELECT id FROM crm_snapshots WHERE id=? AND prospect_id=?').bind(body.snapshot_id, id).first();
    if (!s) bad('Snapshot does not belong to this prospect.');
  }
  const v = { id: uid(), prospect_id: id, snapshot_id: str(body.snapshot_id, 64), property_address: address, fee_ex_gst_cents: fee, gst_cents: gstOf(fee), status: 'proposed', scope_notes: str(body.scope_notes, 2000), proposed_ms: Date.now() };
  const cols = Object.keys(v);
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO crm_reviews(${cols.join(',')}) VALUES(${cols.map(() => '?').join(',')})`).bind(...cols.map(c => v[c])),
    activityStmt(env, id, 'review_proposed', `Document review proposed for ${address} at $${(fee / 100).toFixed(2)} + GST`, actor),
  ]);
  await setStage(env, p, 'review_proposed', actor, 'review proposed');
  return json({ review: await env.DB.prepare('SELECT * FROM crm_reviews WHERE id=?').bind(v.id).first() }, 201);
}
async function updateReview(env, rid, body, actor) {
  const v = await env.DB.prepare('SELECT * FROM crm_reviews WHERE id=?').bind(rid).first();
  if (!v) throw new HttpError(404, 'Review not found.');
  const data = {}; const stmts = [];
  if (body.fee_ex_gst !== undefined) {
    if (v.status !== 'proposed') bad('Fee can only change while the review is still a proposal.');
    const fee = dollarsToCents(body.fee_ex_gst);
    if (Number.isNaN(fee) || fee === null || fee < BUSINESS.reviewFeeCents) bad('Review fee starts at $395 + GST.');
    data.fee_ex_gst_cents = fee; data.gst_cents = gstOf(fee);
  }
  if (body.scope_notes !== undefined) { if (v.status !== 'proposed') bad('Scope can only change while the review is still a proposal.'); data.scope_notes = str(body.scope_notes, 2000); }
  if (body.approval_evidence !== undefined) data.approval_evidence = str(body.approval_evidence, 500);
  for (const k of FINDING_FIELDS) if (body[k] !== undefined) {
    if (!['approved', 'in_progress'].includes(v.status)) bad('Findings can only be recorded once the review is approved and before it is completed.');
    data[k] = str(body[k], 8000);
  }
  if (body.review_date !== undefined) { if (body.review_date && !isIsoDate(body.review_date)) bad('Review date must be YYYY-MM-DD.'); data.review_date = str(body.review_date, 10); }
  const merged = { ...v, ...data };
  if (body.status && body.status !== v.status) {
    if (!REVIEW_FLOW[v.status].includes(body.status)) bad(`A review cannot move from ${v.status} to ${body.status}.`);
    if (body.status === 'approved' && !merged.approval_evidence) bad('Record the customer approval (e.g. "email 12 Dec from J. Smith", PO number) before marking approved.');
    if (body.status === 'completed' && (!merged.review_date || !merged.documents_received)) bad('A completed review needs a review date and the documents received.');
    data.status = body.status;
    if (body.status === 'approved') data.approved_ms = Date.now();
    if (body.status === 'completed') data.completed_ms = Date.now();
    stmts.push(activityStmt(env, v.prospect_id, 'review_' + body.status, `Document review (${v.property_address}) ${v.status} → ${body.status}${body.status === 'approved' ? ': ' + merged.approval_evidence : ''}`, actor));
  }
  if (!Object.keys(data).length) bad('Nothing to update.');
  const cols = Object.keys(data);
  stmts.unshift(env.DB.prepare(`UPDATE crm_reviews SET ${cols.map(c => c + '=?').join(',')} WHERE id=?`).bind(...cols.map(c => data[c]), rid));
  await env.DB.batch(stmts);
  if (data.status === 'awaiting_approval' || data.status === 'approved') {
    await setStage(env, await getProspect(env, v.prospect_id), data.status === 'approved' ? 'won' : 'awaiting_approval', actor, 'review ' + data.status);
  }
  return json({ review: await env.DB.prepare('SELECT * FROM crm_reviews WHERE id=?').bind(rid).first() });
}

// ----- invoices (tracking only)
async function createInvoice(env, id, body, actor) {
  await getProspect(env, id);
  if (body.review_id) {
    const v = await env.DB.prepare('SELECT status FROM crm_reviews WHERE id=? AND prospect_id=?').bind(body.review_id, id).first();
    if (!v) bad('Review does not belong to this prospect.');
    if (!['approved', 'in_progress', 'completed'].includes(v.status)) bad('Only invoice a review once the customer has approved it.');
  }
  if (body.membership_id) {
    const m = await env.DB.prepare('SELECT status FROM crm_memberships WHERE id=? AND prospect_id=?').bind(body.membership_id, id).first();
    if (!m) bad('Membership does not belong to this prospect.');
    if (m.status !== 'active') bad('Only invoice an active membership.');
  }
  const ex = dollarsToCents(body.amount_ex_gst);
  if (!ex || Number.isNaN(ex)) bad('Amount ex GST is required.');
  const gst = body.gst_free ? 0 : gstOf(ex);
  const status = body.status === 'issued' ? 'issued' : 'draft';
  const number = str(body.invoice_number, 60);
  const issued = str(body.issued_date, 10); const due = str(body.due_date, 10);
  if (issued && !isIsoDate(issued)) bad('Issued date must be YYYY-MM-DD.');
  if (due && !isIsoDate(due)) bad('Due date must be YYYY-MM-DD.');
  if (status === 'issued' && (!number || !issued)) bad('An issued invoice needs its number (from your accounting system) and issue date.');
  const now = Date.now();
  const inv = { id: uid(), prospect_id: id, review_id: str(body.review_id, 64), membership_id: str(body.membership_id, 64), invoice_number: number, description: str(body.description, 300), amount_ex_gst_cents: ex, gst_cents: gst, status, issued_date: issued, due_date: due, created_ms: now, updated_ms: now };
  const cols = Object.keys(inv);
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO crm_invoices(${cols.join(',')}) VALUES(${cols.map(() => '?').join(',')})`).bind(...cols.map(c => inv[c])),
    activityStmt(env, id, 'invoice_' + status, `Invoice ${number || '(no number yet)'} recorded as ${status}: $${((ex + gst) / 100).toFixed(2)} inc GST`, actor),
  ]);
  return json({ invoice: inv }, 201);
}
async function updateInvoice(env, iid, body, actor) {
  const inv = await env.DB.prepare('SELECT * FROM crm_invoices WHERE id=?').bind(iid).first();
  if (!inv) throw new HttpError(404, 'Invoice not found.');
  const data = {}; let note = '';
  if (body.action === 'issue') {
    if (inv.status !== 'draft') bad('Only a draft can be issued.');
    const number = str(body.invoice_number || inv.invoice_number, 60); const issued = str(body.issued_date || inv.issued_date, 10);
    if (!number || !isIsoDate(issued)) bad('An issued invoice needs its number and issue date.');
    if (body.due_date && !isIsoDate(body.due_date)) bad('Due date must be YYYY-MM-DD.');
    Object.assign(data, { status: 'issued', invoice_number: number, issued_date: issued, due_date: str(body.due_date || inv.due_date, 10) });
    note = `Invoice ${number} issued ${issued}`;
  } else if (body.action === 'record_payment') {
    if (!['issued', 'part_paid', 'paid'].includes(inv.status)) bad('Record payments only against an issued invoice.');
    const paid = dollarsToCents(body.paid_total_inc_gst);
    if (paid === null || Number.isNaN(paid)) bad('Enter the total amount received so far (inc GST).');
    const total = inv.amount_ex_gst_cents + inv.gst_cents;
    if (paid > total) bad('Amount received is more than the invoice total.');
    if (!isIsoDate(body.paid_date)) bad('Payment date must be YYYY-MM-DD.');
    if (!str(body.payment_reference, 120)) bad('Record where you saw the payment (e.g. bank statement line, remittance).');
    Object.assign(data, { paid_cents: paid, paid_date: body.paid_date, payment_reference: str(body.payment_reference, 120), status: invoiceStatusForPayment(inv, paid) });
    note = `Payment recorded on ${inv.invoice_number}: $${(paid / 100).toFixed(2)} received to date (${body.paid_date}, ref ${data.payment_reference})`;
  } else if (body.action === 'void') {
    if (inv.paid_cents > 0) bad('Cannot void an invoice with payments recorded.');
    if (inv.status === 'void') bad('Already void.');
    data.status = 'void'; note = `Invoice ${inv.invoice_number || inv.id.slice(0, 8)} voided`;
  } else bad('Action must be issue, record_payment or void.');
  data.updated_ms = Date.now();
  const cols = Object.keys(data);
  await env.DB.batch([
    env.DB.prepare(`UPDATE crm_invoices SET ${cols.map(c => c + '=?').join(',')} WHERE id=?`).bind(...cols.map(c => data[c]), iid),
    activityStmt(env, inv.prospect_id, 'invoice_' + body.action, note, actor),
  ]);
  return json({ invoice: await env.DB.prepare('SELECT * FROM crm_invoices WHERE id=?').bind(iid).first() });
}

// ----- Product C: tiers and memberships
async function updateTier(env, tid, body) {
  const t = await env.DB.prepare('SELECT * FROM crm_tiers WHERE id=?').bind(tid).first();
  if (!t) throw new HttpError(404, 'Tier not found.');
  const data = {};
  if (body.name !== undefined) { data.name = str(body.name, 80); if (!data.name) bad('Tier name cannot be blank.'); }
  if (body.features !== undefined) {
    if (!Array.isArray(body.features)) bad('Features must be a list.');
    data.features = JSON.stringify(body.features.map(f => str(f, 160)).filter(Boolean).slice(0, 20));
  }
  if (body.price_ex_gst !== undefined) { const c = dollarsToCents(body.price_ex_gst); if (Number.isNaN(c)) bad('Price must be a dollar amount.'); data.price_ex_gst_cents = c; }
  if (body.billing_period !== undefined) { if (!['not_set', 'monthly', 'quarterly', 'annual'].includes(body.billing_period)) bad('Invalid billing period.'); data.billing_period = body.billing_period; }
  for (const k of ['active', 'capacity_verified', 'terms_verified', 'emergency_response']) if (body[k] !== undefined) data[k] = body[k] ? 1 : 0;
  const m = { ...t, ...data };
  if (m.emergency_response && !(m.capacity_verified && m.terms_verified)) bad('24/7 contact and 3-hour response can only be switched on once operational capacity AND written terms are verified.');
  data.updated_ms = Date.now();
  const cols = Object.keys(data);
  await env.DB.prepare(`UPDATE crm_tiers SET ${cols.map(c => c + '=?').join(',')} WHERE id=?`).bind(...cols.map(c => data[c]), tid).run();
  return json({ tier: await env.DB.prepare('SELECT * FROM crm_tiers WHERE id=?').bind(tid).first() });
}
const MEMBERSHIP_FLOW = { opportunity: ['proposed', 'cancelled'], proposed: ['active', 'cancelled'], active: ['lapsed', 'cancelled'], lapsed: ['active', 'cancelled'], cancelled: [] };
async function createMembership(env, id, body, actor) {
  await getProspect(env, id);
  const tier = await env.DB.prepare('SELECT * FROM crm_tiers WHERE id=? AND active=1').bind(body.tier_id).first();
  if (!tier) bad('Choose an active membership tier.');
  const status = body.status === 'proposed' ? 'proposed' : 'opportunity';
  const price = dollarsToCents(body.agreed_price_ex_gst);
  if (Number.isNaN(price)) bad('Agreed price must be a dollar amount.');
  if (status === 'proposed' && !price) bad('Set the agreed price before proposing a membership.');
  const now = Date.now();
  const m = { id: uid(), prospect_id: id, tier_id: tier.id, status, agreed_price_ex_gst_cents: price, notes: str(body.notes, 2000), created_ms: now, updated_ms: now };
  const cols = Object.keys(m);
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO crm_memberships(${cols.join(',')}) VALUES(${cols.map(() => '?').join(',')})`).bind(...cols.map(c => m[c])),
    activityStmt(env, id, 'membership_' + status, `Membership (${tier.name}) recorded as ${status}`, actor),
  ]);
  return json({ membership: m }, 201);
}
async function updateMembership(env, mid, body, actor) {
  const m = await env.DB.prepare('SELECT * FROM crm_memberships WHERE id=?').bind(mid).first();
  if (!m) throw new HttpError(404, 'Membership not found.');
  const data = {};
  if (body.agreed_price_ex_gst !== undefined) { const c = dollarsToCents(body.agreed_price_ex_gst); if (Number.isNaN(c)) bad('Agreed price must be a dollar amount.'); data.agreed_price_ex_gst_cents = c; }
  for (const k of ['start_date', 'renewal_date']) if (body[k] !== undefined) { if (body[k] && !isIsoDate(body[k])) bad(`${k} must be YYYY-MM-DD.`); data[k] = str(body[k], 10); }
  if (body.notes !== undefined) data.notes = str(body.notes, 2000);
  const merged = { ...m, ...data };
  let note = '';
  if (body.status && body.status !== m.status) {
    if (!MEMBERSHIP_FLOW[m.status].includes(body.status)) bad(`A membership cannot move from ${m.status} to ${body.status}.`);
    if (body.status === 'proposed' && !merged.agreed_price_ex_gst_cents) bad('Set the agreed price before proposing.');
    if (body.status === 'active' && (!merged.agreed_price_ex_gst_cents || !merged.start_date || !merged.renewal_date)) bad('An active membership needs an agreed price, start date and renewal date (from the signed agreement).');
    data.status = body.status; note = `Membership ${m.status} → ${body.status}`;
  }
  if (!Object.keys(data).length) bad('Nothing to update.');
  data.updated_ms = Date.now();
  const cols = Object.keys(data);
  const stmts = [env.DB.prepare(`UPDATE crm_memberships SET ${cols.map(c => c + '=?').join(',')} WHERE id=?`).bind(...cols.map(c => data[c]), mid)];
  if (note) stmts.push(activityStmt(env, m.prospect_id, 'membership_' + data.status, note, actor));
  await env.DB.batch(stmts);
  if (data.status === 'active') await setStage(env, await getProspect(env, m.prospect_id), 'won', actor, 'membership active');
  return json({ membership: await env.DB.prepare('SELECT * FROM crm_memberships WHERE id=?').bind(mid).first() });
}

// ----- Phase 5: drafts (no sending, ever)
async function createDraft(env, id, body, actor) {
  const p = await getProspect(env, id);
  if (!TEMPLATES[body.template_key]) bad('Unknown template.');
  const ctx = {};
  if (body.snapshot_id) ctx.snapshot = await env.DB.prepare('SELECT * FROM crm_snapshots WHERE id=? AND prospect_id=?').bind(body.snapshot_id, id).first();
  if (body.review_id) ctx.review = await env.DB.prepare('SELECT * FROM crm_reviews WHERE id=? AND prospect_id=?').bind(body.review_id, id).first();
  const r = renderTemplate(body.template_key, p, ctx);
  const now = Date.now();
  const d = { id: uid(), prospect_id: id, template_key: r.template_key, channel: r.channel, recipient: r.recipient, subject: r.subject, body: r.body, consent_basis: r.consent_basis, status: 'draft', created_ms: now, updated_ms: now };
  d.lint_issues = JSON.stringify(lintDraft(d, { emergencyVerified: await emergencyVerified(env) }));
  const cols = Object.keys(d);
  await env.DB.batch([
    env.DB.prepare(`INSERT INTO crm_drafts(${cols.join(',')}) VALUES(${cols.map(() => '?').join(',')})`).bind(...cols.map(c => d[c])),
    activityStmt(env, id, 'draft_created', `Draft created: ${TEMPLATES[r.template_key].title}`, actor),
  ]);
  return json({ draft: { ...d, suggested_consent: r.suggested_consent } }, 201);
}
async function getDraft(env, did) {
  const d = await env.DB.prepare('SELECT * FROM crm_drafts WHERE id=?').bind(did).first();
  if (!d) throw new HttpError(404, 'Draft not found.');
  return d;
}
async function editDraft(env, did, body) {
  const d = await getDraft(env, did);
  if (d.status !== 'draft') bad('Only drafts can be edited. Approved, rejected or sent messages are locked.');
  const data = {};
  for (const [k, max] of [['subject', 300], ['body', 10000], ['recipient', 200]]) if (body[k] !== undefined) data[k] = str(body[k], max);
  if (body.consent_basis !== undefined) {
    if (!['', 'express', 'inferred_published', 'existing_customer', 'not_applicable'].includes(body.consent_basis)) bad('Invalid consent basis.');
    if (d.channel !== 'phone_script' && body.consent_basis === 'not_applicable') bad('Emails and SMS need a consent basis.');
    data.consent_basis = body.consent_basis;
  }
  if (data.body === '') bad('Draft body cannot be empty.');
  const merged = { ...d, ...data };
  data.lint_issues = JSON.stringify(lintDraft(merged, { emergencyVerified: await emergencyVerified(env) }));
  data.updated_ms = Date.now();
  const cols = Object.keys(data);
  await env.DB.prepare(`UPDATE crm_drafts SET ${cols.map(c => c + '=?').join(',')} WHERE id=?`).bind(...cols.map(c => data[c]), did).run();
  return json({ draft: await getDraft(env, did) });
}
async function draftAction(env, did, action, body, actor) {
  const d = await getDraft(env, did);
  const now = Date.now();
  if (action === 'approve') {
    if (d.status !== 'draft') bad('Only a draft can be approved.');
    const issues = lintDraft(d, { emergencyVerified: await emergencyVerified(env) });
    if (issues.length) {
      await env.DB.prepare('UPDATE crm_drafts SET lint_issues=? WHERE id=?').bind(JSON.stringify(issues), did).run();
      throw new HttpError(422, 'Fix these issues before approving.', { issues });
    }
    await env.DB.batch([
      env.DB.prepare("UPDATE crm_drafts SET status='approved',approved_by=?,approved_ms=?,lint_issues='[]',updated_ms=? WHERE id=?").bind(actor, now, now, did),
      activityStmt(env, d.prospect_id, 'draft_approved', `Draft approved for Liam to send himself: ${TEMPLATES[d.template_key]?.title || d.template_key}`, actor),
    ]);
  } else if (action === 'reject') {
    if (d.status !== 'draft') bad('Only a draft can be rejected.');
    await env.DB.batch([
      env.DB.prepare("UPDATE crm_drafts SET status='rejected',updated_ms=? WHERE id=?").bind(now, did),
      activityStmt(env, d.prospect_id, 'draft_rejected', `Draft rejected: ${TEMPLATES[d.template_key]?.title || d.template_key}`, actor),
    ]);
  } else if (action === 'mark-sent') {
    if (d.status !== 'approved') bad('Only an approved draft can be marked as sent. Approve it first.');
    if (d.channel === 'phone_script') bad('Phone scripts are not sent. Log the call as an activity instead.');
    const date = body.sent_date ? str(body.sent_date, 10) : today();
    if (!isIsoDate(date)) bad('Sent date must be YYYY-MM-DD.');
    await env.DB.batch([
      env.DB.prepare("UPDATE crm_drafts SET status='sent_manually',sent_ms=?,updated_ms=? WHERE id=?").bind(now, now, did),
      env.DB.prepare("UPDATE crm_prospects SET last_contact=CASE WHEN last_contact>? THEN last_contact ELSE ? END,updated_ms=? WHERE id=?").bind(date, date, now, d.prospect_id),
      activityStmt(env, d.prospect_id, d.channel === 'sms' ? 'sms_manual' : 'email_manual', `${date}: Liam sent approved ${d.channel} to ${d.recipient}: "${d.subject || d.body.slice(0, 60)}"`, actor),
    ]);
    await setStage(env, await getProspect(env, d.prospect_id), 'contact_attempted', actor, 'message sent manually');
  } else throw new HttpError(404, 'Not found.');
  return json({ draft: await getDraft(env, did) });
}

// ----- dashboard (Phase 4 + Phase 8 views)
async function dashboard(env) {
  const t = today();
  const all = sql => env.DB.prepare(sql).all().then(r => r.results);
  const [prospects, reviews, memberships, invoices, snapshots, followups, drafts, stageActs] = await Promise.all([
    all('SELECT id,business_name,contact_name,stage,priority,verification_status,est_value_cents,next_follow_up,last_contact,created_ms,updated_ms,archived,lost_reason FROM crm_prospects WHERE archived=0'),
    all('SELECT r.*, p.business_name FROM crm_reviews r JOIN crm_prospects p ON p.id=r.prospect_id'),
    all('SELECT m.*, p.business_name, t.name AS tier_name FROM crm_memberships m JOIN crm_prospects p ON p.id=m.prospect_id JOIN crm_tiers t ON t.id=m.tier_id'),
    all('SELECT i.*, p.business_name FROM crm_invoices i JOIN crm_prospects p ON p.id=i.prospect_id'),
    all('SELECT s.*, p.business_name FROM crm_snapshots s JOIN crm_prospects p ON p.id=s.prospect_id'),
    all("SELECT f.*, p.business_name, p.stage FROM crm_followups f JOIN crm_prospects p ON p.id=f.prospect_id WHERE f.status='open' AND p.archived=0 ORDER BY f.due_date"),
    all("SELECT d.id,d.prospect_id,d.template_key,d.channel,d.status,d.lint_issues,d.created_ms,p.business_name FROM crm_drafts d JOIN crm_prospects p ON p.id=d.prospect_id WHERE d.status IN ('draft','approved') ORDER BY d.created_ms"),
    all("SELECT prospect_id, detail FROM crm_activities WHERE kind='stage_change'"),
  ]);
  // Highest stage each prospect has ever reached (history survives a later move to lost).
  const reached = new Map(prospects.map(p => [p.id, ['lost', 'future_follow_up'].includes(p.stage) ? -1 : (STAGE_ORDER[p.stage] ?? -1)]));
  for (const a of stageActs) {
    const to = (a.detail.split('→')[1] || '').trim().split(/[ :(]/)[0];
    if (to in STAGE_ORDER && reached.has(a.prospect_id) && !['lost', 'future_follow_up'].includes(to)) reached.set(a.prospect_id, Math.max(reached.get(a.prospect_id), STAGE_ORDER[to]));
  }
  const reachedCount = key => [...reached.values()].filter(v => v >= STAGE_ORDER[key] && v <= STAGE_ORDER.won).length;
  const qualifiedStages = new Set(['interested', 'snapshot_offered', 'snapshot_completed', 'review_proposed', 'awaiting_approval', 'won']);
  const revenue = revenueSummary({ prospects, reviews, memberships, invoices });
  const pickP = p => ({ id: p.id, business_name: p.business_name, stage: p.stage, priority: p.priority, next_follow_up: p.next_follow_up, est_value_cents: p.est_value_cents });
  const since = days => Date.now() - days * 86400000;
  const renewalCutoff = brisbaneToday(Date.now() + 60 * 86400000);
  const overdueInvoices = invoices.filter(i => ['issued', 'part_paid'].includes(i.status) && i.due_date && i.due_date < t);
  const metrics = {
    total_prospects: prospects.length,
    qualified_prospects: prospects.filter(p => qualifiedStages.has(p.stage) && ['desk_verified', 'verified'].includes(p.verification_status)).length,
    conversations_started: reachedCount('conversation_started'),
    snapshots_offered: snapshots.length,
    snapshots_completed: snapshots.filter(s => s.status === 'completed').length,
    reviews_proposed: reviews.length,
    reviews_approved: reviews.filter(v => ['approved', 'in_progress', 'completed'].includes(v.status)).length,
    reviews_completed: reviews.filter(v => v.status === 'completed').length,
    invoices_outstanding: invoices.filter(i => ['issued', 'part_paid'].includes(i.status)).length,
    membership_customers: new Set(memberships.filter(m => m.status === 'active').map(m => m.prospect_id)).size,
    follow_ups_due_today: followups.filter(f => f.due_date === t).length,
    follow_ups_overdue: followups.filter(f => f.due_date < t).length,
    drafts_awaiting_approval: drafts.filter(d => d.status === 'draft').length,
  };
  const views = {
    priorities: [
      ...followups.filter(f => f.due_date <= t).map(f => ({ type: 'follow_up', prospect_id: f.prospect_id, business_name: f.business_name, label: `${f.due_date < t ? 'Overdue follow-up' : 'Follow-up due'} (${f.due_date})${f.note ? ': ' + f.note : ''}`, id: f.id, due: f.due_date })),
      ...drafts.filter(d => d.status === 'draft').map(d => ({ type: 'draft', prospect_id: d.prospect_id, business_name: d.business_name, label: `Draft awaiting your approval: ${TEMPLATES[d.template_key]?.title || d.template_key}`, id: d.id })),
      ...drafts.filter(d => d.status === 'approved' && d.channel !== 'phone_script').map(d => ({ type: 'draft_to_send', prospect_id: d.prospect_id, business_name: d.business_name, label: `Approved, not yet sent by you: ${TEMPLATES[d.template_key]?.title || d.template_key}`, id: d.id })),
      ...reviews.filter(v => v.status === 'approved').map(v => ({ type: 'review', prospect_id: v.prospect_id, business_name: v.business_name, label: `Approved review to start: ${v.property_address}`, id: v.id })),
      ...overdueInvoices.map(i => ({ type: 'invoice', prospect_id: i.prospect_id, business_name: i.business_name, label: `Overdue invoice ${i.invoice_number} (due ${i.due_date})`, id: i.id })),
    ],
    new_prospects: prospects.filter(p => ['identified', 'researching'].includes(p.stage) && p.created_ms >= since(14)).map(pickP),
    follow_ups_due: followups.slice(0, 100).map(f => ({ id: f.id, prospect_id: f.prospect_id, business_name: f.business_name, due_date: f.due_date, note: f.note, overdue: f.due_date < t })),
    interested: prospects.filter(p => p.stage === 'interested').map(pickP),
    snapshots_outstanding: snapshots.filter(s => s.status === 'offered').map(s => ({ id: s.id, prospect_id: s.prospect_id, business_name: s.business_name, property_address: s.property_address })),
    reviews_awaiting_approval: reviews.filter(v => v.status === 'awaiting_approval').map(v => ({ id: v.id, prospect_id: v.prospect_id, business_name: v.business_name, property_address: v.property_address, fee_ex_gst_cents: v.fee_ex_gst_cents })),
    proposals_awaiting_response: reviews.filter(v => v.status === 'proposed').map(v => ({ id: v.id, prospect_id: v.prospect_id, business_name: v.business_name, property_address: v.property_address, fee_ex_gst_cents: v.fee_ex_gst_cents, proposed: brisbaneToday(v.proposed_ms) })),
    reviews_in_progress: reviews.filter(v => ['approved', 'in_progress'].includes(v.status)).map(v => ({ id: v.id, prospect_id: v.prospect_id, business_name: v.business_name, property_address: v.property_address, status: v.status })),
    invoices_outstanding: invoices.filter(i => ['issued', 'part_paid'].includes(i.status)).map(i => ({ id: i.id, prospect_id: i.prospect_id, business_name: i.business_name, invoice_number: i.invoice_number, due_date: i.due_date, outstanding_cents: i.amount_ex_gst_cents + i.gst_cents - i.paid_cents, overdue: !!(i.due_date && i.due_date < t) })),
    membership_renewals: memberships.filter(m => m.status === 'active' && m.renewal_date && m.renewal_date <= renewalCutoff).map(m => ({ id: m.id, prospect_id: m.prospect_id, business_name: m.business_name, tier_name: m.tier_name, renewal_date: m.renewal_date })),
    won: prospects.filter(p => p.stage === 'won' && p.updated_ms >= since(90)).map(pickP),
    lost: prospects.filter(p => p.stage === 'lost' && p.updated_ms >= since(90)).map(p => ({ ...pickP(p), lost_reason: p.lost_reason })),
  };
  const pipeline = STAGES.map(([key, label]) => ({ key, label, count: prospects.filter(p => p.stage === key).length, value_cents: prospects.filter(p => p.stage === key).reduce((s, p) => s + (p.est_value_cents || 0), 0) }));
  return json({ today: t, metrics, revenue, views, pipeline });
}

// ----- website enquiries (read-only bridge to the intake Worker's table)
async function websiteLeads(env) {
  let rows = [];
  try {
    rows = (await env.DB.prepare(`SELECT l.id,l.created_at,l.name,l.email,l.phone,l.service,l.site_address,l.urgency,l.message,l.origin,
      (SELECT id FROM crm_prospects WHERE website_lead_id=l.id LIMIT 1) AS prospect_id FROM leads l ORDER BY l.created_at DESC LIMIT 100`).all()).results;
  } catch { return json({ leads: [], note: 'Website enquiry table not available in this database.' }); }
  return json({ leads: rows });
}
async function promoteLead(env, lid, actor) {
  const l = await env.DB.prepare('SELECT * FROM leads WHERE id=?').bind(lid).first();
  if (!l) throw new HttpError(404, 'Website enquiry not found.');
  const existing = await env.DB.prepare('SELECT id FROM crm_prospects WHERE website_lead_id=?').bind(lid).first();
  if (existing) return json({ prospect_id: existing.id, already: true });
  const data = cleanProspect({ business_name: l.name || 'Website enquiry', contact_name: l.name || '', phone: normPhone(l.phone) ? l.phone : '', email: normEmail(l.email) ? l.email : '', source: 'website_enquiry', notes: `Website enquiry ${l.created_at}\nService: ${l.service || ''}\nSite: ${l.site_address || ''}\nUrgency: ${l.urgency || ''}\n\n${l.message || ''}`, verification_status: 'verified', verified_on: String(l.created_at || today()).slice(0, 10), priority: 'high', stage: 'contact_identified' });
  data.website_lead_id = lid;
  const row = await insertProspect(env, data, actor, { activityDetail: 'Promoted from website enquiry' });
  return json({ prospect_id: row.id }, 201);
}

// ----- CSV import/export
async function exportCsv(env) {
  const rows = (await env.DB.prepare('SELECT * FROM crm_prospects WHERE archived=0 ORDER BY business_name').all()).results
    .map(r => ({ ...r, est_value: (r.est_value_cents / 100).toFixed(2) }));
  return respond(toCsv(rows, PROSPECT_EXPORT_COLUMNS), 200, 'text/csv; charset=utf-8', { 'Content-Disposition': `attachment; filename="alliance-prospects-${today()}.csv"` });
}
async function importCsv(env, body, actor) {
  const rows = parseCsv(body.csv);
  if (!rows.length) bad('CSV has no data rows.');
  if (rows.length > 1000) bad('Import at most 1,000 rows at a time.');
  if (!('business_name' in rows[0]) || !('source' in rows[0])) bad('CSV needs at least business_name and source columns.');
  const dry = body.dry_run !== false;
  const seen = []; const results = [];
  for (let i = 0; i < rows.length; i++) {
    const raw = { ...rows[i] };
    for (const k of Object.keys(raw)) if (raw[k] === '') delete raw[k];
    delete raw.id;
    if (raw.managed_properties_verified !== undefined) raw.managed_properties_verified = ['1', 'true', 'yes', 'y'].includes(String(raw.managed_properties_verified).toLowerCase());
    try {
      if (raw.stage && !IMPORT_STAGES.has(raw.stage)) bad(`Imported prospects can only start at: ${[...IMPORT_STAGES].join(', ')}. Pipeline progress must be recorded as it happens.`);
      const data = cleanProspect(raw);
      const keys = matchKeys(data);
      const dups = [...await findDuplicates(env, keys), ...seen.filter(s => duplicateReasons(keys, s.keys).length).map(s => ({ business_name: s.name + ' (earlier in this file)', reasons: duplicateReasons(keys, s.keys) }))];
      if (dups.length) { results.push({ row: i + 2, business_name: data.business_name, status: 'duplicate', detail: dups.map(d => `${d.business_name}: ${d.reasons.join(', ')}`).join('; ') }); continue; }
      seen.push({ name: data.business_name, keys });
      if (!dry) await insertProspect(env, data, actor, { activityDetail: 'Imported from CSV' });
      results.push({ row: i + 2, business_name: data.business_name, status: dry ? 'ready' : 'created' });
    } catch (e) {
      if (!(e instanceof HttpError)) throw e;
      results.push({ row: i + 2, business_name: raw.business_name || '', status: 'invalid', detail: e.message });
    }
  }
  const count = s => results.filter(r => r.status === s).length;
  return json({ dry_run: dry, summary: { ready: count('ready'), created: count('created'), duplicate: count('duplicate'), invalid: count('invalid') }, results });
}

// ----- documents
async function documentRoute(env, path) {
  let m;
  if (path === '/doc/overview') return html(overviewDoc());
  if (path === '/doc/snapshot-form') return html(snapshotDoc());
  if (path === '/doc/membership') return html(membershipDoc((await env.DB.prepare('SELECT * FROM crm_tiers ORDER BY sort_order').all()).results));
  if (path === '/doc/onboarding') return html(onboardingDoc());
  if ((m = path.match(/^\/doc\/onboarding\/([0-9a-f-]{36})$/))) return html(onboardingDoc(await getProspect(env, m[1])));
  if ((m = path.match(/^\/doc\/snapshot\/([0-9a-f-]{36})$/))) {
    const s = await env.DB.prepare('SELECT * FROM crm_snapshots WHERE id=?').bind(m[1]).first();
    if (!s) throw new HttpError(404, 'Snapshot not found.');
    return html(snapshotDoc(s, await getProspect(env, s.prospect_id)));
  }
  if ((m = path.match(/^\/doc\/(proposal|findings)\/([0-9a-f-]{36})$/))) {
    const v = await env.DB.prepare('SELECT * FROM crm_reviews WHERE id=?').bind(m[2]).first();
    if (!v) throw new HttpError(404, 'Review not found.');
    if (m[1] === 'findings' && !['approved', 'in_progress', 'completed'].includes(v.status)) bad('Findings reports are only available for approved reviews.');
    const p = await getProspect(env, v.prospect_id);
    return html(m[1] === 'proposal' ? proposalDoc(v, p) : findingsDoc(v, p));
  }
  throw new HttpError(404, 'Document not found.');
}

// ---------------- router ----------------
async function route(request, env, user, url) {
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const method = request.method;
  const actor = user.email;
  let m;

  if (method === 'GET' && UI[path === '/' ? '/index.html' : path]) {
    const f = UI[path === '/' ? '/index.html' : path];
    return respond(f.body, 200, f.type);
  }
  if (method === 'GET' && path.startsWith('/doc/')) return documentRoute(env, path);
  if (!path.startsWith('/api/')) throw new HttpError(404, 'Not found.');

  if (method !== 'GET') {
    // CSRF defence: a custom header cannot be sent cross-site without a CORS preflight, which this Worker never grants.
    if (request.headers.get('X-Alliance-CRM') !== '1') throw new HttpError(403, 'Missing request header.');
    const origin = request.headers.get('Origin');
    if (origin && origin !== url.origin) throw new HttpError(403, 'Cross-origin request refused.');
  }

  if (path === '/api/me' && method === 'GET') return json({ email: user.email, business: BUSINESS, stages: STAGES, templates: Object.entries(TEMPLATES).map(([key, t]) => ({ key, title: t.title, channel: t.channel })) });
  if (path === '/api/dashboard' && method === 'GET') return dashboard(env);
  if (path === '/api/prospects' && method === 'GET') return listProspects(env, url);
  if (path === '/api/prospects' && method === 'POST') return createProspect(env, await readJson(request), actor);
  if (path === '/api/prospects/export.csv' && method === 'GET') return exportCsv(env);
  if (path === '/api/prospects/import' && method === 'POST') return importCsv(env, await readJson(request), actor);
  if ((m = path.match(/^\/api\/prospects\/([0-9a-f-]{36})$/))) {
    if (method === 'GET') return prospectDetail(env, m[1]);
    if (method === 'PATCH') return updateProspect(env, m[1], await readJson(request), actor);
  }
  if ((m = path.match(/^\/api\/prospects\/([0-9a-f-]{36})\/(activities|followups|snapshots|reviews|drafts|invoices|memberships)$/)) && method === 'POST') {
    const body = await readJson(request);
    return { activities: addActivity, followups: addFollowUp, snapshots: createSnapshot, reviews: createReview, drafts: createDraft, invoices: createInvoice, memberships: createMembership }[m[2]](env, m[1], body, actor);
  }
  if ((m = path.match(/^\/api\/(followups|snapshots|reviews|invoices|memberships|drafts|tiers)\/([0-9a-z-]{6,36})$/)) && method === 'PATCH') {
    const body = await readJson(request);
    return { followups: updateFollowUp, snapshots: updateSnapshot, reviews: updateReview, invoices: updateInvoice, memberships: updateMembership, drafts: editDraft, tiers: updateTier }[m[1]](env, m[2], body, actor);
  }
  if ((m = path.match(/^\/api\/drafts\/([0-9a-f-]{36})\/(approve|reject|mark-sent)$/)) && method === 'POST') return draftAction(env, m[1], m[2], await readJson(request), actor);
  if (path === '/api/tiers' && method === 'GET') return json({ tiers: (await env.DB.prepare('SELECT * FROM crm_tiers ORDER BY sort_order').all()).results });
  if (path === '/api/website-leads' && method === 'GET') return websiteLeads(env);
  if ((m = path.match(/^\/api\/website-leads\/([^/]{1,80})\/promote$/)) && method === 'POST') return promoteLead(env, decodeURIComponent(m[1]), actor);
  throw new HttpError(404, 'Not found.');
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const user = await verifyAccess(request, env);
    if (!user) return respond({ error: 'Not authorised.' }, 403);
    if (!env.DB) return respond({ error: 'CRM database binding missing.' }, 503);
    try {
      return await route(request, env, user, url);
    } catch (e) {
      if (e instanceof HttpError) return json({ error: e.message, ...e.extra }, e.status);
      if (/draft_transition_not_allowed/.test(String(e?.message))) return json({ error: 'That change to a draft is not allowed.' }, 409);
      if (/CHECK constraint failed/.test(String(e?.message))) return json({ error: 'That change breaks a data rule and was refused.' }, 422);
      console.error('crm_error', e?.message);
      return json({ error: 'Something went wrong. Nothing was partially saved where a batch was used.' }, 500);
    }
  },
};
