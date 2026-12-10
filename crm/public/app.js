(() => {
'use strict';
// ---------- tiny helpers (no innerHTML with data: everything goes through text nodes) ----------
const $ = s => document.querySelector(s);
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else if (k === 'value') el.value = v;
    else if (k === 'checked') el.checked = !!v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat(Infinity)) if (c !== null && c !== undefined && c !== false) el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return el;
}
const money = c => '$' + ((Number(c) || 0) / 100).toLocaleString('en-AU', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const dollars = c => (c === null || c === undefined) ? '' : (c / 100).toFixed(2);
const day = ms => ms ? new Date(ms + 36e6).toISOString().slice(0, 10) : '';
let toastTimer;
function toast(msg, err = false) {
  const t = $('#toast'); t.textContent = msg; t.className = 'toast show' + (err ? ' err' : '');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.className = 'toast', err ? 6000 : 2800);
}
async function api(path, opts = {}) {
  const init = { method: opts.method || 'GET', headers: { 'Accept': 'application/json' }, credentials: 'same-origin' };
  if (init.method !== 'GET') { init.headers['X-Alliance-CRM'] = '1'; init.headers['Content-Type'] = 'application/json'; init.body = JSON.stringify(opts.body || {}); }
  const res = await fetch(path, init);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) { const e = new Error(data.error || 'Request failed (' + res.status + ')'); e.status = res.status; e.data = data; throw e; }
  return data;
}
function formData(form) {
  const o = {};
  for (const el of form.elements) {
    if (!el.name) continue;
    if (el.type === 'checkbox') o[el.name] = el.checked;
    else o[el.name] = el.value.trim();
  }
  return o;
}
function field(name, label, opts = {}) {
  const { type = 'text', value = '', options, wide, required, placeholder, help } = opts;
  let input;
  if (type === 'select') input = h('select', { name, required }, options.map(([v, l]) => h('option', { value: v, selected: String(v) === String(value) ? 'selected' : null }, l)));
  else if (type === 'textarea') input = h('textarea', { name, required, placeholder }, value || '');
  else if (type === 'checkbox') return h('label', { class: 'chk' + (wide ? ' wide' : '') }, h('input', { type: 'checkbox', name, checked: !!value }), label);
  else input = h('input', { type, name, value: value ?? '', required, placeholder, inputmode: type === 'number' ? 'decimal' : null, step: type === 'number' ? 'any' : null });
  return h('label', { class: wide ? 'wide' : null }, label + (required ? ' *' : ''), input, help ? h('span', { class: 'muted small' }, help) : null);
}
function form(fields, submitLabel, onSubmit, extra) {
  const f = h('form', { class: 'f' }, fields, h('div', { class: 'row wide' }, h('button', { type: 'submit' }, submitLabel), extra || null));
  f.addEventListener('submit', async ev => {
    ev.preventDefault();
    const btn = f.querySelector('button[type=submit]'); btn.disabled = true;
    try { await onSubmit(formData(f), f); } catch (e) { handleErr(e); } finally { btn.disabled = false; }
  });
  return f;
}
function handleErr(e) {
  if (e.status === 409 && e.data?.duplicates) return toast('Possible duplicate: ' + e.data.duplicates.map(d => d.business_name + ' (' + d.reasons.join(', ') + ')').join('; '), true);
  if (e.status === 422 && e.data?.issues) return toast(e.message + ' ' + e.data.issues.join(' '), true);
  toast(e.message, true);
}

// ---------- state & routing ----------
const S = { me: null };
const DATE = () => new Date(Date.now() + 36e6).toISOString().slice(0, 10);
const stageLabel = k => (S.me.stages.find(s => s[0] === k) || [k, k])[1];
const STAGE_OPTS = () => S.me.stages.map(([k, l]) => [k, l]);
const SOURCES = [['manual', 'Manual entry'], ['job_site', 'Met on a job / snapshot left on site'], ['referral', 'Referral'], ['existing_customer', 'Existing customer'], ['website_enquiry', 'Website enquiry'], ['desk_research', 'Desk research (URL required)'], ['directory', 'Directory listing (URL required)']];
const VERIF = [['unverified', 'Unverified'], ['desk_verified', 'Desk-verified (official website)'], ['verified', 'Verified (spoken to / confirmed)'], ['rejected', 'Rejected / not a fit']];
const PRI = [['high', 'High'], ['medium', 'Medium'], ['low', 'Low']];
const YNU = [['unknown', 'Not known'], ['yes', 'Yes'], ['no', 'No']];

async function render() {
  const hash = location.hash || '#/today';
  const [, tab, id] = hash.split('/');
  for (const a of document.querySelectorAll('.tabs a')) a.classList.toggle('on', a.dataset.tab === tab || (tab === 'p' && a.dataset.tab === 'prospects'));
  const main = $('#main');
  main.replaceChildren(h('p', { class: 'muted' }, 'Loading…'));
  try {
    const views = { today: viewToday, pipeline: viewPipeline, prospects: viewProspects, p: () => viewProspect(id), enquiries: viewEnquiries, products: viewProducts, data: viewData };
    const node = await (views[tab] || viewToday)();
    main.replaceChildren(node);
  } catch (e) { main.replaceChildren(h('div', { class: 'notice' }, 'Could not load: ' + e.message)); }
}
window.addEventListener('hashchange', render);

// ---------- Today ----------
function metric(n, l, cls = '') { return h('div', { class: 'card metric ' + cls }, h('div', { class: 'n' }, n), h('div', { class: 'l' }, l)); }
function plink(id, title, meta, right) { return h('a', { class: 'item', href: '#/p/' + id }, h('div', {}, h('div', {}, title), meta ? h('div', { class: 'meta' }, meta) : null), right || null); }
function section(title, items, empty) { return [h('h2', {}, title, ' ', h('span', { class: 'pill' }, String(items.length))), items.length ? h('div', { class: 'list' }, items) : h('p', { class: 'muted small' }, empty)]; }

