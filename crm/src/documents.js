// Phase 7: branded commercial documents, rendered as print-ready HTML (A4, "Save as PDF" from any browser).
// Obsidian / copper / ivory. Real Alliance logo and job photography only.
import { BUSINESS, esc, fmtMoney, brisbaneToday } from './domain.js';
import { SNAPSHOT_DISCLAIMER, REVIEW_SCOPE, REVIEW_LIMITATIONS } from './templates.js';
import { ASSETS } from './assets.generated.js';

const CSS = `
:root{--ob:#121314;--ob2:#1d1f21;--cu:#c06a3b;--cu2:#e07a45;--iv:#f6f1e7;--iv2:#ebe3d3;--ink:#1a1b1c;--mut:#5d5850}
*{box-sizing:border-box}html{background:#cfc9bd}body{margin:0;font:10.5pt/1.5 "Helvetica Neue",Helvetica,Arial,sans-serif;color:var(--ink)}
.page{width:210mm;min-height:297mm;margin:12px auto;background:var(--iv);position:relative;box-shadow:0 2px 18px rgba(0,0,0,.25);display:flex;flex-direction:column}
.band{background:var(--ob);color:var(--iv);padding:14mm 16mm 10mm;display:flex;justify-content:space-between;align-items:flex-end;gap:10mm;border-bottom:3px solid var(--cu)}
.band img{height:20mm}.band .meta{text-align:right;font-size:8.5pt;letter-spacing:.06em;color:#d9cfbd}
.kicker{font-size:8pt;letter-spacing:.22em;text-transform:uppercase;color:var(--cu)}
h1{font:600 23pt/1.15 Georgia,"Times New Roman",serif;margin:2mm 0 0;color:var(--iv)}
h2{font:600 13pt/1.25 Georgia,"Times New Roman",serif;margin:7mm 0 2.5mm;color:var(--ob);border-bottom:1px solid var(--cu);padding-bottom:1.5mm}
h3{font-size:10pt;margin:4mm 0 1.5mm;letter-spacing:.04em;text-transform:uppercase;color:var(--cu)}
.body{padding:8mm 16mm 6mm;flex:1}
p{margin:0 0 2.5mm}ul{margin:0 0 3mm;padding-left:5mm}li{margin:0 0 1.2mm}
table{width:100%;border-collapse:collapse;margin:1mm 0 4mm;font-size:9.5pt}th,td{text-align:left;vertical-align:top;padding:2mm 2.5mm;border-bottom:1px solid #d8cfbe}
th{background:var(--ob2);color:var(--iv);font-weight:600;font-size:8.5pt;letter-spacing:.05em;text-transform:uppercase}
td.k{width:38%;color:var(--mut);font-weight:600}
.box{border:1px solid var(--cu);background:#fbf8f2;padding:3.5mm 4mm;margin:3mm 0 4mm;font-size:9.5pt}
.box.dark{background:var(--ob);color:var(--iv);border-color:var(--ob)}
.price{font:600 20pt Georgia,serif;color:var(--cu)}
.cols{display:grid;grid-template-columns:1fr 1fr;gap:6mm}
.photo{width:100%;height:50mm;object-fit:cover;object-position:center 30%;display:block;filter:saturate(.9)}
.line{border-bottom:1px solid #b9ae9b;height:7mm}
.check{display:inline-block;width:3.6mm;height:3.6mm;border:1.2px solid var(--ob);margin-right:2mm;vertical-align:-0.6mm}
.foot{background:var(--ob);color:#cfc5b2;font-size:7.8pt;padding:4mm 16mm;display:flex;justify-content:space-between;gap:6mm;border-top:3px solid var(--cu)}
.foot b{color:var(--iv)}
.tag{display:inline-block;padding:.6mm 2mm;border:1px solid var(--cu);color:var(--cu);font-size:7.8pt;letter-spacing:.08em;text-transform:uppercase}
.toolbar{position:sticky;top:0;z-index:5;background:var(--ob);padding:8px;text-align:center}
.toolbar button{background:var(--cu);color:#fff;border:0;padding:9px 18px;font-weight:700;border-radius:4px;cursor:pointer}
@media screen and (max-width:820px){.page{width:100%;min-height:auto;margin:0;box-shadow:none}.band,.body,.foot{padding-left:6mm;padding-right:6mm}.cols{grid-template-columns:1fr}.band{flex-direction:column;align-items:flex-start}.band .meta{text-align:left}}
@media print{html{background:none}body{font-size:9.4pt;line-height:1.42}.page{margin:0;box-shadow:none;min-height:296mm;overflow:visible;break-after:page}.page:last-child{break-after:auto}.toolbar{display:none}.band{padding:10mm 14mm 7mm}.band img{height:16mm}h1{font-size:20pt}h2{margin:4.5mm 0 2mm;font-size:12pt}.body{padding:6mm 14mm 4mm}.photo{height:42mm}li{margin:0 0 .8mm}table{margin:1mm 0 3mm}th,td{padding:1.5mm 2.2mm}.box{margin:2.5mm 0 3mm;padding:2.5mm 3.5mm}.foot{padding:3mm 14mm}}
@page{size:A4;margin:0}`;

