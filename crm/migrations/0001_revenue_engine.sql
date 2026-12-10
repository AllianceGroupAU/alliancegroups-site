-- Alliance Compliance Shield Revenue Engine — migration 0001
-- Target: existing D1 database `alliance-intake-leads` (shared with the website intake Worker).
-- ADDITIVE ONLY: creates new crm_* tables. Never alters or drops the existing `leads` table.
-- No seed prospects, customers, invoices or payments. The only seed rows are three
-- membership tier shells with NO price and the emergency-response option switched OFF.

CREATE TABLE IF NOT EXISTS crm_prospects (
  id TEXT PRIMARY KEY,
  business_name TEXT NOT NULL,
  business_name_norm TEXT NOT NULL,
  contact_name TEXT NOT NULL DEFAULT '',
  position TEXT NOT NULL DEFAULT '',
  business_type TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  phone_norm TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  email_norm TEXT NOT NULL DEFAULT '',
  website TEXT NOT NULL DEFAULT '',
  website_domain TEXT NOT NULL DEFAULT '',
  suburb TEXT NOT NULL DEFAULT '',
  service_area TEXT NOT NULL DEFAULT '',
  managed_properties INTEGER,                 -- only meaningful when managed_properties_verified = 1
  managed_properties_verified INTEGER NOT NULL DEFAULT 0 CHECK (managed_properties_verified IN (0,1)),
  source TEXT NOT NULL,                       -- e.g. manual, website_enquiry, desk_research, referral, job_site
  source_url TEXT NOT NULL DEFAULT '',
  verification_status TEXT NOT NULL DEFAULT 'unverified'
    CHECK (verification_status IN ('unverified','desk_verified','verified','rejected')),
  verified_on TEXT NOT NULL DEFAULT '',       -- YYYY-MM-DD
  date_identified TEXT NOT NULL,              -- YYYY-MM-DD
  last_contact TEXT NOT NULL DEFAULT '',      -- YYYY-MM-DD
  next_follow_up TEXT NOT NULL DEFAULT '',    -- YYYY-MM-DD, mirrors earliest open follow-up
  stage TEXT NOT NULL DEFAULT 'identified' CHECK (stage IN (
    'identified','researching','contact_identified','contact_attempted','conversation_started',
    'interested','snapshot_offered','snapshot_completed','review_proposed','awaiting_approval',
    'won','lost','future_follow_up')),
  priority TEXT NOT NULL DEFAULT 'medium' CHECK (priority IN ('high','medium','low')),
  est_value_cents INTEGER NOT NULL DEFAULT 0 CHECK (est_value_cents >= 0), -- ex GST
  notes TEXT NOT NULL DEFAULT '',
  lost_reason TEXT NOT NULL DEFAULT '',
  website_lead_id TEXT NOT NULL DEFAULT '',   -- link to leads.id when promoted from a website enquiry
  archived INTEGER NOT NULL DEFAULT 0 CHECK (archived IN (0,1)),
  created_ms INTEGER NOT NULL,
  updated_ms INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_crm_prospects_stage ON crm_prospects(stage, priority);
CREATE INDEX IF NOT EXISTS idx_crm_prospects_name ON crm_prospects(business_name_norm);
CREATE INDEX IF NOT EXISTS idx_crm_prospects_phone ON crm_prospects(phone_norm);
CREATE INDEX IF NOT EXISTS idx_crm_prospects_email ON crm_prospects(email_norm);
CREATE INDEX IF NOT EXISTS idx_crm_prospects_domain ON crm_prospects(website_domain);
CREATE INDEX IF NOT EXISTS idx_crm_prospects_follow ON crm_prospects(next_follow_up);

-- Append-only activity history / audit trail.
CREATE TABLE IF NOT EXISTS crm_activities (
  id TEXT PRIMARY KEY,
  prospect_id TEXT NOT NULL REFERENCES crm_prospects(id),
  kind TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  actor TEXT NOT NULL,
  created_ms INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_crm_activities ON crm_activities(prospect_id, created_ms DESC);

CREATE TABLE IF NOT EXISTS crm_followups (
  id TEXT PRIMARY KEY,
  prospect_id TEXT NOT NULL REFERENCES crm_prospects(id),
  due_date TEXT NOT NULL,                     -- YYYY-MM-DD (Australia/Brisbane)
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open','done','cancelled')),
  created_ms INTEGER NOT NULL,
  closed_ms INTEGER
);
CREATE INDEX IF NOT EXISTS idx_crm_followups_due ON crm_followups(status, due_date);

-- Product A: FREE Property Compliance Snapshot (screening conversation, not an inspection).
CREATE TABLE IF NOT EXISTS crm_snapshots (
  id TEXT PRIMARY KEY,
  prospect_id TEXT NOT NULL REFERENCES crm_prospects(id),
  property_name TEXT NOT NULL DEFAULT '',
  property_address TEXT NOT NULL,
  property_type TEXT NOT NULL DEFAULT '',
  construction_era TEXT NOT NULL DEFAULT 'unknown',
  register_exists TEXT NOT NULL DEFAULT 'unknown' CHECK (register_exists IN ('yes','no','unknown')),
  amp_exists TEXT NOT NULL DEFAULT 'unknown' CHECK (amp_exists IN ('yes','no','unknown')),
  last_review_date TEXT NOT NULL DEFAULT '',
  previous_asbestos_work TEXT NOT NULL DEFAULT 'unknown' CHECK (previous_asbestos_work IN ('yes','no','unknown')),
  records_available TEXT NOT NULL DEFAULT 'unknown' CHECK (records_available IN ('yes','no','partial','unknown')),
  managed_by TEXT NOT NULL DEFAULT '',
  wants_assistance TEXT NOT NULL DEFAULT 'unknown' CHECK (wants_assistance IN ('yes','no','unknown')),
  notes TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'offered' CHECK (status IN ('offered','completed','declined')),
  created_ms INTEGER NOT NULL,
  completed_ms INTEGER
);
CREATE INDEX IF NOT EXISTS idx_crm_snapshots ON crm_snapshots(prospect_id, created_ms DESC);

-- Product B: Document Review ($395 + GST starting price).
CREATE TABLE IF NOT EXISTS crm_reviews (
  id TEXT PRIMARY KEY,
  prospect_id TEXT NOT NULL REFERENCES crm_prospects(id),
  snapshot_id TEXT NOT NULL DEFAULT '',
  property_address TEXT NOT NULL,
  fee_ex_gst_cents INTEGER NOT NULL CHECK (fee_ex_gst_cents >= 39500),
  gst_cents INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'proposed' CHECK (status IN (
    'proposed','awaiting_approval','approved','in_progress','completed','declined','withdrawn')),
  scope_notes TEXT NOT NULL DEFAULT '',
  documents_received TEXT NOT NULL DEFAULT '',
  documents_not_supplied TEXT NOT NULL DEFAULT '',
  inconsistencies TEXT NOT NULL DEFAULT '',
  clarifications TEXT NOT NULL DEFAULT '',
  next_steps TEXT NOT NULL DEFAULT '',
  limitations TEXT NOT NULL DEFAULT '',
  review_date TEXT NOT NULL DEFAULT '',
  approval_evidence TEXT NOT NULL DEFAULT '',  -- what the customer approval was (email date, PO number)
  proposed_ms INTEGER NOT NULL,
  approved_ms INTEGER,
  completed_ms INTEGER
);
CREATE INDEX IF NOT EXISTS idx_crm_reviews ON crm_reviews(status, proposed_ms DESC);

-- Product C: Membership tiers (configurable; no invented prices).
CREATE TABLE IF NOT EXISTS crm_tiers (
  id TEXT PRIMARY KEY,
  sort_order INTEGER NOT NULL,
  name TEXT NOT NULL,
  features TEXT NOT NULL DEFAULT '[]',        -- JSON array of strings
  price_ex_gst_cents INTEGER,                 -- NULL = not set by owner
  billing_period TEXT NOT NULL DEFAULT 'not_set' CHECK (billing_period IN ('not_set','monthly','quarterly','annual')),
  emergency_response INTEGER NOT NULL DEFAULT 0 CHECK (emergency_response IN (0,1)),
  capacity_verified INTEGER NOT NULL DEFAULT 0 CHECK (capacity_verified IN (0,1)),
  terms_verified INTEGER NOT NULL DEFAULT 0 CHECK (terms_verified IN (0,1)),
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
  updated_ms INTEGER NOT NULL,
  -- 24/7 contact / 3-hour response can only be switched on once capacity AND terms are verified.
  CHECK (emergency_response = 0 OR (capacity_verified = 1 AND terms_verified = 1))
);

CREATE TABLE IF NOT EXISTS crm_memberships (
  id TEXT PRIMARY KEY,
  prospect_id TEXT NOT NULL REFERENCES crm_prospects(id),
  tier_id TEXT NOT NULL REFERENCES crm_tiers(id),
  status TEXT NOT NULL DEFAULT 'opportunity' CHECK (status IN ('opportunity','proposed','active','lapsed','cancelled')),
  agreed_price_ex_gst_cents INTEGER,          -- per billing period; required before 'proposed'
  start_date TEXT NOT NULL DEFAULT '',
  renewal_date TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  created_ms INTEGER NOT NULL,
  updated_ms INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_crm_memberships ON crm_memberships(status, renewal_date);

-- Invoice TRACKING only. Invoices are raised in Liam's accounting system; numbers are copied here.
-- Payments are recorded manually from read-only information. Nothing here moves money.
CREATE TABLE IF NOT EXISTS crm_invoices (
  id TEXT PRIMARY KEY,
  prospect_id TEXT NOT NULL REFERENCES crm_prospects(id),
  review_id TEXT NOT NULL DEFAULT '',
  membership_id TEXT NOT NULL DEFAULT '',
  invoice_number TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  amount_ex_gst_cents INTEGER NOT NULL CHECK (amount_ex_gst_cents > 0),
  gst_cents INTEGER NOT NULL CHECK (gst_cents >= 0),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','issued','part_paid','paid','void')),
  issued_date TEXT NOT NULL DEFAULT '',
  due_date TEXT NOT NULL DEFAULT '',
  paid_cents INTEGER NOT NULL DEFAULT 0 CHECK (paid_cents >= 0), -- cash received, inc GST
  paid_date TEXT NOT NULL DEFAULT '',
  payment_reference TEXT NOT NULL DEFAULT '',
  created_ms INTEGER NOT NULL,
  updated_ms INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_crm_invoices ON crm_invoices(status, due_date);

-- Communication drafts. There is NO 'sent' status a machine can set: 'sent_manually' records that
-- Liam sent an APPROVED draft himself, from his own phone or mailbox.
CREATE TABLE IF NOT EXISTS crm_drafts (
  id TEXT PRIMARY KEY,
  prospect_id TEXT NOT NULL REFERENCES crm_prospects(id),
  template_key TEXT NOT NULL,
  channel TEXT NOT NULL CHECK (channel IN ('phone_script','email','sms')),
  recipient TEXT NOT NULL DEFAULT '',
  subject TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL,
  consent_basis TEXT NOT NULL DEFAULT '' CHECK (consent_basis IN ('','express','inferred_published','existing_customer','not_applicable')),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','approved','rejected','sent_manually')),
  lint_issues TEXT NOT NULL DEFAULT '[]',
  approved_by TEXT NOT NULL DEFAULT '',
  approved_ms INTEGER,
  sent_ms INTEGER,
  created_ms INTEGER NOT NULL,
  updated_ms INTEGER NOT NULL,
  CHECK (status NOT IN ('approved','sent_manually') OR (approved_by <> '' AND approved_ms IS NOT NULL)),
  CHECK (status <> 'sent_manually' OR sent_ms IS NOT NULL)
);
CREATE INDEX IF NOT EXISTS idx_crm_drafts ON crm_drafts(prospect_id, created_ms DESC);

-- A sent draft can never be edited or un-sent, and nothing can jump straight from draft to sent.
CREATE TRIGGER IF NOT EXISTS crm_drafts_guard
BEFORE UPDATE ON crm_drafts
WHEN (OLD.status = 'sent_manually')
  OR (NEW.status = 'sent_manually' AND OLD.status <> 'approved')
  OR (OLD.status IN ('approved','rejected') AND (NEW.body <> OLD.body OR NEW.subject <> OLD.subject OR NEW.recipient <> OLD.recipient))
BEGIN
  SELECT RAISE(ABORT, 'draft_transition_not_allowed');
END;

INSERT OR IGNORE INTO crm_tiers (id, sort_order, name, features, price_ex_gst_cents, billing_period, updated_ms) VALUES
 ('tier-1', 1, 'Tier 1 (name not set)', '["Documentation support","Record maintenance"]', NULL, 'not_set', 0),
 ('tier-2', 2, 'Tier 2 (name not set)', '["Documentation support","Record maintenance","Periodic review","Property portfolio visibility"]', NULL, 'not_set', 0),
 ('tier-3', 3, 'Tier 3 (name not set)', '["Documentation support","Record maintenance","Periodic review","Property portfolio visibility","Agreed response support","Emergency contact arrangements"]', NULL, 'not_set', 0);
