import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const BHPFinance = require("../js/finance_engine.js");

const dataPath = path.resolve("data/bhp_data.js");
const sandbox = { window: {} };
vm.runInNewContext(fs.readFileSync(dataPath, "utf8"), sandbox);
const DATA = sandbox.window.BHP_DATA;

let passed = 0;
let failed = 0;

function check(label, actual, expected, tol) {
  const diff = Math.abs(actual - expected);
  if (diff <= tol) {
    passed++;
  } else {
    failed++;
    console.error(`FAIL ${label}: actual=${actual} expected=${expected} diff=${diff} > tol=${tol}`);
  }
}

console.log("=== LBO MAX BID & IRR PARITY CHECK (11 DEALS) ===");
for (const deal of DATA.deals) {
  const a = deal.default_assumptions;
  const baseParams = {
    entryEv: deal.python_parity_check.max_bid_ev_eur,
    targetMarginPct: a.target_margin_pct,
    capexPerKey: a.capex_per_key_eur,
    ltvPct: a.ltv_pct,
    interestRatePct: a.interest_rate_pct,
    amortYears: a.amort_years,
    holdYears: a.hold_years,
    exitMultiple: a.exit_multiple,
    ffePct: a.ffe_pct,
    taxRatePct: a.tax_rate_pct,
    revGrowthPct: a.rev_growth_pct,
  };

  const solvedEv = BHPFinance.solveMaxBidEV(deal, baseParams, a.target_irr_pct);
  const sim = BHPFinance.simulateLBO(deal, Object.assign({}, baseParams, { entryEv: solvedEv }));
  const py = deal.python_parity_check;

  check(`${deal.hotel} max_bid_ev`, solvedEv, py.max_bid_ev_eur, 150);
  check(`${deal.hotel} irr_at_max_bid`, sim.irrPct, 15.0, 0.02);
  check(`${deal.hotel} moic`, sim.moic, py.moic, 0.02);
  check(`${deal.hotel} exit_ev`, sim.exitEv, py.exit_ev_eur, 250);
  check(`${deal.hotel} buffer_vs_nd`, sim.bufferVsNetDebt, py.buffer_vs_net_debt_eur, 150);
  console.log(
    `  OK ${deal.country} ${deal.hotel.padEnd(36)} | MaxBid €${(solvedEv / 1e6).toFixed(2)}M (py €${(py.max_bid_ev_eur / 1e6).toFixed(2)}M) | IRR ${sim.irrPct.toFixed(2)}% | Buf €${(sim.bufferVsNetDebt / 1e6).toFixed(2)}M`
  );
}

console.log("\n=== COVENANT STRESS TEST PARITY CHECK (BHP SK) ===");
for (const h of DATA.bhp_sk_portfolio) {
  if (!h.python_base_parity) continue;
  const res = BHPFinance.simulateCovenantStress(h, {
    revChgPct: 3.0,
    labChgPct: 6.0,
    srvChgPct: 4.0,
    rateBps: 0,
  });
  const py = h.python_base_parity;
  check(`${h.hotel} base annual_ebitda`, res.annualEbitda, py.annual_ebitda, 1500);
  check(`${h.hotel} base min_cash`, res.minCash, py.min_cash, 2500);
  if (py.senior_bank_dscr !== null) {
    check(`${h.hotel} base senior_dscr`, res.seniorDscr, py.senior_bank_dscr, 0.02);
  }
  console.log(
    `  OK ${h.hotel.padEnd(36)} | EBITDA €${(res.annualEbitda / 1e6).toFixed(2)}M (py €${(py.annual_ebitda / 1e6).toFixed(2)}M) | DSCR ${res.seniorDscr ?? "UNLEV"} (py ${py.senior_bank_dscr ?? "UNLEV"}) | MinCash €${(res.minCash / 1e6).toFixed(2)}M M${res.minCashMonth}`
  );
}

console.log("\n=== COUNTERFACTUAL INVARIANT CHECK ===");
const carlton = DATA.deals.find((d) => d.ico === "36860492");
const cCf = BHPFinance.solveCounterfactuals(
  carlton,
  {
    entryEv: carlton.python_parity_check.max_bid_ev_eur,
    targetMarginPct: carlton.default_assumptions.target_margin_pct,
    capexPerKey: carlton.default_assumptions.capex_per_key_eur,
    ltvPct: 60,
    interestRatePct: 5.5,
    amortYears: 15,
    holdYears: 5,
    exitMultiple: 10,
    ffePct: 4,
    taxRatePct: 21,
    revGrowthPct: 2.5,
  },
  15.0
);
if (cCf.verdict === "HAIRCUT_REQUIRED" && cCf.haircutNeededAtMaxBid > 30e6) {
  passed++;
  console.log(`  OK Carlton counterfactual: verdict=${cCf.verdict}, haircut=€${(cCf.haircutNeededAtMaxBid / 1e6).toFixed(2)}M, reqExitAtNetDebt=${cCf.reqExitAtNetDebt}x`);
} else {
  failed++;
  console.error("FAIL Carlton counterfactual:", cCf);
}

console.log(`\nPARITY SUMMARY: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
