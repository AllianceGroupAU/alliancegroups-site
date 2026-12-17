# Live site snapshot (KV `SITE` + Worker `alliance-main-site`)

This folder is a byte-for-byte copy of what served https://alliancegroups.com.au on
**17 December 2026 (2026-12-17T14:16:59Z)**, refreshed from the 15 December export after live pages kept being edited directly in KV. It is a backup and the starting
point for putting the live site under version control. **Nothing deploys from this folder yet.**
Editing it does not change the website.

| Path | What it is |
| :--- | :--- |
| `site/` | The 642 live files, one per KV key (key `/about/index.html` → `site/about/index.html`): 90 HTML pages, 9 JS, 8 CSS, images, fonts, 3 MP4, 2 PDF, 4 text files. |
| `backups/<label>/` | The 655 `backup:<label>:<key>` entries: originals saved by sessions that edited live pages in place. |
| `worker/worker.js` | The deployed `alliance-main-site` Worker code (version 40, uploaded 10 Dec 2026). |
| `worker/settings.json` | Its bindings and compatibility settings (no secret values). |
| `manifest.json` | Every KV key with its size and SHA-256. |

## How it was checked

Exported with a short-lived read-only Cloudflare API token (deleted straight after), then every one of the
1,297 KV keys was read again from Cloudflare and compared with the file on disk (`scripts/verify-live-matches-repo.py`): 1,297 identical, 0 different,
0 missing. `worker.js` was compared with the deployed script the same way.

## Refreshing it

Live pages are still edited in place, so this snapshot goes stale. To refresh:

```sh
CLOUDFLARE_API_TOKEN=... python3 scripts/export-live-kv.py   # token: Workers KV Storage Read + Workers Scripts Read
git diff --stat kv-snapshot/
```