async function viewToday() {
  const d = await api('/api/dashboard');
  const m = d.metrics, r = d.revenue, v = d.views;
  return h('div', {},
    h('h1', {}, 'Today · ', d.today),
    ...section('Today’s priorities', v.priorities.map(x => plink(x.prospect_id, x.label, x.business_name)), 'Nothing due. Add prospects or set follow-ups.'),
    h('h2', {}, 'Money — certainty ladder'),
    h('p', { class: 'muted small' }, 'Each line is a different level of certainty. They are never added together. Only "Collected" is money in the bank.'),
    h('div', { class: 'ladder' },
      metric(money(r.potential), 'Potential (estimates, ex GST)', 'money'),
      metric(money(r.quoted), 'Quoted (proposals out, ex GST)', 'money'),
      metric(money(r.approved), 'Approved by customer (ex GST)', 'money'),
      metric(money(r.invoiced_inc), 'Invoiced (inc GST)', 'money real'),
      metric(money(r.collected_inc), 'Collected (inc GST)', 'money real'),
      metric(money(r.outstanding_inc), 'Outstanding (inc GST)', 'money')),
    h('h2', {}, 'Pipeline numbers'),
    h('div', { class: 'grid' },
      metric(m.total_prospects, 'Total prospects'), metric(m.qualified_prospects, 'Qualified'), metric(m.conversations_started, 'Conversations started'),
      metric(m.snapshots_offered, 'Snapshots offered'), metric(m.snapshots_completed, 'Snapshots completed'), metric(m.reviews_proposed, 'Paid reviews proposed'),
      metric(m.reviews_approved, 'Reviews approved'), metric(m.reviews_completed, 'Reviews completed'), metric(m.invoices_outstanding, 'Invoices outstanding'),
      metric(m.membership_customers, 'Membership customers'), metric(m.follow_ups_due_today, 'Follow-ups due today'), metric(m.follow_ups_overdue, 'Follow-ups overdue')),
    h('div', { class: 'two' },
      h('div', {}, ...section('Follow-ups due', v.follow_ups_due.map(f => plink(f.prospect_id, f.business_name, (f.overdue ? 'OVERDUE ' : '') + f.due_date + (f.note ? ' · ' + f.note : '')) ), 'No open follow-ups.')),
      h('div', {}, ...section('New prospects (14 days)', v.new_prospects.map(p => plink(p.id, p.business_name, stageLabel(p.stage), h('span', { class: 'pill ' + (p.priority === 'high' ? 'high' : '') }, p.priority))), 'None.')),
      h('div', {}, ...section('Interested', v.interested.map(p => plink(p.id, p.business_name, 'Next: offer a snapshot')), 'None yet.')),
      h('div', {}, ...section('Snapshots outstanding', v.snapshots_outstanding.map(s => plink(s.prospect_id, s.business_name, s.property_address)), 'None.')),
      h('div', {}, ...section('Proposals awaiting response', v.proposals_awaiting_response.map(x => plink(x.prospect_id, x.business_name, x.property_address + ' · sent ' + x.proposed, h('span', { class: 'pill cu' }, money(x.fee_ex_gst_cents)))), 'None.')),
      h('div', {}, ...section('Reviews awaiting approval', v.reviews_awaiting_approval.map(x => plink(x.prospect_id, x.business_name, x.property_address, h('span', { class: 'pill cu' }, money(x.fee_ex_gst_cents)))), 'None.')),
      h('div', {}, ...section('Reviews in progress', v.reviews_in_progress.map(x => plink(x.prospect_id, x.business_name, x.property_address + ' · ' + x.status)), 'None.')),
      h('div', {}, ...section('Invoices outstanding', v.invoices_outstanding.map(i => plink(i.prospect_id, i.business_name, (i.invoice_number || '') + (i.due_date ? ' · due ' + i.due_date : '') + (i.overdue ? ' · OVERDUE' : ''), h('span', { class: 'pill ' + (i.overdue ? 'high' : '') }, money(i.outstanding_cents)))), 'None.')),
      h('div', {}, ...section('Membership renewals (60 days)', v.membership_renewals.map(x => plink(x.prospect_id, x.business_name, x.tier_name + ' · renews ' + x.renewal_date)), 'None.')),
      h('div', {}, ...section('Won (90 days)', v.won.map(p => plink(p.id, p.business_name, 'Won')), 'None yet.'),
        ...section('Lost (90 days)', v.lost.map(p => plink(p.id, p.business_name, p.lost_reason || 'Lost')), 'None.'))));
}

// ---------- Pipeline board ----------
async function viewPipeline() {
  const [{ prospects }, d] = await Promise.all([api('/api/prospects'), api('/api/dashboard')]);
  return h('div', {}, h('h1', {}, 'Pipeline'),
    h('p', { class: 'muted small' }, 'Swipe sideways on a phone. Open a prospect to move it between stages.'),
    h('div', { class: 'board' }, d.pipeline.map(col => h('div', { class: 'col' },
      h('h4', {}, h('span', {}, col.label), h('span', {}, String(col.count) + (col.value_cents ? ' · ' + money(col.value_cents) : ''))),
      h('div', { class: 'list' }, prospects.filter(p => p.stage === col.key).map(p => plink(p.id, p.business_name, (p.next_follow_up ? 'Follow up ' + p.next_follow_up : 'No follow-up set'), h('span', { class: 'pill ' + (p.priority === 'high' ? 'high' : '') }, p.priority))))))));
}

