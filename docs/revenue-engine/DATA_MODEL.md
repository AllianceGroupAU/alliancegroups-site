# Compliance Shield Revenue Engine — Data model

Schema: `crm/migrations/0001_revenue_engine.sql`. Target: existing D1 database `alliance-intake-leads`. Additive only; the existing `leads` table is read, never altered.

Money is stored in cents. Dates the user picks are `YYYY-MM-DD` in Australia/Brisbane (UTC+10, no daylight saving). Timestamps are epoch milliseconds.

## Tables

| Table | Holds | Key rules |
| :--- | :--- | :--- |
| `crm_prospects` | One business/contact being pursued | Name + source required. Desk-research/directory sources need a source URL. "Verified" needs a date. Managed-property count only stored when ticked verified. Normalised name/phone/email/domain columns drive duplicate detection. `lost` needs a reason. Never deleted, only archived. |
| `crm_activities` | Append-only history | Every create, edit, stage change, follow-up, snapshot, review, draft and invoice action writes a row with the signed-in email. |
| `crm_followups` | Reminders | `open` → `done`/`cancelled`. Prospect `next_follow_up` always mirrors the earliest open one. |
| `crm_snapshots` | Product A (free screening) | Address required; yes/no/unknown answers; `offered` → `completed`/`declined`. |
| `crm_reviews` | Product B ($395 + GST from) | Fee floor 39,500 cents (DB CHECK). Flow `proposed → awaiting_approval → approved → in_progress → completed` (or declined/withdrawn). Approval needs written evidence. Completion needs a review date and documents received. Findings locked after completion. |
| `crm_tiers` | Product C tier settings | Three shells, **no price**, named "Tier 1/2/3 (name not set)". DB CHECK: emergency response can only be on when capacity AND terms are verified. |
| `crm_memberships` | Membership per customer | `opportunity → proposed → active → lapsed/cancelled`. Proposed needs a price; active needs price, start and renewal dates. |
| `crm_invoices` | Invoice tracking | Number comes from the accounting system. `draft → issued → part_paid/paid`, or `void` (only with no payments). Payment entries need a date and reference; overpayment refused. |
| `crm_drafts` | Communication drafts | `draft → approved → sent_manually`, or `rejected`. DB trigger blocks: any change to a sent draft, jumping to sent without approval, editing approved/rejected text. CHECKs require approver and times. |

## Pipeline stages
Identified · Researching · Contact identified · Contact attempted · Conversation started · Interested · Snapshot offered · Snapshot completed · Paid review proposed · Awaiting approval · Won · Lost · Future follow-up.

Automatic moves only go **forward** and never out of Won, Lost or Future follow-up: logging a call or marking a message sent → Contact attempted; snapshot offered/completed; review proposed; proposal sent → Awaiting approval; review approved or membership activated → Won.

## Revenue ladder (never summed together)
| Level | Source | Basis |
| :--- | :--- | :--- |
| Potential | `est_value_cents` of open prospects | Estimate, ex GST |
| Quoted | Reviews proposed/awaiting + memberships proposed | ex GST |
| Approved | Reviews approved/in progress/completed + active memberships | ex GST |
| Invoiced | Invoices issued/part paid/paid | ex and inc GST |
| Collected | `paid_cents` recorded against issued invoices | inc GST (ex GST shown pro rata) |
| Outstanding | Invoiced − collected | inc GST |

Drafts, void invoices and proposals never count as earned.

## Dashboard definitions
- **Qualified prospects:** desk-verified or verified, at Interested or beyond (including Won).
- **Conversations started:** prospects that have *ever* reached Conversation started or beyond (history is kept even if later lost).
- **Membership customers:** distinct prospects with an active membership.

## Duplicate detection
A new or edited prospect is flagged if any of these match a non-archived record: normalised business name (ignores Pty Ltd, Strata, Body Corporate, Management, etc.), phone digits (+61 and 0 forms equal), email (case-insensitive), website domain (or business email domain). Saving anyway needs an explicit confirm and is logged. CSV import skips duplicates, including repeats inside the same file.
