// Google tag dataLayer stub. Old Ads remarketing tag removed 2026-12-07.
// 2026-11-29: the separate gtag.js?id=AW-... loader was removed. Cloudflare Google
// Tag Gateway already serves the Google tag (G-ERL9GEWR1B) first-party from /metrics/,
// and Google Ads remarketing/conversion-linker hits fire through it. Loading a second
// copy of gtag.js added ~133 KiB of mostly unused JavaScript and could double-send.
// The config command is kept: if AW is not a destination of the gateway tag, gtag.js
// loads the AW container itself, so Ads measurement cannot be lost.
// Backup of the previous version: KV key "backup:20261129-zaraz-optA:/assets/nd/analytics.js".
window.dataLayer = window.dataLayer || [];
window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
if (!window.__allianceAwTag) {
  window.__allianceAwTag = 1;
}