// ---------- Prospects list ----------
async function viewProspects() {
  const wrap = h('div', {});
  const listEl = h('div', { class: 'list' });
  const q = h('input', { type: 'search', placeholder: 'Search name, suburb, email, notes…', 'aria-label': 'Search' });
  const st = h('select', { 'aria-label': 'Stage' }, h('option', { value: '' }, 'All stages'), STAGE_OPTS().map(([k, l]) => h('option', { value: k }, l)));
  const pr = h('select', { 'aria-label': 'Priority' }, h('option', { value: '' }, 'Any priority'), PRI.map(([k, l]) => h('option', { value: k }, l)));
  const vf = h('select', { 'aria-label': 'Verification' }, h('option', { value: '' }, 'Any verification'), VERIF.map(([k, l]) => h('option', { value: k }, l)));
  const due = h('select', { 'aria-label': 'Follow-up' }, h('option', { value: '' }, 'Any follow-up'), h('option', { value: 'today' }, 'Due today or overdue'), h('option', { value: 'overdue' }, 'Overdue'));
  let timer;
  async function load() {
    const p = new URLSearchParams({ q: q.value, stage: st.value, priority: pr.value, verification: vf.value, due: due.value });
    for (const [k, v] of [...p]) if (!v) p.delete(k);
    const { prospects } = await api('/api/prospects?' + p);
    listEl.replaceChildren(...(prospects.length ? prospects.map(x => plink(x.id, x.business_name,
      [stageLabel(x.stage), x.suburb, x.contact_name, x.next_follow_up ? 'follow up ' + x.next_follow_up : ''].filter(Boolean).join(' · '),
      h('div', { class: 'row' }, h('span', { class: 'pill ' + (x.verification_status === 'unverified' ? 'warn' : 'ok') }, x.verification_status.replace('_', '-')), h('span', { class: 'pill ' + (x.priority === 'high' ? 'high' : '') }, x.priority)))) : [h('p', { class: 'muted' }, 'No prospects match.')]));
  }
  for (const el of [st, pr, vf, due]) el.addEventListener('change', load);
  q.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(load, 250); });
  wrap.append(h('h1', {}, 'Prospects'), h('div', { class: 'toolbar' }, q, st, pr, vf, due), listEl,
    h('details', {}, h('summary', {}, 'Add a prospect manually'), prospectForm({}, async (data, f) => {
      try { const r = await api('/api/prospects', { method: 'POST', body: data }); toast('Prospect added.'); location.hash = '#/p/' + r.prospect.id; }
      catch (e) {
        if (e.status === 409 && e.data?.duplicates && confirm('Possible duplicate of: ' + e.data.duplicates.map(d => d.business_name + ' (' + d.reasons.join(', ') + ')').join('; ') + '\n\nCreate anyway?')) {
          const r = await api('/api/prospects', { method: 'POST', body: { ...data, confirm_duplicate: true } }); location.hash = '#/p/' + r.prospect.id;
        } else if (e.status !== 409) throw e;
      }
    })));
  await load();
  return wrap;
}

function prospectForm(p, onSubmit, submitLabel = 'Save prospect') {
  return form([
    field('business_name', 'Business name', { value: p.business_name, required: true }),
    field('business_type', 'Business type', { value: p.business_type, placeholder: 'Strata manager, property manager, commercial owner…' }),
    field('contact_name', 'Contact name', { value: p.contact_name, help: 'Only a real person you have confirmed. Leave blank if unknown.' }),
    field('position', 'Position', { value: p.position }),
    field('phone', 'Phone', { type: 'tel', value: p.phone }),
    field('email', 'Email', { type: 'email', value: p.email }),
    field('website', 'Website', { value: p.website }),
    field('suburb', 'Suburb', { value: p.suburb }),
    field('service_area', 'Service area', { value: p.service_area }),
    field('source', 'Source', { type: 'select', options: SOURCES, value: p.source || 'manual', required: true }),
    field('source_url', 'Evidence / source URL', { value: p.source_url, help: 'Required for desk research and directory sources.' }),
    field('verification_status', 'Verification', { type: 'select', options: VERIF, value: p.verification_status || 'unverified' }),
    field('verified_on', 'Verified on', { type: 'date', value: p.verified_on }),
    field('date_identified', 'Date identified', { type: 'date', value: p.date_identified || DATE() }),
    field('priority', 'Priority', { type: 'select', options: PRI, value: p.priority || 'medium' }),
    field('est_value', 'Estimated opportunity value $ (ex GST)', { type: 'number', value: dollars(p.est_value_cents ?? 0) }),
    field('managed_properties', 'Number of managed properties', { type: 'number', value: p.managed_properties ?? '' }),
    field('managed_properties_verified', 'Property count verified', { type: 'checkbox', value: p.managed_properties_verified }),
    field('notes', 'Notes', { type: 'textarea', value: p.notes, wide: true }),
  ], submitLabel, onSubmit);
}

