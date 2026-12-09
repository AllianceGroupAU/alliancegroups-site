const test = require("node:test");
const assert = require("node:assert");
const ip = require("../kv-pages/assets/instant-price.js");

test("standard meter board is a fixed $1,100 with a 20% deposit", () => {
  const r = ip.priceFor({ job: "meter_board", meterStandard: "yes" });
  assert.equal(r.kind, "fixed");
  assert.equal(r.price, 1100);
  assert.equal(r.deposit, 220);
});

test("standard bathroom is a fixed $3,600 with a 10% deposit", () => {
  const r = ip.priceFor({ job: "bathroom", bathStandard: "yes" });
  assert.equal(r.kind, "fixed");
  assert.equal(r.price, 3600);
  assert.equal(r.deposit, 360);
});

test("non-standard fixed-price jobs fall back to a photo quote", () => {
  assert.equal(ip.priceFor({ job: "bathroom", bathStandard: "no" }).kind, "quote");
  assert.equal(ip.priceFor({ job: "meter_board", meterStandard: "no" }).kind, "quote");
});

test("unanswered standard question shows no price yet", () => {
  const r = ip.priceFor({ job: "bathroom" });
  assert.equal(r.kind, "none");
  assert.equal(r.needsStandard, true);
});

test("other jobs get a photo quote, friable goes to a partner", () => {
  for (const job of ["laundry", "eaves", "walls", "shed_fence", "roof", "vinyl", "testing"]) {
    assert.equal(ip.priceFor({ job }).kind, "quote", job);
  }
  assert.equal(ip.priceFor({ job: "friable" }).kind, "friable");
  assert.equal(ip.priceFor({}).kind, "none");
});

test("deposits stay within QBCC domestic limits", () => {
  assert.equal(ip.depositFor(3300), 660);
  assert.equal(ip.depositFor(3301), 330);
  assert.equal(ip.depositFor(19999), 1999);
  assert.equal(ip.depositFor(20000), 1000);
});

test("reference and earliest start date formats", () => {
  const now = new Date(2026, 11, 9, 22, 0);
  assert.equal(ip.makeReference(now, 0), "AG-W-20261209-1000");
  assert.match(ip.makeReference(), /^AG-W-\d{8}-\d{4}$/);
  assert.equal(ip.earliestStart(now, 7), "2026-12-16");
  assert.equal(ip.earliestStart(new Date(2026, 11, 28), 7), "2027-01-04");
});