function shell(title, pages) {
  return `<!doctype html><html lang="en-AU"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><link rel="icon" href="data:,"><title>${esc(title)} | ${esc(BUSINESS.legalName)}</title><style>${CSS}</style>
<script src="/doc.js" defer></script></head>
<body><div class="toolbar"><button type="button" id="print">Print / Save as PDF</button></div>${pages.join('')}</body></html>`;
}

function page({ kicker, title, meta = '', body }) {
  return `<section class="page"><header class="band"><div><img src="${ASSETS.logo}" alt="Alliance Group"><div class="kicker" style="margin-top:5mm">${esc(kicker)}</div><h1>${esc(title)}</h1></div>
<div class="meta">${meta}</div></header><div class="body">${body}</div>
<footer class="foot"><div><b>${esc(BUSINESS.legalName)}</b><br>${esc(BUSINESS.licenceLine)}</div>
<div style="text-align:right">${esc(BUSINESS.phone)} · ${esc(BUSINESS.email)}<br>${esc(BUSINESS.websiteShort)} · ${esc(BUSINESS.area.split(',')[0])} &amp; SEQ</div></footer></section>`;
}

const yn = v => ({ yes: 'Yes', no: 'No', partial: 'Partly', unknown: 'Not known' }[v] || 'Not known');
const list = items => `<ul>${items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>`;
const lines = (text, empty) => {
  const items = String(text || '').split(/\r?\n/).map(s => s.replace(/^[-•*]\s*/, '').trim()).filter(Boolean);
  return items.length ? list(items) : `<p style="color:var(--mut)">${esc(empty)}</p>`;
};
const recipientBlock = p => p ? `<b>${esc(p.business_name)}</b>${p.contact_name ? '<br>Attn: ' + esc(p.contact_name) + (p.position ? ', ' + esc(p.position) : '') : ''}${p.email ? '<br>' + esc(p.email) : ''}` : '';

