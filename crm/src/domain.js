// Pure business rules for the Compliance Shield revenue engine. No I/O here, so it is unit-testable.

export const BUSINESS = Object.freeze({
  legalName: 'Alliance Building & Hazmat Group',
  tradingName: 'Alliance Group',
  phone: '0403 126 276',
  email: 'info@alliancegroups.com.au',
  website: 'https://alliancegroups.com.au',
  websiteShort: 'alliancegroups.com.au',
  area: 'Brisbane, Moreton Bay, Ipswich, Logan, Redlands and wider South East Queensland',
  // Owner decision (Nov 2026): WorkSafe QLD Class B 2331898 only; Class A work is subcontracted.
  licenceLine: 'WorkSafe QLD Class B asbestos removal licence 2331898',
  sender: 'Liam Cook',
  reviewFeeCents: 39500,
});

export const STAGES = [
  ['identified', 'Identified'],
  ['researching', 'Researching'],
  ['contact_identified', 'Contact identified'],
  ['contact_attempted', 'Contact attempted'],
  ['conversation_started', 'Conversation started'],
  ['interested', 'Interested'],
  ['snapshot_offered', 'Snapshot offered'],
  ['snapshot_completed', 'Snapshot completed'],
  ['review_proposed', 'Paid review proposed'],
  ['awaiting_approval', 'Awaiting approval'],
  ['won', 'Won'],
  ['lost', 'Lost'],
  ['future_follow_up', 'Future follow-up'],
];
export const STAGE_KEYS = STAGES.map(([k]) => k);
const ORDER = Object.fromEntries(STAGE_KEYS.slice(0, 11).map((k, i) => [k, i]));
export const CLOSED_STAGES = new Set(['won', 'lost']);

/** Move a prospect forward automatically, never backwards, never out of won/lost/future. */
export function advanceStage(current, target) {
  if (CLOSED_STAGES.has(current) || current === 'future_follow_up') return current;
  if (!(target in ORDER) || !(current in ORDER)) return current;
  return ORDER[target] > ORDER[current] ? target : current;
}

// ---------- dates (Australia/Brisbane has no daylight saving: UTC+10 all year) ----------
export function brisbaneToday(nowMs = Date.now()) {
  return new Date(nowMs + 10 * 3600 * 1000).toISOString().slice(0, 10);
}
export function isIsoDate(v) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(v || ''))) return false;
  const d = new Date(v + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

// ---------- normalisation & duplicate detection ----------
const NAME_NOISE = /\b(pty|ltd|limited|p\/l|the|group|services|management|managers|body|corporate|strata|qld|queensland|australia|co|inc|and|&)\b/g;
export function normName(v) {
  return String(v || '').toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9 ]/g, ' ')
    .replace(NAME_NOISE, ' ').replace(/\s+/g, ' ').trim();
}
export function normPhone(v) {
  let d = String(v || '').replace(/\D/g, '');
  if (d.startsWith('61') && d.length === 11) d = '0' + d.slice(2);
  return d.length >= 8 ? d : '';
}
export function normEmail(v) {
  const e = String(v || '').trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) ? e : '';
}
const GENERIC_MAIL = new Set(['gmail.com', 'outlook.com', 'hotmail.com', 'bigpond.com', 'yahoo.com', 'icloud.com', 'live.com']);
export function domainOf(v) {
  const s = String(v || '').trim().toLowerCase();
  if (!s) return '';
  try {
    const host = new URL(s.includes('://') ? s : 'https://' + s).hostname.replace(/^www\./, '');
    return host.includes('.') ? host : '';
  } catch { return ''; }
}

/** Fields stored on a prospect that drive duplicate matching. */
export function matchKeys(p) {
  const emailNorm = normEmail(p.email);
  const emailDomain = emailNorm.split('@')[1] || '';
  return {
    business_name_norm: normName(p.business_name),
    phone_norm: normPhone(p.phone),
    email_norm: emailNorm,
    website_domain: domainOf(p.website) || (emailDomain && !GENERIC_MAIL.has(emailDomain) ? emailDomain : ''),
  };
}

