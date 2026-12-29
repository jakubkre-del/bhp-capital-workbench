import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import assert from "node:assert/strict";

const htmlPath = path.resolve(process.cwd(), "index.html");
const html = fs.readFileSync(htmlPath, "utf-8");

function extractById(id) {
  const re = new RegExp(`<script[^>]*id="${id}"[^>]*>([\\s\\S]*?)</script>`);
  const m = html.match(re);
  assert.ok(m, `Missing <script id="${id}">`);
  return m[1];
}

const data = JSON.parse(extractById("bhp-v4-data"));
const finSrc = extractById("bhp-finance-engine");
const ppkSrc = extractById("bhp-ppk-engine");
const appSrc = extractById("bhp-v4-app");

new vm.Script(finSrc, { filename: "bhp-finance-engine.js" });
new vm.Script(ppkSrc, { filename: "bhp-ppk-engine.js" });
new vm.Script(appSrc, { filename: "bhp-v4-app.js" });

const ctx = { console };
ctx.self = ctx;
ctx.globalThis = ctx;
ctx.window = ctx;
vm.createContext(ctx);
vm.runInContext(finSrc, ctx);
vm.runInContext(ppkSrc, ctx);

const F = ctx.BHPFinance;
const P = ctx.BHPPricePerKey;

assert.equal(data.ex_sk_enforced, true);
assert.equal(data.kpis.eu_cities_count, 23);
assert.equal(data.prague_targets.length, 4);
assert.equal(
  data.prague_targets.reduce((a, b) => a + b.rooms, 0),
  952
);

const targetNames = data.prague_targets.map((t) => t.hotel);
for (const req of [
  "Mandarin Oriental, Prague",
  "Hotel Kings Court Prague",
  "Andaz Prague",
  "Grand Hotel Prague Towers",
]) {
  assert.ok(targetNames.includes(req), `Missing Prague target: ${req}`);
}

assert.equal(
  data.prague_targets.some((t) => /mozart/i.test(t.hotel)),
  false,
  "Mozart must not appear in active prague_targets"
);
assert.ok(
  data.excluded_targets.some(
    (t) => /mozart/i.test(t.hotel) && t.refinanced_amount_eur === 24000000
  ),
  "Mozart must be explicitly excluded with 24M EUR refi"
);

assert.equal(data.fr_audit.total, 38);
assert.equal(data.fr_audit.loss_latest, 12);
assert.equal(data.fr_audit.debt_available, 0);
assert.equal(data.fr_audit.zero_fabricated_debt, true);

const skLeakRe =
  /\b(bratislava|kosice|košice|lomnica|carlton|tatry|tatras|registeruz|slovakia|slovensko)\b/i;
assert.equal(skLeakRe.test(html), false, "Ex-SK leak detected in index.html");

const cdnRe = /https?:\/\/(cdn\.|unpkg\.com|fonts\.googleapis\.com|cdnjs\.)/i;
assert.equal(cdnRe.test(html), false, "External CDN reference detected");

const slopRe = /backdrop-filter|linear-gradient|radial-gradient/i;
assert.equal(slopRe.test(html), false, "AI-slop CSS token detected");

const internalLeakRe = /bhp_radar_v3_model\.json|finance_engine\.js|AI-slop|W5 audit/i;
assert.equal(internalLeakRe.test(html), false, "Internal developer text leaked into UI");

for (const deal of data.prague_targets) {
  const sim = F.simulateLBO(deal, deal.default_assumptions);
  assert.ok(Number.isFinite(sim.moic) && sim.moic > 0, `Invalid MOIC for ${deal.id}`);
  assert.equal(sim.schedule.length, 5, `Schedule length != 5 for ${deal.id}`);
  const cf = F.solveCounterfactuals(deal, deal.default_assumptions, 15.0);
  if (cf.maxBidEv !== null) {
    const check = F.simulateLBO(deal, { ...deal.default_assumptions, entryEv: cf.maxBidEv });
    assert.ok(
      Math.abs(check.irrPct - 15.0) < 0.05,
      `Max Bid IRR mismatch for ${deal.id}: ${check.irrPct}`
    );
  }
}

const hilton = P.computePricePerKey({
  barEur: 378.1,
  dMixPct: 15.0,
  occPct: 72.0,
  fbSharePct: 0.0,
  ebitdaMarginPct: 37.14,
  ffePct: 4.0,
  capRatePct: 7.74,
  rooms: 791,
});
const hiltonExpected = (365.0 * (378.1 * 0.85 * 0.72) * 0.3314) / 0.0774;
assert.ok(Math.abs(hilton.evPerKey - hiltonExpected) < 0.01, `Hilton PPK drift: ${hilton.evPerKey}`);

const milan = data.quick_win_hotels.find((h) => h.slug === "w5-crowne-plaza-milan");
const qw = F.simulateQuickWin(milan, 6.0, 2.0, 10.0);
assert.ok(qw.incrementalEbitda > 500000 && qw.valuationUplift > 5000000);

console.log(
  `WORKBENCH_V4_PARITY_PASS targets=${data.prague_targets.length} rooms=952 cities=${data.eu_cities.length} fr_spvs=${data.fr_audit.total} ex_sk=CLEAN`
);
