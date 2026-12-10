// Phase 5: communication draft factory. Every output is a DRAFT. Nothing in this module sends anything.
import { BUSINESS, fmtMoney, gstOf } from './domain.js';

export const SNAPSHOT_DISCLAIMER = 'This snapshot is a screening conversation based on what was told to us. It is not a physical inspection, an asbestos register, an asbestos management plan, a statutory assessment or a compliance certification, and it does not confirm the presence or absence of asbestos.';

export const REVIEW_SCOPE = [
  'Desktop review of documents you supply: asbestos registers, asbestos management plans, available inspection reports, historical removal documentation, clearance documentation and relevant property records.',
  'Written findings: documents received, documents not supplied, apparent inconsistencies, items needing clarification, recommended next steps, scope limitations and the review date.',
];
export const REVIEW_LIMITATIONS = [
  'This is a review of documents only. We do not attend site and cannot verify physical site conditions from documents alone.',
  'The review is not an asbestos register, asbestos management plan, inspection, clearance or statutory assessment, and is not a compliance certification.',
  'Findings rely on the accuracy and completeness of the documents supplied.',
  'Any further work (site inspection by a competent person, register updates, removal, clearance) is separately scoped and quoted.',
];

const SIGNATURE = `${BUSINESS.sender}
${BUSINESS.legalName}
${BUSINESS.phone} | ${BUSINESS.email} | ${BUSINESS.websiteShort}
${BUSINESS.licenceLine}`;

const OPT_OUT = `If you'd rather not hear from us, reply "unsubscribe" and we won't contact you again.`;

function greet(p) {
  const first = String(p.contact_name || '').trim().split(/\s+/)[0];
  return first ? `Hi ${first},` : `Hello ${p.business_name} team,`;
}
function emailBody(p, lines) { return `${greet(p)}\n\n${lines.join('\n\n')}\n\nCheers,\n${SIGNATURE}\n\n${OPT_OUT}`; }
const fee = BUSINESS.reviewFeeCents;
const feeLine = `${fmtMoney(fee)} + GST (${fmtMoney(fee + gstOf(fee))} inc GST)`;