// 1. Compliance Shield one-page overview
export function overviewDoc() {
  return shell('Compliance Shield overview', [page({ kicker: 'Compliance Shield', title: 'Asbestos documentation support for managed property',
    meta: `For property, strata and building managers<br>${esc(BUSINESS.area.split(',').slice(0, 3).join(','))} &amp; SEQ`,
    body: `<img class="photo" src="${ASSETS.photo}" alt="Alliance asbestos job, Brisbane">
<p style="font-size:7.5pt;color:var(--mut);margin-top:1mm">Alliance job photo, Brisbane.</p>
<p>Older buildings carry asbestos documentation obligations, and the paperwork is often scattered, out of date or missing. Compliance Shield is a straightforward way to find out where your documents stand and what to do next. Every step is scoped in writing before you pay anything.</p>
<div class="cols"><div>
<h2>1 · Free Property Compliance Snapshot</h2>
<p>A 15-minute screening conversation about one building: property type and age, whether an asbestos register and management plan exist, when they were last reviewed, previous asbestos work and whether records are on hand. You get a one-page summary.</p>
<p class="tag">No cost · No obligation</p>
<h2>2 · Document Review</h2>
<p><span class="price">${fmtMoney(BUSINESS.reviewFeeCents)}</span> + GST, starting price</p>
${list(REVIEW_SCOPE)}
</div><div>
<h2>3 · Ongoing support</h2>
<p>For managers who want continuity across a portfolio: documentation support, record maintenance, periodic review and portfolio visibility. Levels and pricing are agreed in writing to suit the portfolio.</p>
<h2>When work is needed</h2>
<p>Alliance carries out asbestos removal within its licence scope, plus roofing, strip-outs, decontamination, mould remediation and make-safes. Work outside our licence scope is carried out by appropriately licensed subcontractors and disclosed to you up front. All further work is quoted separately.</p>
<div class="box dark"><b>What Compliance Shield is not.</b> It is not a physical inspection, an asbestos register, a statutory assessment or a compliance certification, and it does not guarantee any audit, inspection or regulatory outcome.</div>
<p><b>Book a snapshot:</b> ${esc(BUSINESS.phone)} · ${esc(BUSINESS.email)}</p>
</div></div>` })]);
}

// 2. Free Property Compliance Snapshot form (blank) / summary (filled)
export function snapshotDoc(s = null, p = null) {
  const v = k => s ? esc(s[k] || '') : '';
  const row = (label, val) => `<tr><td class="k">${label}</td><td>${s ? val : '<div class="line"></div>'}</td></tr>`;
  const filled = !!s;
  const body = `${filled ? `<p>${recipientBlock(p)}</p>` : '<p>Use one form per property. Record only what the customer tells you; mark anything uncertain as "Not known".</p>'}
<table>
${row('Property name', v('property_name'))}
${row('Property address', v('property_address'))}
${row('Property type', v('property_type'))}
${row('Approximate construction age', v('construction_era'))}
${row('Asbestos register exists?', filled ? yn(s.register_exists) : '<span class="check"></span>Yes <span class="check"></span>No <span class="check"></span>Not known')}
${row('Asbestos management plan exists?', filled ? yn(s.amp_exists) : '<span class="check"></span>Yes <span class="check"></span>No <span class="check"></span>Not known')}
${row('Last review date (if known)', v('last_review_date') || (filled ? 'Not known' : ''))}
${row('Previous asbestos work?', filled ? yn(s.previous_asbestos_work) : '<span class="check"></span>Yes <span class="check"></span>No <span class="check"></span>Not known')}
${row('Records available?', filled ? yn(s.records_available) : '<span class="check"></span>Yes <span class="check"></span>Partly <span class="check"></span>No <span class="check"></span>Not known')}
${row('Who manages the property', v('managed_by'))}
${row('Wants further assistance?', filled ? yn(s.wants_assistance) : '<span class="check"></span>Yes <span class="check"></span>No <span class="check"></span>Not yet')}
</table>
${filled ? `<h3>Initial screening summary</h3>${snapshotSummary(s)}` : '<h3>Notes</h3><div class="line"></div><div class="line"></div><div class="line"></div>'}
${filled && s.notes ? `<h3>Notes</h3><p>${esc(s.notes)}</p>` : ''}
<div class="box"><b>Important.</b> ${esc(SNAPSHOT_DISCLAIMER)}</div>
<p style="font-size:9pt">Next step if documents need a closer look: Document Review from ${fmtMoney(BUSINESS.reviewFeeCents)} + GST, scoped in writing first.</p>`;
  return shell(filled ? 'Property Compliance Snapshot summary' : 'Property Compliance Snapshot form', [page({ kicker: 'Free Property Compliance Snapshot',
    title: filled ? 'Initial screening summary' : 'Screening form', meta: filled ? `Snapshot date ${esc(s.completed_ms ? brisbaneToday(s.completed_ms) : brisbaneToday(s.created_ms))}<br>Ref ${esc(s.id.slice(0, 8).toUpperCase())}` : 'Date ____ / ____ / 20____', body })]);
}