// ---------- Prospect detail ----------
async function viewProspect(id) {
  const d = await api('/api/prospects/' + id);
  const p = d.prospect;
  const reload = () => render();
  const post = async (path, body, msg) => { await api(path, { method: 'POST', body }); toast(msg); reload(); };
  const patch = async (path, body, msg) => { await api(path, { method: 'PATCH', body }); toast(msg); reload(); };

  const stageSel = h('select', { 'aria-label': 'Stage' }, STAGE_OPTS().map(([k, l]) => h('option', { value: k, selected: k === p.stage ? 'selected' : null }, l)));
  stageSel.addEventListener('change', async () => {
    const body = { stage: stageSel.value };
    if (stageSel.value === 'lost') { const why = prompt('Why was it lost?'); if (!why) { stageSel.value = p.stage; return; } body.lost_reason = why; }
    try { await patch('/api/prospects/' + id, body, 'Stage updated.'); } catch (e) { handleErr(e); stageSel.value = p.stage; }
  });

  const head = h('div', {},
    h('p', {}, h('a', { href: '#/prospects' }, '← Prospects')),
    h('h1', {}, p.business_name),
    h('div', { class: 'row' }, h('span', { class: 'pill cu' }, stageLabel(p.stage)), h('span', { class: 'pill ' + (p.verification_status === 'unverified' ? 'warn' : 'ok') }, p.verification_status.replace('_', '-')),
      h('span', { class: 'pill ' + (p.priority === 'high' ? 'high' : '') }, p.priority + ' priority'), p.est_value_cents ? h('span', { class: 'pill' }, 'est. ' + money(p.est_value_cents)) : null),
    h('p', { class: 'muted small' }, [p.contact_name && (p.contact_name + (p.position ? ', ' + p.position : '')), p.phone, p.email, p.suburb].filter(Boolean).join(' · ') || 'No contact details yet.'),
    h('div', { class: 'row' }, p.phone ? h('a', { class: 'btn ghost', href: 'tel:' + p.phone.replace(/\s/g, '') }, 'Call') : null, h('label', {}, 'Stage', stageSel)),
    p.source_url ? h('p', { class: 'small' }, 'Source: ', h('a', { href: p.source_url, target: '_blank', rel: 'noopener noreferrer' }, p.source_url), ' (' + p.source + ', ' + (p.verified_on ? 'verified ' + p.verified_on : 'not verified') + ')') : h('p', { class: 'small muted' }, 'Source: ' + p.source));

  // follow-ups
  const fu = h('div', {}, h('h2', {}, 'Follow-ups'),
    h('div', { class: 'list' }, d.followups.filter(f => f.status === 'open').map(f => h('div', { class: 'item' },
      h('div', {}, h('div', {}, f.due_date + (f.due_date < DATE() ? ' — overdue' : '')), h('div', { class: 'meta' }, f.note || '')),
      h('div', { class: 'row' }, h('button', { class: 'ghost', onclick: () => patch('/api/followups/' + f.id, { status: 'done' }, 'Done.').catch(handleErr) }, 'Done'),
        h('button', { class: 'ghost', onclick: () => { const nd = prompt('New date (YYYY-MM-DD)', f.due_date); if (nd) patch('/api/followups/' + f.id, { due_date: nd }, 'Moved.').catch(handleErr); } }, 'Move'))))),
    form([field('due_date', 'Follow-up date', { type: 'date', required: true, value: '' }), field('note', 'What to do', { placeholder: 'Call back re snapshot' })], 'Add follow-up',
      data => post('/api/prospects/' + id + '/followups', data, 'Follow-up set.')));

  // activity log
  const act = h('div', {}, h('h2', {}, 'Log activity'),
    form([field('kind', 'Type', { type: 'select', options: [['call', 'Phone call'], ['note', 'Note'], ['meeting', 'Meeting'], ['email_manual', 'Email I sent myself'], ['sms_manual', 'SMS I sent myself'], ['site_visit', 'Site visit']] }),
      field('date', 'Date', { type: 'date', value: DATE() }), field('detail', 'What happened', { type: 'textarea', wide: true, required: true })], 'Log it',
      data => post('/api/prospects/' + id + '/activities', data, 'Logged.')));

  // snapshots
  const snap = h('div', {}, h('h2', {}, 'Free Property Compliance Snapshot'),
    ...d.snapshots.map(s => h('details', { open: s.status === 'offered' ? true : null }, h('summary', {}, (s.property_name ? s.property_name + ' — ' : '') + s.property_address + ' · ' + s.status),
      h('p', {}, h('a', { href: '/doc/snapshot/' + s.id, target: '_blank' }, 'Open one-page summary (print / PDF)')),
      s.status === 'offered' ? snapshotForm(s, async (data) => { await patch('/api/snapshots/' + s.id, data, 'Saved.'); }, async (data) => { await patch('/api/snapshots/' + s.id, { ...data, status: 'completed' }, 'Snapshot completed.'); }) : null)),
    h('details', {}, h('summary', {}, 'Offer a new snapshot'), form([field('property_name', 'Property name'), field('property_address', 'Property address', { required: true }), field('property_type', 'Property type')], 'Record snapshot offered',
      data => post('/api/prospects/' + id + '/snapshots', data, 'Snapshot recorded.'))));

  // reviews
  const nextReview = { proposed: [['awaiting_approval', 'Proposal sent — awaiting approval'], ['declined', 'Declined'], ['withdrawn', 'Withdraw']], awaiting_approval: [['approved', 'Customer approved'], ['declined', 'Declined'], ['withdrawn', 'Withdraw']], approved: [['in_progress', 'Start review'], ['withdrawn', 'Withdraw']], in_progress: [['completed', 'Mark completed']] };
  const rev = h('div', {}, h('h2', {}, 'Document review ($395 + GST from)'),
    ...d.reviews.map(v => h('details', { open: ['approved', 'in_progress', 'awaiting_approval', 'proposed'].includes(v.status) ? true : null },
      h('summary', {}, v.property_address + ' · ' + v.status.replace('_', ' ') + ' · ' + money(v.fee_ex_gst_cents) + ' + GST'),
      h('p', { class: 'row' }, h('a', { href: '/doc/proposal/' + v.id, target: '_blank' }, 'Proposal (print / PDF)'),
        ['approved', 'in_progress', 'completed'].includes(v.status) ? h('a', { href: '/doc/findings/' + v.id, target: '_blank' }, 'Findings report (print / PDF)') : null),
      v.approval_evidence ? h('p', { class: 'small muted' }, 'Approval: ' + v.approval_evidence) : null,
      h('div', { class: 'row' }, (nextReview[v.status] || []).map(([st, label]) => h('button', { class: st === 'declined' || st === 'withdrawn' ? 'danger' : '', onclick: async () => {
        const body = { status: st };
        if (st === 'approved') { const ev = prompt('How did the customer approve? (e.g. "Email 12 Dec from J. Smith" or PO number)', v.approval_evidence || ''); if (!ev) return; body.approval_evidence = ev; }
        try { await patch('/api/reviews/' + v.id, body, 'Review updated.'); } catch (e) { handleErr(e); }
      } }, label))),
      ['approved', 'in_progress'].includes(v.status) ? form([
        field('review_date', 'Review date', { type: 'date', value: v.review_date || DATE() }),
        field('documents_received', 'Documents received (one per line)', { type: 'textarea', value: v.documents_received, wide: true }),
        field('documents_not_supplied', 'Documents not supplied', { type: 'textarea', value: v.documents_not_supplied, wide: true }),
        field('inconsistencies', 'Apparent inconsistencies', { type: 'textarea', value: v.inconsistencies, wide: true }),
        field('clarifications', 'Items requiring clarification', { type: 'textarea', value: v.clarifications, wide: true }),
        field('next_steps', 'Recommended next steps', { type: 'textarea', value: v.next_steps, wide: true }),
        field('limitations', 'Additional scope limitations (standard ones are always included)', { type: 'textarea', value: v.limitations, wide: true }),
      ], 'Save findings', data => patch('/api/reviews/' + v.id, data, 'Findings saved.')) : null)),
    h('details', {}, h('summary', {}, 'Propose a document review'), form([
      field('property_address', 'Property address', { required: true, value: d.snapshots[0]?.property_address || '' }),
      field('fee_ex_gst', 'Fee $ ex GST (minimum 395)', { type: 'number', value: '395' }),
      field('snapshot_id', 'Linked snapshot', { type: 'select', options: [['', 'None'], ...d.snapshots.map(s => [s.id, s.property_address])] }),
      field('scope_notes', 'Scope notes', { type: 'textarea', wide: true })], 'Create proposal',
      data => post('/api/prospects/' + id + '/reviews', data, 'Proposal created. Open it to print or save as PDF.'))));

  // drafts
  const drafts = h('div', {}, h('h2', {}, 'Communication drafts'),
    h('p', { class: 'muted small' }, 'Drafts are never sent by this system. Approve a draft, send it yourself, then press "I sent it".'),
    ...d.drafts.map(x => draftCard(x, reload)),
    h('details', {}, h('summary', {}, 'New draft from a template'), form([
      field('template_key', 'Template', { type: 'select', options: S.me.templates.map(t => [t.key, t.title + ' (' + t.channel.replace('_', ' ') + ')']) }),
      field('snapshot_id', 'Use snapshot details', { type: 'select', options: [['', 'None'], ...d.snapshots.map(s => [s.id, s.property_address])] }),
      field('review_id', 'Use review details', { type: 'select', options: [['', 'None'], ...d.reviews.map(v => [v.id, v.property_address + ' (' + v.status + ')'])] })], 'Create draft',
      data => post('/api/prospects/' + id + '/drafts', data, 'Draft created — review it below.'))));

  // invoices
  const inv = h('div', {}, h('h2', {}, 'Invoices (tracking only)'),
    h('p', { class: 'muted small' }, 'Raise the real invoice in your accounting system, then record its number here. Payments are entered by you from your bank statement or remittance.'),
    h('div', { class: 'tablewrap' }, h('table', { class: 't' }, h('tr', {}, h('th', {}, 'Invoice'), h('th', {}, 'Total inc GST'), h('th', {}, 'Paid'), h('th', {}, 'Status'), h('th', {}, '')),
      d.invoices.map(i => h('tr', {}, h('td', {}, (i.invoice_number || '(draft)') + (i.description ? ' — ' + i.description : '')), h('td', {}, money(i.amount_ex_gst_cents + i.gst_cents)), h('td', {}, money(i.paid_cents) + (i.paid_date ? ' (' + i.paid_date + ')' : '')),
        h('td', {}, i.status + (i.due_date ? ' · due ' + i.due_date : '')),
        h('td', {}, h('div', { class: 'row' },
          i.status === 'draft' ? h('button', { class: 'ghost', onclick: () => { const n = prompt('Invoice number from your accounting system', i.invoice_number); if (!n) return; const dt = prompt('Issue date (YYYY-MM-DD)', DATE()); if (!dt) return; const due = prompt('Due date (YYYY-MM-DD)', '') || ''; patch('/api/invoices/' + i.id, { action: 'issue', invoice_number: n, issued_date: dt, due_date: due }, 'Issued.').catch(handleErr); } }, 'Issue') : null,
          ['issued', 'part_paid'].includes(i.status) ? h('button', { class: 'ghost', onclick: () => { const a = prompt('Total received so far, inc GST ($)'); if (!a) return; const dt = prompt('Date received (YYYY-MM-DD)', DATE()); if (!dt) return; const ref = prompt('Where did you see it? (bank statement line, remittance)'); if (!ref) return; patch('/api/invoices/' + i.id, { action: 'record_payment', paid_total_inc_gst: a, paid_date: dt, payment_reference: ref }, 'Payment recorded.').catch(handleErr); } }, 'Record payment') : null,
          ['draft', 'issued'].includes(i.status) && !i.paid_cents ? h('button', { class: 'danger', onclick: () => confirm('Void this invoice record?') && patch('/api/invoices/' + i.id, { action: 'void' }, 'Voided.').catch(handleErr) }, 'Void') : null)))))),
    h('details', {}, h('summary', {}, 'Record an invoice'), form([
      field('review_id', 'For review', { type: 'select', options: [['', 'Not a review'], ...d.reviews.filter(v => ['approved', 'in_progress', 'completed'].includes(v.status)).map(v => [v.id, v.property_address])] }),
      field('membership_id', 'For membership', { type: 'select', options: [['', 'Not a membership'], ...d.memberships.filter(m => m.status === 'active').map(m => [m.id, m.tier_name])] }),
      field('description', 'Description'), field('amount_ex_gst', 'Amount $ ex GST', { type: 'number', required: true }),
      field('invoice_number', 'Invoice number (from accounting system)'), field('issued_date', 'Issue date', { type: 'date' }), field('due_date', 'Due date', { type: 'date' }),
      field('status', 'Status', { type: 'select', options: [['draft', 'Draft (not issued yet)'], ['issued', 'Issued']] }), field('gst_free', 'GST-free', { type: 'checkbox' })], 'Record invoice',
      data => post('/api/prospects/' + id + '/invoices', data, 'Invoice recorded.'))));

  // memberships
  const memNext = { opportunity: [['proposed', 'Mark proposed']], proposed: [['active', 'Signed — activate']], active: [['lapsed', 'Lapsed']], lapsed: [['active', 'Reactivate']] };
  const mem = h('div', {}, h('h2', {}, 'Membership'),
    ...d.memberships.map(m => h('div', { class: 'item' }, h('div', {}, h('div', {}, m.tier_name + ' · ' + m.status), h('div', { class: 'meta' }, (m.agreed_price_ex_gst_cents ? money(m.agreed_price_ex_gst_cents) + ' + GST' : 'price not set') + (m.renewal_date ? ' · renews ' + m.renewal_date : ''))),
      h('div', { class: 'row' }, (memNext[m.status] || []).map(([st, label]) => h('button', { class: 'ghost', onclick: async () => {
        const body = { status: st };
        if (!m.agreed_price_ex_gst_cents && st !== 'cancelled') { const pr = prompt('Agreed price $ ex GST (per billing period)'); if (!pr) return; body.agreed_price_ex_gst = pr; }
        if (st === 'active') { body.start_date = prompt('Start date (YYYY-MM-DD) from the signed agreement', DATE()) || ''; body.renewal_date = prompt('Renewal date (YYYY-MM-DD)') || ''; }
        try { await patch('/api/memberships/' + m.id, body, 'Membership updated.'); } catch (e) { handleErr(e); }
      } }, label)), m.status !== 'cancelled' ? h('button', { class: 'danger', onclick: () => confirm('Cancel this membership record?') && patch('/api/memberships/' + m.id, { status: 'cancelled' }, 'Cancelled.').catch(handleErr) }, 'Cancel') : null))),
    h('details', {}, h('summary', {}, 'Record a membership opportunity'), tierForm(id, post)));

  const edit = h('details', {}, h('summary', {}, 'Edit details'), prospectForm(p, async data => {
    try { await patch('/api/prospects/' + id, data, 'Saved.'); }
    catch (e) { if (e.status === 409 && confirm('Possible duplicate: ' + e.data.duplicates.map(x => x.business_name).join(', ') + '. Save anyway?')) await patch('/api/prospects/' + id, { ...data, confirm_duplicate: true }, 'Saved.'); else throw e; }
  }), h('p', {}, h('a', { href: '/doc/onboarding/' + id, target: '_blank' }, 'Onboarding checklist for this customer')),
    h('button', { class: 'danger', onclick: () => confirm('Archive this prospect? It stays in the database and history.') && patch('/api/prospects/' + id, { archived: true }, 'Archived.').then(() => location.hash = '#/prospects').catch(handleErr) }, 'Archive'));

  const hist = h('div', {}, h('h2', {}, 'History'), h('div', { class: 'list' }, d.activities.map(a => h('div', { class: 'item' }, h('div', {}, h('div', { class: 'meta' }, new Date(a.created_ms).toLocaleString('en-AU', { timeZone: 'Australia/Brisbane' }) + ' · ' + a.kind.replace(/_/g, ' ')), h('div', {}, a.detail))))));
  if (p.notes) head.append(h('div', { class: 'notice' }, p.notes));
  return h('div', {}, head, h('div', { class: 'two' }, fu, act), snap, rev, drafts, h('div', { class: 'two' }, inv, mem), edit, hist);
}

