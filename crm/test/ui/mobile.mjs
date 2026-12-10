// Real-browser UI check: phone (390x844) and desktop (1280x900) viewports, real Worker + D1.
// Usage: node test/ui/mobile.mjs   (needs Playwright + Chrome; screenshots go to test/ui/out/)
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { startCrm } from '../helpers.js';
const require = createRequire(import.meta.url);
let pw;
try { pw = require('playwright'); } catch { pw = require(path.join(process.env.PLAYWRIGHT_GLOBAL || '/home/claude/.npm-global/lib/node_modules', 'playwright')); }

const outDir = path.join(path.dirname(new URL(import.meta.url).pathname), 'out');
fs.mkdirSync(outDir, { recursive: true });
const c = await startCrm();
const failures = [];
const check = (cond, msg) => { if (!cond) failures.push(msg); console.log((cond ? 'PASS ' : 'FAIL ') + msg); };

// seed a little fictional data through the API so every view has content
const p1 = (await c.call('POST', '/api/prospects', { business_name: 'Demo Strata Managers (TEST)', source: 'manual', contact_name: 'Alex Test', email: 'alex@demo-strata.example.test', phone: '0400 000 111', priority: 'high', est_value: 395 })).data.prospect;
await c.call('POST', `/api/prospects/${p1.id}/followups`, { due_date: new Date(Date.now() + 36e6).toISOString().slice(0, 10), note: 'Offer snapshot' });
const s = (await c.call('POST', `/api/prospects/${p1.id}/snapshots`, { property_address: '12 Test Avenue, Nundah QLD' })).data.snapshot;
await c.call('POST', `/api/prospects/${p1.id}/reviews`, { property_address: '12 Test Avenue, Nundah QLD', snapshot_id: s.id });
await c.call('POST', `/api/prospects/${p1.id}/drafts`, { template_key: 'snapshot_invite' });

// expose the Worker on a local port for the browser
const url = (await c.mf.ready).toString().replace(/\/$/, '');
const browser = await pw.chromium.launch({ executablePath: fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined });
for (const [name, viewport, mobile] of [['phone', { width: 390, height: 844 }, true], ['desktop', { width: 1280, height: 900 }, false]]) {
  const ctx = await browser.newContext({ viewport, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: mobile ? 2 : 1, extraHTTPHeaders: { 'Cf-Access-Jwt-Assertion': c.token } });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  ctx.on('response', r => { if (r.status() === 404) console.log('  404:', r.url()); });
  page.on('console', m => { if (m.type() === 'error' && !/status of 422/.test(m.text())) errors.push(m.text()); }); // 422 = the deliberate approval refusal
  for (const tab of ['today', 'pipeline', 'prospects', 'enquiries', 'products', 'data']) {
    await page.goto(`${url}/#/${tab}`);
    await page.waitForFunction(() => !document.querySelector('main')?.textContent.startsWith('Loading'), null, { timeout: 10000 });
    await page.waitForTimeout(150);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    check(overflow <= 1, `${name}/${tab}: no horizontal page overflow (${overflow}px)`);
    await page.screenshot({ path: path.join(outDir, `${name}-${tab}.png`), fullPage: tab === 'today' });
  }
  await page.goto(`${url}/#/p/${p1.id}`);
  await page.waitForSelector('h1:has-text("Demo Strata Managers")');
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(overflow <= 1, `${name}/prospect detail: no horizontal overflow (${overflow}px)`);
  // tap targets on phone
  if (mobile) {
    const small = await page.evaluate(() => [...document.querySelectorAll('button, .btn, .tabs a')].filter(e => e.offsetParent && e.getBoundingClientRect().height < 36).length);
    check(small === 0, `${name}: all buttons/tabs at least 36px tall (${small} too small)`);
    const fonts = await page.evaluate(() => [...document.querySelectorAll('input, select, textarea')].filter(e => parseFloat(getComputedStyle(e).fontSize) < 16).length);
    check(fonts === 0, `${name}: form inputs are 16px+ (no iOS zoom on focus)`);
  }
  // approve attempt without consent should show the issues box, not send anything
  const approve = page.locator('details[open] button:has-text("Approve")').first();
  await approve.click();
  await page.waitForTimeout(400);
  const toastText = await page.locator('#toast').textContent();
  check(/Fix these issues|consent/i.test(toastText), `${name}: approving a draft without consent is refused in the UI ("${toastText.slice(0, 60)}…")`);
  await page.screenshot({ path: path.join(outDir, `${name}-prospect.png`), fullPage: true });
  // add a prospect through the real form
  await page.goto(`${url}/#/prospects`);
  await page.waitForSelector('summary:has-text("Add a prospect")');
  await page.click('summary:has-text("Add a prospect")');
  await page.fill('input[name=business_name]', `UI Added ${name} Body Corporate (TEST)`);
  await page.fill('input[name=suburb]', 'Aspley');
  await page.click('form.f button[type=submit]');
  await page.waitForSelector(`h1:has-text("UI Added ${name}")`, { timeout: 8000 });
  check(true, `${name}: prospect created through the form and detail page opened`);
  await page.goto(`${url}/doc/proposal/${(await c.call('GET', '/api/prospects/' + p1.id)).data.reviews[0].id}`);
  const docOverflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  check(docOverflow <= 1, `${name}: proposal document fits the screen (${docOverflow}px)`);
  await page.screenshot({ path: path.join(outDir, `${name}-proposal.png`), fullPage: true });
  check(errors.length === 0, `${name}: no browser console errors ${errors.length ? JSON.stringify(errors.slice(0, 3)) : ''}`);
  await ctx.close();
}
// unauthenticated browser gets nothing
const anon = await browser.newContext();
const ap = await anon.newPage();
const resp = await ap.goto(url + '/');
check(resp.status() === 403, 'browser without Access token gets 403');
await browser.close();
await c.dispose();
console.log(failures.length ? `\n${failures.length} UI check(s) failed` : '\nAll UI checks passed');
process.exit(failures.length ? 1 : 0);