/** Returns the reasons two prospect records look like the same business. */
export function duplicateReasons(a, b) {
  const reasons = [];
  if (a.business_name_norm && a.business_name_norm === b.business_name_norm) reasons.push('same business name');
  if (a.phone_norm && a.phone_norm === b.phone_norm) reasons.push('same phone');
  if (a.email_norm && a.email_norm === b.email_norm) reasons.push('same email');
  if (a.website_domain && a.website_domain === b.website_domain) reasons.push('same website domain');
  return reasons;
}

// ---------- money ----------
export function gstOf(exCents) { return Math.round(exCents * 0.1); }
export function dollarsToCents(v) {
  if (v === null || v === undefined || v === '') return null;
  const n = Number(String(v).replace(/[$,\s]/g, ''));
  if (!Number.isFinite(n) || n < 0) return NaN;
  return Math.round(n * 100);
}
export function fmtMoney(cents) {
  const n = (Number(cents) || 0) / 100;
  return '$' + n.toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

/**
 * Revenue ladder. Each figure is a different level of certainty and they are never added together.
 * potential/quoted/approved are ex GST; invoiced/collected are reported ex GST and inc GST.
 */
export function revenueSummary({ prospects = [], reviews = [], memberships = [], invoices = [] }) {
  const r = { potential: 0, quoted: 0, approved: 0, invoiced_ex: 0, invoiced_inc: 0, collected_ex: 0, collected_inc: 0, outstanding_inc: 0 };
  for (const p of prospects) if (!CLOSED_STAGES.has(p.stage) && !p.archived) r.potential += p.est_value_cents || 0;
  for (const v of reviews) {
    if (v.status === 'proposed' || v.status === 'awaiting_approval') r.quoted += v.fee_ex_gst_cents;
    if (['approved', 'in_progress', 'completed'].includes(v.status)) r.approved += v.fee_ex_gst_cents;
  }
  for (const m of memberships) {
    if (m.status === 'proposed') r.quoted += m.agreed_price_ex_gst_cents || 0;
    if (m.status === 'active') r.approved += m.agreed_price_ex_gst_cents || 0;
  }
  for (const i of invoices) {
    if (!['issued', 'part_paid', 'paid'].includes(i.status)) continue;
    const total = i.amount_ex_gst_cents + i.gst_cents;
    const paid = Math.min(i.paid_cents || 0, total);
    r.invoiced_ex += i.amount_ex_gst_cents;
    r.invoiced_inc += total;
    r.collected_inc += paid;
    r.collected_ex += total ? Math.round(paid * i.amount_ex_gst_cents / total) : 0;
    r.outstanding_inc += total - paid;
  }
  return r;
}

export function invoiceStatusForPayment(inv, paidCents) {
  const total = inv.amount_ex_gst_cents + inv.gst_cents;
  if (paidCents <= 0) return 'issued';
  return paidCents >= total ? 'paid' : 'part_paid';
}

// ---------- claims & marketing-compliance lint ----------
// Phrases that make an unsupported claim. Checked on every draft before approval.
const CLAIM_RULES = [
  [/\bclass\s*a\b/i, 'Mentions Class A. Alliance holds a Class B licence only; Class A work is subcontracted.'],
  [/\bqbcc\b/i, 'Mentions QBCC. Make no QBCC licensing claims.'],
  [/\bguarantee(d|s)?\b/i, 'Uses "guarantee". No guaranteed outcomes.'],
  [/\b(pass(es|ing)? (an?|your|the) (audit|inspection)|audit[- ]pass)/i, 'Promises an audit or inspection pass.'],
  [/\b(avoid|no|free from|immun\w*)\b[^.\n]{0,30}\b(fines?|penalt(y|ies)|prosecution)/i, 'Promises freedom from fines or penalties.'],
  [/\b(fully|100%|completely) compliant\b/i, 'Claims full compliance.', true],
  [/\b(compliance|clearance) certificat\w*/i, 'Implies a compliance/clearance certificate is issued.', true],
  [/\bcertif(y|ies|ied)\b[^.\n]{0,40}\b(compliant|compliance|safe|asbestos[- ]free)/i, 'Certifies compliance or safety.', true],
  [/\basbestos[- ]free\b/i, 'Claims a property is asbestos-free.', true],
  [/\b(we|our team) (will )?(inspect|verify)\b[^.\n]{0,40}\b(on[- ]site|physical|site conditions)/i, 'Implies physical verification from a desktop service.', true],
];
// "negatable" rules only fire in sentences that do not deny the thing ("It isn't a compliance certificate.").
const NEGATION = /\b(not|isn't|is not|never|no|cannot|can't|doesn't|does not|won't)\b/i;
const sentences = text => text.split(/(?<=[.!?])\s+|\n+/);
const EMERGENCY_RULE = [/\b(24\s*\/\s*7|24 hours a day|three[- ]hour|3[- ]hour|3 hrs?)\b/i,
  '24/7 or 3-hour response wording is blocked until a tier has verified capacity and terms.'];

export function lintDraft(d, { emergencyVerified = false } = {}) {
  const issues = [];
  const text = [d.subject, d.body].filter(Boolean).join('\n');
  for (const [re, msg, negatable] of CLAIM_RULES) {
    const hit = negatable ? sentences(text).some(x => re.test(x) && !NEGATION.test(x)) : re.test(text);
    if (hit) issues.push(msg);
  }
  if (!emergencyVerified && EMERGENCY_RULE[0].test(text)) issues.push(EMERGENCY_RULE[1]);
  if (/\[[A-Z][A-Z _/-]*\]/.test(text)) issues.push('Still contains a [PLACEHOLDER]. Fill it in before approving.');
  if (d.channel === 'email' || d.channel === 'sms') {
    if (!d.recipient) issues.push('No recipient. Every message must identify who it goes to.');
    if (d.channel === 'email' && d.recipient && !normEmail(d.recipient)) issues.push('Recipient is not a valid email address.');
    if (d.channel === 'sms' && d.recipient && !normPhone(d.recipient)) issues.push('Recipient is not a valid phone number.');
    if (!text.includes(BUSINESS.phone) && !text.includes(BUSINESS.email)) issues.push('Missing Alliance contact details (sender identification).');
    if (!/unsubscribe|opt[- ]out|reply stop|don't want to hear|do not wish to receive/i.test(text)) issues.push('Missing an unsubscribe / opt-out line (Spam Act 2003).');
    if (!d.consent_basis || d.consent_basis === 'not_applicable') issues.push('Record the consent basis before approving an email or SMS.');
  }
  return issues;
}

// ---------- CSV ----------
export function parseCsv(text) {
  const rows = []; let row = []; let field = ''; let q = false;
  const s = String(text || '').replace(/^﻿/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      if (c === '"' && s[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') q = false;
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some(x => x !== '')) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some(x => x !== '')) rows.push(row);
  if (!rows.length) return [];
  const head = rows[0].map(h => h.trim().toLowerCase());
  return rows.slice(1).map(r => Object.fromEntries(head.map((h, i) => [h, (r[i] ?? '').trim()])));
}
function csvCell(v) {
  let s = v === null || v === undefined ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // block spreadsheet formula injection
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
export function toCsv(rows, columns) {
  return [columns.join(','), ...rows.map(r => columns.map(c => csvCell(r[c])).join(','))].join('\r\n') + '\r\n';
}

export const PROSPECT_EXPORT_COLUMNS = ['id', 'business_name', 'contact_name', 'position', 'business_type', 'phone', 'email',
  'website', 'suburb', 'service_area', 'managed_properties', 'managed_properties_verified', 'source', 'source_url',
  'verification_status', 'verified_on', 'date_identified', 'last_contact', 'next_follow_up', 'stage', 'priority',
  'est_value', 'notes'];

export function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