function snapshotForm(s, onSave, onComplete) {
  const f = form([
    field('property_name', 'Property name', { value: s.property_name }), field('property_address', 'Property address', { value: s.property_address, required: true }),
    field('property_type', 'Property type', { value: s.property_type }), field('construction_era', 'Approx. construction age', { value: s.construction_era, placeholder: 'e.g. 1970s, pre-1990, unknown' }),
    field('register_exists', 'Asbestos register exists?', { type: 'select', options: YNU, value: s.register_exists }),
    field('amp_exists', 'Asbestos management plan exists?', { type: 'select', options: YNU, value: s.amp_exists }),
    field('last_review_date', 'Last review date (if known)', { type: 'date', value: s.last_review_date }),
    field('previous_asbestos_work', 'Previous asbestos work?', { type: 'select', options: YNU, value: s.previous_asbestos_work }),
    field('records_available', 'Records available?', { type: 'select', options: [...YNU, ['partial', 'Partly']], value: s.records_available }),
    field('managed_by', 'Who manages the property', { value: s.managed_by }),
    field('wants_assistance', 'Wants further assistance?', { type: 'select', options: YNU, value: s.wants_assistance }),
    field('notes', 'Notes', { type: 'textarea', value: s.notes, wide: true })], 'Save', onSave,
    h('button', { type: 'button', class: 'ghost', onclick: async ev => { try { await onComplete(formData(ev.target.closest('form'))); } catch (e) { handleErr(e); } } }, 'Save & complete snapshot'));
  return f;
}