export function snapshotSummary(s) {
  const pts = [];
  pts.push(s.register_exists === 'yes' ? 'An asbestos register was reported to exist.' : s.register_exists === 'no' ? 'No asbestos register was reported.' : 'It is not known whether an asbestos register exists.');
  pts.push(s.amp_exists === 'yes' ? 'An asbestos management plan was reported to exist.' : s.amp_exists === 'no' ? 'No asbestos management plan was reported.' : 'It is not known whether an asbestos management plan exists.');
  pts.push(s.last_review_date ? `Last review date reported: ${s.last_review_date}.` : 'No last review date was provided.');
  if (s.previous_asbestos_work === 'yes') pts.push('Previous asbestos work was reported; related removal and clearance records may be relevant.');
  pts.push(s.records_available === 'yes' ? 'Records were reported as available.' : s.records_available === 'partial' ? 'Records were reported as partly available.' : s.records_available === 'no' ? 'Records were reported as not available.' : 'Availability of records is not known.');
  const gaps = s.register_exists !== 'yes' || s.amp_exists !== 'yes' || !s.last_review_date || s.records_available !== 'yes';
  pts.push(gaps ? 'Based on these answers, a review of the available documentation may be appropriate.' : 'Based on these answers, no immediate documentation gaps were identified in this conversation.');
  return list(pts);
}

// 3. Document review proposal
export function proposalDoc(v, p) {
  const total = v.fee_ex_gst_cents + v.gst_cents;
  return shell('Document review proposal', [page({ kicker: 'Compliance Shield · Proposal', title: 'Asbestos document review',
    meta: `Proposal date ${esc(brisbaneToday(v.proposed_ms))}<br>Ref ${esc(v.id.slice(0, 8).toUpperCase())}<br>Valid 30 days`,
    body: `<div class="cols"><div><h3>Prepared for</h3><p>${recipientBlock(p)}</p></div><div><h3>Property</h3><p>${esc(v.property_address)}</p></div></div>
<h2>Scope</h2>${list(REVIEW_SCOPE)}${v.scope_notes ? `<p><b>Scope notes:</b> ${esc(v.scope_notes)}</p>` : ''}
<h2>Documents to supply</h2><p>Whatever you have of: asbestos register(s), asbestos management plan, inspection or assessment reports, historical removal documentation, clearance documentation and other relevant property records (plans, prior works).</p>
<h2>Fee</h2><table><tr><th>Item</th><th style="text-align:right">Amount</th></tr>
<tr><td>Asbestos document review (desktop)</td><td style="text-align:right">${fmtMoney(v.fee_ex_gst_cents)}</td></tr>
<tr><td>GST</td><td style="text-align:right">${fmtMoney(v.gst_cents)}</td></tr>
<tr><td><b>Total inc GST</b></td><td style="text-align:right"><b>${fmtMoney(total)}</b></td></tr></table>
<h2>Scope limitations</h2>${list(REVIEW_LIMITATIONS)}
<div class="box"><b>To accept:</b> reply in writing to approve this proposal and send the documents you have. Work starts once approval and documents are received. Invoice issued on approval.</div>` })]);
}

// 4. Document review findings report
export function findingsDoc(v, p) {
  return shell('Document review findings', [page({ kicker: 'Compliance Shield · Findings report', title: 'Asbestos document review findings',
    meta: `Review date ${esc(v.review_date || 'not set')}<br>Ref ${esc(v.id.slice(0, 8).toUpperCase())}`,
    body: `<div class="cols"><div><h3>Prepared for</h3><p>${recipientBlock(p)}</p></div><div><h3>Property</h3><p>${esc(v.property_address)}</p></div></div>
<h2>Documents received</h2>${lines(v.documents_received, 'None recorded.')}
<h2>Documents not supplied</h2>${lines(v.documents_not_supplied, 'None recorded.')}
<h2>Apparent inconsistencies</h2>${lines(v.inconsistencies, 'None identified in the documents supplied.')}
<h2>Items requiring clarification</h2>${lines(v.clarifications, 'None recorded.')}
<h2>Recommended next steps</h2>${lines(v.next_steps, 'None recorded.')}
<h2>Scope limitations</h2>${list([...REVIEW_LIMITATIONS, ...String(v.limitations || '').split(/\r?\n/).map(s => s.trim()).filter(Boolean)])}
<p style="font-size:9pt">Additional work arising from these findings is separately scoped and quoted.</p>` })]);
}

