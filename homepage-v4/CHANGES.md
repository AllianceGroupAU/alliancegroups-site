# Alliance homepage v4 — go-live pass (3 Dec 2026)

Built on Liam's v4 prototype. Look, copy, facts and interactions unchanged except below.
NOT DEPLOYED. Waiting on Liam's approval.

## Production clean-up
- Removed `noindex` (page can now be indexed) and the "Prototype v4" footer note.
- Added canonical, Open Graph and Twitter card tags (link previews in Messenger/SMS/Facebook show the hero photo).
- Removed every `[Liam to supply]` placeholder from the page:
  - Insurance card in the trust strip → replaced with a fact we can stand behind: "Make-safe 24/7, 0403 126 276".
  - "Typical reply time" lines removed from both forms and the thank-you state. Add back when Liam commits to a number.

## Conversion
- Hero finder: new **Meter board** option. Pre-selects "Meter board removal" in both forms and explains the sparky-isolates / we-remove / independent check / new board process. Default hero photo stays (no meter board photo exists yet).
- Finder **Damaged / emergency**: the main button now becomes "Call now 0403 126 276" (tel: link) instead of opening the form. Other options switch it back.
- New FAQ: "Can you remove an asbestos meter board?" — added to the visible FAQ and the FAQPage schema (kept in sync). No prices.

## SEO / schema
- LocalBusiness schema: added `logo` and `image`.
- Removed `aggregateRating`. Google doesn't show star snippets for a business rating its own LocalBusiness, and the brief said to only include it once confirmed. The visible 5.0 / 8 Google block is unchanged.

## Asset path assumption
Schema/OG image URLs assume the folder is deployed so `assets/img/` is served at `https://alliancegroups.com.au/assets/img/`. If assets go to `/assets/nd/img/jobs/` instead, update those 3 URLs.

## Checked
Desktop 1440, mobile 390 and 360: no JS errors, no horizontal overflow; finder, emergency call swap, quote panel, FAQ search (7 questions) all working. Form still posts natively to FormSubmit (unchanged). No live form submission sent.

## Pass 2 — AI search + Google (3 Dec 2026, evening)
- **Service details are now in the page HTML.** They were only drawn by JavaScript, and many AI crawlers don't run JavaScript. Asbestos removal shows by default; the tabs still work the same.
- **Internal links:** each service panel now has "More about …", linking to the matching service page (asbestos removal, testing, emergency, mould).
- **New FAQ: "Are you licensed to remove asbestos?"** It's a plain, quotable answer: Class B 2331898, bonded work, friable work done by Class A licensed partners, and the ABN. The visible FAQ and the schema both have 8 questions.
- **Clearer entity copy:** the areas section now opens with "Alliance Building & Hazmat Group is based in Bray Park QLD 4500…", and the services intro names the services and areas.
- **Schema graph:** LocalBusiness (+ alternateName "Alliance Group", description, knowsAbout, an OfferCatalog of 5 services including meter boards), WebSite and WebPage, all linked by @id.
- **New `llms.txt`** at the site root: a plain-facts summary for AI tools. It's cheap and optional, and there's no guarantee any engine reads it.
- Checked: no JS errors, no overflow at 1440/390, service links correct, quote panel opens from the services, FAQ search returns "1 of 8" for "licence", and the no-JS render shows the service content.