function draftCard(x, reload) {
  const issues = JSON.parse(x.lint_issues || '[]');
  const locked = x.status !== 'draft';
  const body = h('textarea', { rows: 14, disabled: locked, 'aria-label': 'Draft text' }, x.body);
  const subj = h('input', { value: x.subject, disabled: locked, 'aria-label': 'Subject' });
  const rec = h('input', { value: x.recipient, disabled: locked, 'aria-label': 'Recipient', placeholder: x.channel === 'sms' ? 'Mobile number' : 'Email address' });
  const consent = h('select', { disabled: locked, 'aria-label': 'Consent basis' }, [['', 'Choose consent basis…'], ['express', 'Express — they said yes to hearing from us'], ['inferred_published', 'Inferred — business address published for this purpose'], ['existing_customer', 'Existing customer relationship'], ['not_applicable', 'Not applicable (phone script)']].map(([v, l]) => h('option', { value: v, selected: v === x.consent_basis ? 'selected' : null }, l)));
  const save = () => api('/api/drafts/' + x.id, { method: 'PATCH', body: { body: body.value, subject: subj.value, recipient: rec.value, consent_basis: consent.value } });
  const act = async (a, msg, extra = {}) => { try { if (a === 'approve') await save(); await api('/api/drafts/' + x.id + '/' + a, { method: 'POST', body: extra }); toast(msg); reload(); } catch (e) { handleErr(e); } };
  return h('details', { open: x.status === 'draft' || (x.status === 'approved' && x.channel !== 'phone_script') ? true : null },
    h('summary', {}, (S.me.templates.find(t => t.key === x.template_key)?.title || x.template_key) + ' · ' + x.status.replace('_', ' ') + (x.recipient ? ' · to ' + x.recipient : '')),
    issues.length && !locked ? h('div', { class: 'issues' }, 'Before this can be approved:', h('ul', {}, issues.map(i => h('li', {}, i)))) : null,
    x.channel !== 'phone_script' ? h('div', { class: 'two' }, h('label', {}, 'To', rec), h('label', {}, 'Consent basis', consent)) : null,
    x.channel === 'email' ? h('label', {}, 'Subject', subj) : null,
    h('label', {}, x.channel === 'phone_script' ? 'Script' : 'Message', body),
    h('div', { class: 'row', style: 'margin-top:8px' },
      !locked ? h('button', { class: 'ghost', onclick: async () => { try { await save(); toast('Draft saved.'); reload(); } catch (e) { handleErr(e); } } }, 'Save edits') : null,
      !locked ? h('button', { onclick: () => act('approve', 'Approved. Send it yourself, then press "I sent it".') }, 'Approve') : null,
      !locked ? h('button', { class: 'danger', onclick: () => act('reject', 'Rejected.') }, 'Reject') : null,
      h('button', { class: 'ghost', onclick: async () => { try { await navigator.clipboard.writeText((x.channel === 'email' ? 'Subject: ' + subj.value + '\n\n' : '') + body.value); toast('Copied.'); } catch { toast('Copy failed — select the text manually.', true); } } }, 'Copy'),
      x.status === 'approved' && x.channel === 'email' && x.recipient ? h('a', { class: 'btn ghost', href: 'mailto:' + encodeURIComponent(x.recipient) + '?subject=' + encodeURIComponent(x.subject) + '&body=' + encodeURIComponent(x.body) }, 'Open in my mail app') : null,
      x.status === 'approved' && x.channel === 'sms' && x.recipient ? h('a', { class: 'btn ghost', href: 'sms:' + x.recipient.replace(/\s/g, '') + '&body=' + encodeURIComponent(x.body) }, 'Open in Messages') : null,
      x.status === 'approved' && x.channel !== 'phone_script' ? h('button', { onclick: () => confirm('Confirm you have sent this yourself?') && act('mark-sent', 'Recorded as sent by you.') }, 'I sent it') : null),
    x.approved_by ? h('p', { class: 'small muted' }, 'Approved by ' + x.approved_by + ' on ' + day(x.approved_ms) + (x.sent_ms ? ' · sent by you ' + day(x.sent_ms) : '')) : null);
}