// 5. Membership comparison
export function membershipDoc(tiers) {
  const active = tiers.filter(t => t.active);
  const feats = [...new Set(active.flatMap(t => JSON.parse(t.features || '[]')))];
  const emergency = active.some(t => t.emergency_response && t.capacity_verified && t.terms_verified);
  const head = `<tr><th>Included</th>${active.map(t => `<th>${esc(t.name)}</th>`).join('')}</tr>`;
  const rows = feats.map(f => `<tr><td>${esc(f)}</td>${active.map(t => `<td>${JSON.parse(t.features || '[]').includes(f) ? '✓' : '—'}</td>`).join('')}</tr>`).join('');
  const price = `<tr><td><b>Price</b></td>${active.map(t => `<td><b>${t.price_ex_gst_cents ? fmtMoney(t.price_ex_gst_cents) + ' + GST' + (t.billing_period !== 'not_set' ? ' / ' + t.billing_period.replace('ly', '') : '') : 'Quoted to suit portfolio'}</b></td>`).join('')}</tr>`;
  const em = emergency ? `<tr><td>Emergency response arrangement (as per signed terms)</td>${active.map(t => `<td>${t.emergency_response && t.capacity_verified && t.terms_verified ? '✓' : '—'}</td>`).join('')}</tr>` : '';
  return shell('Compliance Shield membership comparison', [page({ kicker: 'Compliance Shield · Membership', title: 'Membership options', meta: `Issued ${esc(brisbaneToday())}`,
    body: `<p>Membership suits managers who want continuity across several buildings rather than one-off reviews. Final inclusions, response arrangements and price are set out in a written agreement before anything starts.</p>
<table>${head}${rows}${em}${price}</table>
<div class="box"><b>Please note.</b> Membership supports your documentation and gives you an agreed point of contact. It does not guarantee any audit, inspection or regulatory outcome and is not a compliance certification. Physical works are quoted separately.</div>` })]);
}

// 6. Customer onboarding checklist
export function onboardingDoc(p = null) {
  const items = [
    ['Customer details', ['Business name, ABN and billing contact confirmed', 'Primary contact and after-hours contact recorded', 'Purchase order or approval process noted']],
    ['Properties', ['Property list with addresses and approximate construction age', 'Site access arrangements and keys/codes process', 'Known hazards or restricted areas recorded']],
    ['Documents', ['Asbestos register(s) received', 'Asbestos management plan received', 'Previous removal and clearance documentation received', 'Missing documents listed and requested']],
    ['Agreement', ['Scope agreed in writing', 'Price and invoicing terms agreed in writing', 'Response arrangements (if any) agreed in writing and confirmed deliverable', 'Scope limitations explained and acknowledged']],
    ['Communications', ['Preferred contact method and consent recorded', 'Who receives findings and invoices', 'First review date booked']],
  ];
  return shell('Customer onboarding checklist', [page({ kicker: 'Compliance Shield · Onboarding', title: 'Customer onboarding checklist',
    meta: p ? recipientBlock(p) : 'Customer ______________________',
    body: items.map(([h, xs]) => `<h2>${esc(h)}</h2>${xs.map(x => `<p><span class="check"></span>${esc(x)}</p>`).join('')}`).join('') +
      `<p style="margin-top:6mm">Completed by ____________________ &nbsp; Date ____ / ____ / 20____</p>` })]);
}
