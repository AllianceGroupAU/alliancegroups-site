# kv-pages

Replacement files for pages served from the Cloudflare KV namespace `SITE` (see `CLAUDE.md`).
Merging here does not change the live site. Each file is copied to the KV key of the same path
(for example `kv-pages/price-guide/index.html` -> `/price-guide/index.html`) only after the owner
approves, and the original is first saved under `backup:<date>-<label>:<key>`.

- `price-guide/index.html` and `assets/instant-price.js`: instant price and booking request.
  Fixed prices come from the owner's own sent quotes (meter board $1,100 inc GST, standard bathroom
  $3,600). Deposits follow the QBCC domestic limits. No payment is taken on the page.
