# Best Hotel Properties — Capital Allocation & Asset Workbench

Interactive Hospitality M&A Underwriting, Regional Seasonality Covenant Stress-Test, and CEE Refinancing Wall workbench built on **100% official public registries** for **Best Hotel Properties a.s. (Bratislava)** following the January 2026 £290M exit of *The Westminster London*.

## What Is Inside

1. **Acquisition Underwriting Lab (11 SK & CZ Hotel Targets)**
   - Live 5-year LBO & bisection IRR engine (`js/finance_engine.js`) with instant sliders for Entry EV, Stabilized EBITDA Margin, Repositioning CapEx/Key, LTV, Senior Rate, Exit Multiple, RevPAR Growth, and Hurdle IRR.
   - **IC Decision Gate & Counterfactual Solver:** Automatically solves Max Bid EV for any target IRR, computes exact equity buffer or required lender haircut vs. seller net debt, and solves alternative levers (required stabilized margin or exit multiple).
   - Interactive **5×5 IRR Sensitivity Matrix**, **Valuation Bridge vs. Net Debt**, full **5-year cashflow & debt amortization schedule**, and direct links to official `registeruz.sk` and `or.justice.cz` filings.
   - Covers priority SK & Prague 1 opportunities including *Hotel Lomnica*, *Mandarin Oriental Prague* (CITIC exit), *The Mozart Prague* (proprietary J&T Banka €22M loan-to-own angle), *Hotel Kings Court Prague* (2027 refi wall), and disciplined pass cases (*Radisson Blu Carlton Bratislava*).

2. **Active Portfolio & Covenant Stress Lab**
   - 12-month cashflow & DSCR stress simulator across BHP's 5 Slovak portfolio hotels (*Kempinski High Tatras*, *Sheraton Bratislava*, *Grand Hotel River Park*, *Crowne Plaza Bratislava*, *DoubleTree Košice*) using actual **ŠÚ SR district hotel seasonality** (Poprad 2.42× vs. Bratislava city 1.89×) benchmarked against the smoothed national average.
   - **Forensic Core EBITDA Cleanup:** Strips non-cash impairment reversals (`G.2` in SK, `E.1.2` in CZ) across *Kempinski Tatry* (+€1.97M), *Mamaison Prague / Lockhart* (+€2.48M), *Crowne Plaza BA* (+€0.95M), and *Carlton* (−€11.23M).
   - **€347M BHP–CPI Czech Joint Venture Monitor:** All 8 Czech PropCos + *CPI Hotels, a.s.* OpCo (`1,556` keys, €139.3M J&T Banka facility maturing `31.03.2028`, LTV 40.1%).
   - **Zero-M&A-Risk EU SICAV Quick-Win Calculator:** Live ADR/Occupancy uplift model for *Le Méridien Grand Hotel Nuremberg* (190 keys) and *Crowne Plaza Milan-Linate* (436 keys).

3. **Europe Allocation & Airport Momentum**
   - 16 European markets + UK London exit benchmark ranked by 2025 RevPAR-minus-wage spread and 2026 YTD accommodation HICP (`prc_hicp_minr`), paired with Eurostat `avia_paoa` 2026 YTD airport passenger momentum (`BTS +99.4%`, `KSC +34.1%`, `LIN +11.7%`, `NUE +10.8%`, `PRG +5.0%` vs. `VIE −4.2%`).

4. **SK + CZ Refinancing Wall Screener (57 Audited Hotels)**
   - Searchable, sortable database stress-testing ICR & DSCR under a 5.5% refinancing reset, with 1-click jump into the LBO Underwriting Lab.

## Data Sources & Verification

- **Slovakia:** Register of Financial Statements (`registeruz.sk`) — 31 single-asset hotels, 38/38 latest balance sheets verified.
- **Czechia:** ARES & Commercial Register *Sbírka listin* (`or.justice.cz`) — 29 entities, 52/52 hotel-years balance-sheet reconciled, converted at official **ČNB** FX rates.
- **Macro & Seasonality:** Eurostat (`prc_hicp_minr`, `avia_paoa`) & Statistical Office of SR (`statdata.statistics.sk`, `cr3801mr`/`cr3802mr`).
- **Engine Parity Test:** Run `node tests/verify_parity.mjs` (64/64 assertions passing against reference Python LBO & covenant models).

---
*Prepared by Jakub Kreta · Independent analytical case study for Best Hotel Properties a.s. (Bratislava).*
