# Deploying the public site from this repository

**Status: prepared, NOT live.** Nothing deploys on merge or push. The live site is still served by
Worker `alliance-main-site` from Workers KV `SITE`, edited directly in Cloudflare.

## What this does

`wrangler.site.jsonc` + `deploy/site-worker.js` run the *unchanged* live Worker code
(`kv-snapshot/worker/worker.js`) but read pages from `kv-snapshot/site/` (Workers static assets)
instead of KV. Routing, headers, redirects, 404s and range requests are identical:
`scripts/ci/equivalence-test.sh` fetches every URL from both and requires identical results.

## Workflow `.github/workflows/deploy-site.yml`

| Job | When | Touches Cloudflare? |
| :--- | :--- | :--- |
| `verify` | every PR touching the site, and manual runs | No (local build and test only) |
| `drift` | manual runs | Read-only: fails if live KV or Worker differs from the repo |
| `deploy` | manual run only, and only if every gate below passes | Yes |

Gates for `deploy`: repo variable `SITE_DEPLOY_ENABLED=true`; typed confirmation (`DEPLOY` for staging,
`DEPLOY LIVE` for production); `verify` and `drift` green; approval on the GitHub environment
`site-staging` / `site-production` (add a required reviewer to `site-production`).

Secrets to add (never in chat or files): `CLOUDFLARE_READ_TOKEN` (Workers KV Storage Read + Workers Scripts Read),
`CLOUDFLARE_DEPLOY_TOKEN` (Workers Scripts Write, scoped to this account), `CLOUDFLARE_ACCOUNT_ID`.

## Before the first production deploy

1. Fix the GitHub billing lock: Actions jobs currently fail before running a step.
2. Deploy to **staging** first and compare it to live.
3. **Freeze direct KV edits.** After cutover, edits to KV no longer reach the site. Every change must be a PR that
   edits `kv-snapshot/site/`. Live was edited directly 82 times between 15 and 17 Dec, so refresh the snapshot
   (`scripts/export-live-kv.py`) immediately before cutover; the `drift` job refuses to deploy over unseen live edits.
4. Rollback: `wrangler deployments list --name alliance-main-site`, then `wrangler rollback` to the previous
   version (the KV-backed version stays in history; the KV data is not deleted).

## Known hazard in the existing workflow

`.github/workflows/deploy-cloudflare.yml` can deploy `wrangler.live.jsonc` (the older rebuild in `dist/`)
to the **same live Worker name** `alliance-main-site` if someone runs it with `YES`. Do not run it. It should be
retired or pointed at staging before this workflow is used for production.
