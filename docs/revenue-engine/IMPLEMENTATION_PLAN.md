# Compliance Shield Revenue Engine — Implementation plan and status

Status as of 10 December 2026. Built and tested locally; **not deployed, nothing changed in Cloudflare.**

| Phase | Status | Evidence |
| :--- | :--- | :--- |
| 1 Audit | Done | `ARCHITECTURE.md` |
| 2 Customer & lead engine | Built, tested | Create/edit/search/filter, duplicates, CSV import/export, history, follow-ups, source + verification |
| 3 Compliance Shield products | Built, tested | Snapshot, $395 review flow with findings, configurable tiers with emergency-response gate |
| 4 Sales pipeline | Built, tested | Board, 13 metrics, revenue ladder |
| 5 Draft factory | Built, tested | 10 templates, claims + consent lint, owner approval, no send path |
| 6 Prospect research | Done | `crm/data/prospect-research-2026-12-10.csv` (8 research candidates; not imported) |
| 7 Commercial documents | Built, tested | 6 documents + snapshot summary, A4 one page each, PDFs in `crm/docs-pdf/` |
| 8 JARVIS views | Built, tested | Today screen: priorities, new, follow-ups, interested, snapshots, approvals, proposals, in progress, invoices, renewals, won/lost |
| 9 Testing | Passing | 33 Worker/D1 tests, 25 real-browser checks, existing site suite 37/37 |
| 10 Acceptance | Met locally, 12/12 — see below; live sign-off after launch | |

## Assumptions made (smallest reversible choice)
- Tier names left as "Tier 1/2/3 (name not set)" with no prices: you set them in *Products & docs*.
- Review proposals valid 30 days; invoice issued on approval (both stated in the proposal; change in `documents.js` if different).
- GST registered (prices quoted "+ GST"). A "GST-free" tick exists per invoice.
- Website enquiries are promoted manually, so test/junk submissions never enter the pipeline.

## Launch (needs your approval — nothing below has been run)
1. **Back up the database**: `cd crm && npx wrangler@4 d1 export alliance-intake-leads --remote --output ../backup-alliance-intake-leads-YYYYMMDD.sql` (keep outside Git).
2. **Apply the migration** (adds `crm_*` tables only): `npx wrangler@4 d1 migrations apply alliance-intake-leads --remote`.
3. **Deploy the Worker**: `npx wrangler@4 deploy`. Safe before step 4: with `ACCESS_AUD` empty it refuses every request.
4. **Create a self-hosted Access app** for `alliance-revenue-engine.mute-scene-0a89.workers.dev` only, policy "Email: info@alliancegroups.com.au". Never an "all workers" app.
5. Copy the app's **Audience (AUD) tag** into `ACCESS_AUD` in `crm/wrangler.jsonc`, redeploy.
6. **Verify**: open the URL on your phone, sign in, check Today loads and a website enquiry shows under *Website enquiries*. Open the URL in a private window without signing in: must be blocked.
7. **Import research candidates**: *Import / export* → choose the CSV → Preview → Import.
8. Update `CLAUDE.md` and the Cloudflare setup record.

**Rollback:** delete the `alliance-revenue-engine` Worker and its Access app. The `crm_*` tables are inert without it; dropping them is a separate, explicit step. The website intake is unaffected either way.

## Acceptance criteria (local evidence)
1. Create/manage prospects — API + UI form tests. 2. Track through pipeline — stage tests, board. 3. Generate a Snapshot — snapshot test + summary document. 4. Prepare $395 + GST proposal — proposal document test ($434.50 inc GST). 5. Professional findings report — findings test + PDF. 6. Manage follow-ups — follow-up tests. 7. Actual vs potential revenue — revenue ladder tests. 8. Membership opportunities — membership tests. 9. Draft-only — approval-gate test, source scan. 10. Mobile — 390 px browser test. 11. Auth and permissions — security tests. 12. Public site and intake unaffected — no files outside `crm/`, `docs/revenue-engine/`, `CLAUDE.md` changed; existing suite 37/37; `leads` read-only.
