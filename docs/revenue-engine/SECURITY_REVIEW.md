# Compliance Shield Revenue Engine — Security review

Reviewed 10 December 2026 against the code on branch `feature/compliance-shield-revenue-engine`. Every control below has an automated test (`crm/test/`).

## Threats and controls

| Threat | Control | Test |
| :--- | :--- | :--- |
| Public access to customer data | Two gates: Cloudflare Access app on the Worker hostname, **and** the Worker verifies the Access JWT itself (RS256 signature against team certs, issuer, audience, expiry, email allow-list). Missing config = everything refused. UI files are bundled in the Worker, so no unauthenticated static path. | `security.test.js`: 12 routes refused without token; 9 forged/expired/wrong-aud/wrong-issuer/tampered/unlisted tokens refused; missing config fails closed; `mobile.mjs`: anonymous browser gets 403 |
| Accidental exposure via the public site | No route on `alliancegroups.com.au`; workers.dev host only; `noindex`, `no-store`. Website files untouched. | Header test; `git diff` touches only `crm/`, `docs/revenue-engine/`, `CLAUDE.md` |
| An "all workers" Access app locking the public site | Not needed and not created. Deployment notes require a per-Worker Access app only. | Process (see Cloudflare setup record) |
| Cross-site request forgery | Mutations need a custom header (forces a CORS preflight that is never granted) and same-origin `Origin`. | `security.test.js` |
| Cross-site scripting | UI builds DOM from text nodes only (no `innerHTML` with data). Documents escape every field. CSP `script-src 'self'`, `frame-ancestors 'none'`. | XSS test on generated documents |
| Unapproved outbound messages | No email/SMS/queue/payment binding; no outbound fetch except Access certs. Drafts must pass the claims/consent lint and be approved by the signed-in owner; DB trigger blocks unapproved "sent" and edits after approval. | `crm.test.js` approval gate (11 steps); source scan; outbound-request log |
| Unsupported claims (Class A, QBCC, guarantees, audit passes, certificates, unverified 24/7 / 3-hour response) | Lint blocks approval; templates and documents tested clean. | `domain-and-persistence.test.js`, template and document tests |
| Spam Act 2003 basics | Email/SMS drafts need a recipient, Alliance contact details, an opt-out line and a recorded consent basis before approval. | Lint tests |
| Fake revenue / fake records | No seed prospects or money. Revenue ladder keeps proposals, drafts and voids out of earned figures. Payments need a reference. CSV import can't start records past Contact identified. | Revenue and import tests |
| CSV formula injection | Export prefixes `= + - @` cells with `'`. | Import/export test |
| Damage to website intake | Migration is additive (`IF NOT EXISTS`, no DROP/ALTER/DELETE on `leads`); `leads` is only read. Promotion copies data, leaves the row untouched. | Migration static test; re-applied on a live DB in the persistence test; promote test |
| Secrets in a public repo | No tokens, keys or customer data committed. `wrangler.jsonc` holds only the database ID, team domain and the already-public business email. | Manual review |

## Residual risks (owner to accept or act on)
1. **The repository is public.** The CRM code and the research CSV (public business contact details only) are visible. No customer data is in Git, but the database ID and Access team name are. Low risk; noted.
2. **Single allow-listed login** (`info@alliancegroups.com.au`). If that Google account is compromised, the CRM is too. Keep 2-step verification on that account.
3. **Shared database.** The CRM and the intake Worker share `alliance-intake-leads`. A bad future migration could affect intake. Mitigation: export a backup before applying any migration (in the launch steps).
4. **Free-plan D1 limits** are far above a sole trader's volume; no action needed now.