export const TEMPLATES = {
  phone_intro: {
    title: '1. Initial telephone introduction', channel: 'phone_script',
    render: (p) => ({ subject: '', body:
`CALL SCRIPT — ${p.business_name}${p.phone ? ' — ' + p.phone : ''}
Ask for: ${p.contact_name || 'whoever looks after maintenance or contractor engagement for managed buildings'}${p.position ? ' (' + p.position + ')' : ''}

"G'day, it's ${BUSINESS.sender} from ${BUSINESS.legalName}. We're a Brisbane asbestos removal and building response contractor. Have you got two minutes, or is there a better time?"

If yes:
"We work with property and strata managers on asbestos documentation for older buildings. We're offering a free Property Compliance Snapshot: a short conversation about one building to see whether its asbestos register and management plan exist, are current and are on hand. It isn't an inspection and there's no obligation."

Ask:
- Who handles asbestos documentation for your older buildings?
- Is it OK if I send a short email with the details? (Record the answer: this is the consent for the email.)

If not interested: thank them, note the reason, ask if it's OK to check back in a few months. Don't push.

Don't: overstate our licence scope, promise compliance or audit outcomes, or describe the snapshot as an inspection.
After the call: log the outcome and set a follow-up date.` }) },

  phone_follow_up: {
    title: '2. Phone follow-up', channel: 'phone_script',
    render: (p) => ({ subject: '', body:
`FOLLOW-UP CALL — ${p.business_name}${p.phone ? ' — ' + p.phone : ''}
Ask for: ${p.contact_name || 'the person you spoke with last time (check activity history)'}

"G'day, it's ${BUSINESS.sender} from ${BUSINESS.legalName}, following up on our chat${p.last_contact ? ' on ' + p.last_contact : ''} about asbestos documentation for your buildings."

"Did you get a chance to look at which buildings might be worth a free snapshot? I can do it over the phone in about 15 minutes per property."

Outcomes to log: snapshot booked (set date) / send info by email (confirm address and permission) / not now (ask when) / not interested (mark lost with reason).` }) },

  permission_email: {
    title: '3. Permission-based email', channel: 'email', consent: 'express',
    render: (p) => ({ subject: `Asbestos documentation for older buildings — ${p.business_name}`, body: emailBody(p, [
      `Thanks for taking my call. As promised, here are the details.`,
      `We're a Brisbane asbestos removal and building response contractor working across ${BUSINESS.area}. For property and strata managers we offer a free Property Compliance Snapshot: a 15-minute screening conversation about one building to check whether an asbestos register and management plan exist, when they were last reviewed and whether the records are on hand.`,
      `It isn't an inspection, a register or a compliance certificate. It's a quick way to see whether anything needs a closer look.`,
      `Would one of your older buildings be worth a snapshot? Reply with a time that suits and I'll call you.`]) }) },

  snapshot_invite: {
    title: '4. Snapshot invitation', channel: 'email', consent: 'express',
    render: (p) => ({ subject: `Free Property Compliance Snapshot — ${p.business_name}`, body: emailBody(p, [
      `Following on from our conversation, I'd like to book in a free Property Compliance Snapshot for one of your buildings.`,
      `It takes about 15 minutes by phone. I'll ask about the property type and approximate construction age, whether an asbestos register and asbestos management plan exist, when they were last reviewed, any previous asbestos work, and whether the records are available.`,
      `You'll get a one-page summary afterwards. ${SNAPSHOT_DISCLAIMER}`,
      `What day and time suits you this week or next?`]) }) },

  snapshot_follow_up: {
    title: '5. Snapshot follow-up', channel: 'email', consent: 'existing_customer',
    render: (p, ctx = {}) => {
      const s = ctx.snapshot || {};
      const where = s.property_address ? ` for ${s.property_name ? s.property_name + ', ' : ''}${s.property_address}` : '';
      return { subject: `Your Property Compliance Snapshot${where ? ' —' + where.replace(' for', '') : ''}`, body: emailBody(p, [
        `Thanks for your time on the snapshot${where}. The one-page summary is attached.`,
        `In short: ${s.register_exists === 'yes' ? 'an asbestos register exists' : s.register_exists === 'no' ? 'no asbestos register was identified' : 'it is not yet known whether an asbestos register exists'}, and ${s.amp_exists === 'yes' ? 'an asbestos management plan exists' : s.amp_exists === 'no' ? 'no asbestos management plan was identified' : 'it is not yet known whether an asbestos management plan exists'}.`,
        `If you'd like the documents looked at properly, our Document Review starts at ${feeLine}. You send us what you have and we give you written findings: what's there, what's missing, any inconsistencies and recommended next steps.`,
        `Happy to send a short proposal if that's useful.`]) };
    } },

  review_proposal: {
    title: '6. $395 review proposal', channel: 'email', consent: 'existing_customer',
    render: (p, ctx = {}) => {
      const v = ctx.review || {};
      const price = v.fee_ex_gst_cents ? `${fmtMoney(v.fee_ex_gst_cents)} + GST (${fmtMoney(v.fee_ex_gst_cents + v.gst_cents)} inc GST)` : feeLine;
      return { subject: `Proposal: asbestos document review${v.property_address ? ' — ' + v.property_address : ''}`, body: emailBody(p, [
        `As discussed, here's our proposal for a desktop review of the asbestos documentation${v.property_address ? ' for ' + v.property_address : ''}. The full proposal is attached.`,
        `Price: ${price}.`,
        `What you get: written findings covering the documents received, documents not supplied, apparent inconsistencies, items needing clarification, recommended next steps, scope limitations and the review date.`,
        `What it isn't: a site inspection, an asbestos register or a compliance certificate. We can't verify physical site conditions from documents. Any further work is quoted separately.`,
        `To go ahead, reply to approve and send through the documents you have.`]) };
    } },

  proposal_follow_up: {
    title: '7. Proposal follow-up', channel: 'email', consent: 'existing_customer',
    render: (p, ctx = {}) => {
      const v = ctx.review || {};
      return { subject: `Following up: asbestos document review${v.property_address ? ' — ' + v.property_address : ''}`, body: emailBody(p, [
        `Just following up on the document review proposal I sent${v.proposed_ms ? ' on ' + new Date(v.proposed_ms + 36e6).toISOString().slice(0, 10) : ''}.`,
        `Is there anything you'd like changed in the scope, or anyone else who needs to approve it? If now isn't the right time, let me know when to check back.`]) };
    } },

  review_completion: {
    title: '8. Review completion', channel: 'email', consent: 'existing_customer',
    render: (p, ctx = {}) => {
      const v = ctx.review || {};
      return { subject: `Document review findings${v.property_address ? ' — ' + v.property_address : ''}`, body: emailBody(p, [
        `The document review${v.property_address ? ' for ' + v.property_address : ''} is done and the findings report is attached.`,
        `The report lists what we received, what wasn't supplied, any apparent inconsistencies, items that need clarification, and recommended next steps. Please read the scope limitations section: the review is based on documents only.`,
        `If any recommended next step needs on-site work, I can scope and quote it separately.`]) };
    } },

  membership_intro: {
    title: '9. Membership introduction', channel: 'email', consent: 'existing_customer',
    render: (p) => ({ subject: `Ongoing documentation support — ${p.business_name}`, body: emailBody(p, [
      `Now that the review is done, some managers prefer ongoing support rather than one-off reviews.`,
      `Compliance Shield membership can cover documentation support, record maintenance, periodic review and portfolio visibility across your buildings. The levels and pricing are set to suit the portfolio, so I'll put together options once I know how many properties you'd want included.`,
      `Would a quick conversation about your portfolio be useful?`]) }) },

  reactivation: {
    title: '10. Existing customer reactivation', channel: 'email', consent: 'existing_customer',
    render: (p) => ({ subject: `Checking in — ${p.business_name}`, body: emailBody(p, [
      `It's been a while since we last worked together${p.last_contact ? ' (' + p.last_contact + ')' : ''}, so I thought I'd check in.`,
      `Are there any buildings in your portfolio with asbestos documentation that's due for a look, or any upcoming works where the register needs checking first? We can also help with asbestos removal within our licence scope, roofing, strip-outs and make-safes.`,
      `If there's nothing on at the moment, no worries.`]) }) },
};

export function renderTemplate(key, prospect, ctx = {}) {
  const t = TEMPLATES[key];
  if (!t) return null;
  const out = t.render(prospect, ctx);
  const recipient = t.channel === 'email' ? (prospect.email || '') : t.channel === 'sms' ? (prospect.phone || '') : '';
  return { template_key: key, channel: t.channel, recipient, consent_basis: t.channel === 'phone_script' ? 'not_applicable' : '', suggested_consent: t.consent || '', ...out };
}
