# Compliance Shield Revenue Engine — Architecture

Written 10 December 2026. Covers Phase 1 (audit) and the design built on branch `feature/compliance-shield-revenue-engine`.

## Phase 1 audit: what exists (checked 10 Dec 2026)

Checked by reading this repository and, read-only, the Cloudflare account through the API. Nothing was changed in Cloudflare.

| Item | Finding | How checked |
| :--- | :--- | :--- |
| Website framework | Public site is the Worker `alliance-main-site`, serving pages from KV namespace `SITE`. The live pages are **not** in this repo (see `CLAUDE.md`). Root `*.html`, `live-site/`, `worker.js` are older/undeployed copies. | `CLAUDE.md`, Workers list |
| Database | One D1 database: `alliance-intake-leads` (~28 KB). It holds one table, `leads` (website enquiries), with **1 row**. | D1 API: `sqlite_master`, `COUNT(*)` |
| Workers | `alliance-main-site`, `alliance-intake-recovery` (`/api/*`, D1 `LEADS` + `EMAIL`), `alliance-dashboard` (static assets only), `alliance-compliance-shield`, `alliancegroups-production`, `auto-company-demo`, `jarvis-voice`, plus three unused. | Workers API, per-Worker settings |
| CRM / lead capture | Website forms → `/api/submitLead` on `alliance-intake-recovery` → D1 `leads` + email. No CRM or pipeline exists in production. | Settings + `CLAUDE.md` |
| `/ops/` dashboard | `ops/` + root `worker.js` hold an "Alliance Command" sketch expecting a D1 `CRM_DB` that was **never created**. Not deployed. | Repo; D1 list has no `alliance-crm` |
| Private dashboard | `alliance-dashboard` is a static-asset Worker behind its own Access app (owner email). Its assets are not in this repo. | Worker code via API |
| Authentication | Cloudflare Access, team `mute-scene-0a89.cloudflareaccess.com`; per-Worker Access apps (never "all workers"). | Cloudflare setup record |
| Email | Only `alliance-intake-recovery` has a `send_email` binding (enquiry notifications). | Settings API |
| Analytics | GA4 via Cloudflare Tag Gateway, Ahrefs, Cloudflare Web Analytics on the public site (`CLAUDE.md`). Not relevant to a private tool; the CRM loads no analytics. | `CLAUDE.md` |
| Deployment | GitHub Actions locked by an org billing issue since early Nov 2026, so no CI deploys. Workers are deployed by API/Wrangler. | `CLAUDE.md` |

### Existing blockers and unfinished work (recorded, not touched)
- Live website pages and the deployed `alliance-main-site` code are not under version control.
- GitHub Actions cannot run (billing lock on the organisation).
- Compliance Shield online payment: blocked on a PayPal Business account (`CLAUDE.md`, decision 2).
- The `ops/` "Alliance Command" module and root `worker.js` CRM routes were never provisioned. This build does **not** reuse them because they would need a new database and would ship inside the old root rebuild; the useful pattern (Access JWT check, draft-only) is carried over.
- Licence wording: `CLAUDE.md` lists it as open. The owner has since stated "WorkSafe QLD Class B 2331898 only, Class A subcontracted". The CRM's documents use exactly that line, held in one constant (`crm/src/domain.js → BUSINESS.licenceLine`). The public website was not changed.

## Design

```
Phone / laptop ──► Cloudflare Access (own app, owner email only)
                      │
                      ▼
              Worker: alliance-revenue-engine  (workers.dev host, no route on alliancegroups.com.au)
              ├─ verifies Access JWT itself (fail-closed) on EVERY request, incl. UI files
              ├─ /            mobile UI (bundled into the Worker, not public static assets)
              ├─ /api/*       CRM, pipeline, products, drafts, invoices, CSV, dashboard
              └─ /doc/*       branded print-ready documents (Save as PDF)
                      │
                      ▼
              D1: alliance-intake-leads (EXISTING)
              ├─ leads          ← written by the website intake Worker; read-only here
              └─ crm_*          ← new tables (migration 0001, additive only)
```

### Decisions and why
- **Reuse the existing D1 database** instead of creating one: one source of truth; website enquiries can be promoted straight into the pipeline; no new infrastructure. Migration only adds `crm_*` tables.
- **Separate Worker** rather than editing `alliance-dashboard`: that Worker's current assets aren't in the repo, and redeploying it blind could wipe them. A separate Worker is the smallest reversible step and is protected the same way (its own Access app).
- **No send capability at all.** The Worker has no email, SMS, queue or payment binding and makes no outbound requests except fetching Access signing keys. "Sent" can only be recorded by Liam after he sends an approved draft himself.
- **Invoices are tracked, not issued.** The real invoice is raised in the accounting system; its number is copied here. Payments are entered by Liam from read-only information (bank statement, remittance), with a reference.
- **UI bundled into the Worker** so there is no unauthenticated static-asset path.

### Code map
| Path | Purpose |
| :--- | :--- |
| `crm/src/worker.js` | Router, validation, all API handlers, dashboard |
| `crm/src/domain.js` | Business rules: stages, duplicate matching, revenue ladder, claims lint, CSV |
| `crm/src/templates.js` | Ten communication templates, snapshot disclaimer, review scope/limitations |
| `crm/src/documents.js` | Six branded documents (HTML, A4, Save as PDF) |
| `crm/src/auth.js` | Cloudflare Access JWT verification |
| `crm/public/` | Mobile UI source (bundled by `scripts/bundle.mjs`) |
| `crm/migrations/0001_revenue_engine.sql` | Additive schema |
| `crm/data/prospect-research-2026-12-10.csv` | Phase 6 research candidates (import file) |
| `crm/test/` | Worker + D1 tests, real-browser mobile test |
