# Alliance Compliance Shield Revenue Engine

Private CRM, sales pipeline, draft factory and document generator for Compliance Shield. Cloudflare Worker + the existing D1 database. **Draft-only: it cannot send email or SMS, or move money.**

Docs: `../docs/revenue-engine/` (architecture, data model, security review, implementation plan + launch steps).

```bash
cd crm
npm install            # Miniflare (local Workers runtime) for tests and preview
npm test               # 33 Worker + D1 tests (Access auth, CRM, pipeline, drafts, revenue, persistence)
npm run test:ui        # real-browser checks at phone (390px) and desktop widths; screenshots in test/ui/out/
npm run preview        # local preview at http://localhost:8788 with local test data
npm run deploy:check   # Wrangler dry run (nothing uploaded)
```

Edit UI files in `public/`, brand images in `assets/`; `npm run bundle` regenerates `src/*.generated.js` (tests and preview do this automatically).

Business details, licence wording and the $395 review fee live in one place: `src/domain.js → BUSINESS`.
