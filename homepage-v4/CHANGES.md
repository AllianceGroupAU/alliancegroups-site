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

## Pass 3 — Liam's feedback (3 Dec 2026, 5:30pm)
- **Liam's name removed** everywhere except the verbatim Google reviews. "Call Liam" → "Call 0403 126 276" / "Call now" across the buttons, forms, FAQ, finder, services, thank-you, mobile bar and meta description.
- **"Class B" removed** from the header, hero, trust strip, forms, footer, schema, FAQ and llms.txt. It now reads "Licensed · WorkSafe QLD licence 2331898", with "bonded asbestos" where the scope needs saying.
- **Hero:** dropped "Based in Bray Park" from the top. The kicker is now "Asbestos removal · Testing · 24/7 make-safe", and the line under the buttons is "Covering Brisbane northside, Moreton Bay, Greater Brisbane and the Sunshine Coast". Bray Park QLD 4500 stays in the Areas section and footer for Google.
- **Cinematic hero:** the boxed photo card and its "Class B" plate are gone. The real job flyover footage now runs full-bleed behind the headline: the poster shows instantly, the video fades in after the page loads and slowly settles from a zoom, then pauses when scrolled away. Reduced-motion and data-saver visitors get the still frame. The crest reveal and the CLEARED knockout are unchanged.

## Pass 4: sharper homepage, cinematic motion, 8 inner pages (3 Dec 2026, evening)
**Homepage**
- New hero: "Found asbestos? / Don't touch it. / We'll handle it." The sub-line is now "Every job independently inspected and signed off".
- New proof row under the buttons: 5.0 ★ 8 Google reviews · WorkSafe QLD licence 2331898 · Quotes from photos.
- Scroll-linked hero: as you scroll, the copy lifts and fades while the footage pushes in.
- Section headings rise out of a mask, and job photos wipe in as they enter the screen. All of it is off under reduced-motion.
- The CLEARED band now shows a stripped-out room (real job) behind the knockout, with a slow push-in, so the hero video isn't repeated.
- The closing section headline is now "Send us a photo. Get a written quote. No call centre." so it doesn't repeat the hero.

**New inner pages** (same URLs as live; titles and descriptions kept; content carried over from the live pages)
- /asbestos-removal-brisbane/, /asbestos-testing-inspection-brisbane/, /emergency-hazmat-response/, /mould-remediation/, /about/, /service-areas/, /answers/, /intake/
- Each page has: a full-bleed real-job photo hero with the same cinematic motion and a breadcrumb; sections laid out from the live content (job photos, steps, services, areas); the FAQ (visible and in schema); and the same 5-step quote form as the homepage, with `landing_page` set to that page.
- Schema per page: WebPage/AboutPage/CollectionPage/ContactPage, BreadcrumbList, Service (service pages) and FAQPage, all linked to the homepage's `#business` entity.
- "Class B", "owner-operated" and the owner's name are removed. The licence is stated as WorkSafe QLD 2331898 (bonded asbestos; friable work by licensed partners).
- /intake/ shows the form straight after the hero. `?urgency=emergency` pre-selects "Emergency / storm damage" and "Emergency, now"; `?service=removal|testing|mould|meter|compliance` pre-selects the service.
- Shared files: `assets/css/v4.css` (the homepage stylesheet), `assets/css/v4-pages.css` and `assets/js/v4.js` (the homepage script). The homepage itself stays self-contained.
- Inner pages reuse images already on the live site (`/assets/jobs/`, `/assets/nd/img/`). Copies are included here for the preview, and they don't need uploading again.
- Generator: `tools/v4-pages/` in the repo (`build_pages.py`, `content.py`, `pages.css`). Edit `content.py`, then run `python3 build_pages.py <build dir>`.

## Pass 5: CLEARED goes full cinematic (3 Dec 2026, 9:30pm)
- The CLEARED band is now a pinned, scroll-driven sequence about 3.4 screens long. It plays three real job stages full-screen, each slowly pushing in: Contained (sealed doorway), Removed (stripped to the frame) and Signed off (cleared frame). The matching step lights up with a copper progress line, and CLEARED stamps over the finished room at the end. Reduced-motion visitors get a static version.
- llms.txt: the live file (more complete than ours) is kept, and only "Class B" was removed.

## Pass 6: live + lead tracking (3 Dec 2026, 10pm)
- Deployed to KV through Wrangler on the owner's Mac. The originals are under `backup:20261203-v4:<key>`.
- Lead tracking on every v4 page, pushed to the dataLayer (GA4 `G-ERL9GEWR1B` is loaded first-party by the Cloudflare tag gateway):
  - `generate_lead` when a quote form passes validation and submits (form_id, service, timing, page_path)
  - `phone_call_click` / `email_click` on tel: and mailto: links
  - `gtag('config','AW-18006768389')`, so the Google Ads tag is on every v4 page
- Still to do in the GA4 and Google Ads admin screens: mark `generate_lead` and `phone_call_click` as key events in GA4, then import them into Google Ads as conversions.
- Shared assets bumped to `?v=20261203b`.

## Pass 7: Google Ads conversions, crew scene, scene dissolves (4 Dec 2026)
- **Google Ads conversions.** The Ads account reachable from info@alliancegroups.com.au is "Alliance Building & Hazmat Group", tag **AW-17882036748**. That is not the AW-18006768389 tag the old pages used: no account under info@ owns 18006768389. Two conversion actions were created there on 4 Dec, and both are wired in:
  - "Website quote request" (Submit lead form, count One): `AW-17882036748/z6cpCMzi1MQdEIz06M5C`. It fires on a validated quote submit.
  - "Click to call (1)" (Phone call lead): `AW-17882036748/rvMrCM_i1MQdEIz06M5C`. It fires on a tel: tap.
  - Both tags are configured (AW-17882036748 and AW-18006768389). The GA4 `generate_lead` / `phone_call_click` events still fire.
  - GA4 `G-ERL9GEWR1B` isn't in any Analytics account under info@, so key events couldn't be marked there. The only stream under info@ (G-31SMF1QV79, "Website Analysis" account) has received no data in 48h.
- **CLEARED removed.** It's replaced by a pinned crew scene using the real Alliance roof-strip photo: a crew member in coveralls and a respirator on the roof, with the ute behind. The photo pushes in from dark, then "Our crew. / On your job. / Done properly." arrive line by line, followed by the CTA.
- **Scene-to-scene dissolves on every page.** Each section's content fades and rises in as it arrives and fades out as it leaves, so the page flows like cuts in a film. Every section is fully visible once it's in place (tested on all 9 pages at 1440 and 390). Off under reduced-motion.
- Assets `?v=20261204`.

## Pass 5: the remaining pages (10 Dec 2026)
- `converted/` holds 62 live pages rebuilt in the v4 look by `tools/v4-pages/convert_live.js`, from the live snapshot in `live-snapshot/2026-12-10/`. Each keeps its live title, description, schema, copy, FAQ and links. Each H2 becomes its own numbered scene (heading left, copy right), with a real-job photo band after scenes 3 and 7, the 24/7 emergency band, the v4 FAQ and the v4 quote form. Not live.