function tierForm(id, post) {
  const wrap = h('div', {}, h('p', { class: 'muted small' }, 'Loading tiers…'));
  api('/api/tiers').then(({ tiers }) => wrap.replaceChildren(form([
    field('tier_id', 'Tier', { type: 'select', options: tiers.filter(t => t.active).map(t => [t.id, t.name + (t.price_ex_gst_cents ? ' (' + money(t.price_ex_gst_cents) + ' + GST)' : ' (price not set)')]) }),
    field('status', 'Status', { type: 'select', options: [['opportunity', 'Opportunity'], ['proposed', 'Proposed (price agreed)']] }),
    field('agreed_price_ex_gst', 'Agreed price $ ex GST (per billing period)', { type: 'number' }),
    field('notes', 'Notes', { type: 'textarea', wide: true })], 'Record membership', data => post('/api/prospects/' + id + '/memberships', data, 'Membership recorded.'))));
  return wrap;
}

// ---------- Website enquiries ----------
async function viewEnquiries() {
  const { leads, note } = await api('/api/website-leads');
  return h('div', {}, h('h1', {}, 'Website enquiries'),
    h('p', { class: 'muted small' }, 'Read-only view of enquiries saved by the website form. Promote a genuine enquiry to start tracking it. Test or junk submissions: leave them.'),
    note ? h('div', { class: 'notice' }, note) : null,
    h('div', { class: 'list' }, leads.length ? leads.map(l => h('div', { class: 'item' },
      h('div', {}, h('div', {}, (l.name || '(no name)') + ' · ' + (l.service || 'no service given')), h('div', { class: 'meta' }, [String(l.created_at).slice(0, 16).replace('T', ' '), l.phone, l.email, l.site_address].filter(Boolean).join(' · ')), h('div', { class: 'small' }, String(l.message || '').slice(0, 280))),
      l.prospect_id ? h('a', { class: 'btn ghost', href: '#/p/' + l.prospect_id }, 'Open prospect') :
        h('button', { onclick: async () => { try { const r = await api('/api/website-leads/' + encodeURIComponent(l.id) + '/promote', { method: 'POST', body: {} }); location.hash = '#/p/' + r.prospect_id; } catch (e) { handleErr(e); } } }, 'Promote to prospect'))) : [h('p', { class: 'muted' }, 'No website enquiries stored.')]));
}

// ---------- Products & documents ----------
async function viewProducts() {
  const { tiers } = await api('/api/tiers');
  const docs = [['/doc/overview', 'Compliance Shield one-page overview'], ['/doc/snapshot-form', 'Free Property Compliance Snapshot form (blank)'], ['/doc/membership', 'Membership comparison'], ['/doc/onboarding', 'Customer onboarding checklist (blank)']];
  return h('div', {}, h('h1', {}, 'Products & documents'),
    h('h2', {}, 'Documents'), h('p', { class: 'muted small' }, 'Proposals, snapshot summaries and findings reports are generated from each prospect’s record. Open a document, then Print / Save as PDF.'),
    h('div', { class: 'list' }, docs.map(([href, t]) => h('a', { class: 'item', href, target: '_blank' }, t, h('span', { class: 'pill cu' }, 'Open')))),
    h('h2', {}, 'Product A · Free Property Compliance Snapshot'), h('p', { class: 'small' }, 'Screening conversation only. Never an inspection, register, statutory assessment or compliance certification.'),
    h('h2', {}, 'Product B · Document Review'), h('p', { class: 'small' }, 'Starts at $395 + GST ($434.50 inc GST). Desktop review of supplied documents with written findings. Further work quoted separately.'),
    h('h2', {}, 'Product C · Membership tiers'),
    h('div', { class: 'notice' }, 'Names, prices and inclusions are yours to set. 24/7 contact or 3-hour response can only be switched on after you tick that operational capacity AND written terms are verified.'),
    ...tiers.map(t => h('details', {}, h('summary', {}, t.name + ' · ' + (t.price_ex_gst_cents ? money(t.price_ex_gst_cents) + ' + GST ' + t.billing_period : 'price not set') + (t.active ? '' : ' · inactive')),
      form([field('name', 'Tier name', { value: t.name, required: true }), field('price_ex_gst', 'Price $ ex GST', { type: 'number', value: dollars(t.price_ex_gst_cents) }),
        field('billing_period', 'Billing period', { type: 'select', options: [['not_set', 'Not set'], ['monthly', 'Monthly'], ['quarterly', 'Quarterly'], ['annual', 'Annual']], value: t.billing_period }),
        field('features', 'Inclusions (one per line)', { type: 'textarea', value: JSON.parse(t.features || '[]').join('\n'), wide: true }),
        field('active', 'Active', { type: 'checkbox', value: t.active }),
        field('capacity_verified', 'Operational capacity verified', { type: 'checkbox', value: t.capacity_verified }),
        field('terms_verified', 'Written terms verified', { type: 'checkbox', value: t.terms_verified }),
        field('emergency_response', 'Offer 24/7 contact / 3-hour response', { type: 'checkbox', value: t.emergency_response })], 'Save tier',
        async data => { data.features = data.features.split('\n').map(s => s.trim()).filter(Boolean); await api('/api/tiers/' + t.id, { method: 'PATCH', body: data }); toast('Tier saved.'); render(); }))));
}

// ---------- Import / export ----------
async function viewData() {
  const out = h('div', {});
  const ta = h('textarea', { rows: 10, 'aria-label': 'CSV', placeholder: 'business_name,source,source_url,website,phone,email,suburb,service_area,verification_status,verified_on,notes' });
  const file = h('input', { type: 'file', accept: '.csv,text/csv', 'aria-label': 'CSV file' });
  file.addEventListener('change', async () => { if (file.files[0]) ta.value = await file.files[0].text(); });
  async function run(dry) {
    try {
      const r = await api('/api/prospects/import', { method: 'POST', body: { csv: ta.value, dry_run: dry } });
      out.replaceChildren(h('p', {}, (dry ? 'Preview: ' : 'Imported: ') + Object.entries(r.summary).map(([k, v]) => v + ' ' + k).join(', ')),
        h('div', { class: 'tablewrap' }, h('table', { class: 't' }, h('tr', {}, h('th', {}, 'Row'), h('th', {}, 'Business'), h('th', {}, 'Result'), h('th', {}, 'Detail')),
          r.results.map(x => h('tr', {}, h('td', {}, x.row), h('td', {}, x.business_name), h('td', {}, x.status), h('td', {}, x.detail || ''))))));
      if (!dry) toast('Import finished.');
    } catch (e) { handleErr(e); }
  }
  return h('div', {}, h('h1', {}, 'Import / export'),
    h('h2', {}, 'Export'), h('a', { class: 'btn', href: '/api/prospects/export.csv' }, 'Download all prospects (CSV)'),
    h('h2', {}, 'Import'),
    h('div', { class: 'notice' }, 'Required columns: business_name, source. Desk-research and directory rows need source_url. Imported prospects can only start at Identified, Researching, Contact identified or Future follow-up. Duplicates are skipped. Always preview first.'),
    file, ta, h('div', { class: 'row', style: 'margin-top:8px' }, h('button', { class: 'ghost', onclick: () => run(true) }, 'Preview'), h('button', { onclick: () => confirm('Import the rows marked "ready"?') && run(false) }, 'Import')), out);
}

// ---------- boot ----------
(async () => {
  try { S.me = await api('/api/me'); $('#who').textContent = S.me.email; render(); }
  catch (e) { $('#main').replaceChildren(h('div', { class: 'notice' }, 'Not signed in or not authorised. ' + e.message)); }
})();
})();
