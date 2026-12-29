# BHP Capital Workbench — European Edition (Ex-SK · 2026–2028)

Self-contained interactive European hospitality underwriting, price-per-key, and operating quick-win workbench prepared for **Best Hotel Properties (BHP)** following the January 2026 £290M disposal of *The Westminster London*.

Live demo: [https://jakubkre-del.github.io/bhp-capital-workbench/](https://jakubkre-del.github.io/bhp-capital-workbench/)

## Scope & Architecture

- **Strictly Ex-SK European Mandate (2026–2028):** Covers 23 European cities across 11 countries (Spain, Italy, Czechia, France, Germany, Austria, Poland, Greece, Hungary, Netherlands, Portugal).
- **Single-File Offline HTML (`index.html`):** Zero external CDN dependencies, embedded JSON dataset synchronized with the verified public registry model, institutional editorial styling, and print-ready IC sheet layout.

## What Is Inside

1. **Prague Verified Targets & Interactive LBO Lab**
   - Live 5-year LBO & bisection IRR engine across **4 verified Prague targets (952 rooms)** within BHP's €25M–€110M ticket size:
     - *Mandarin Oriental, Prague* (99 keys, Justice.cz FY25; turnaround range €40–55M contingent on ~25% margin recovery)
     - *Hotel Kings Court Prague* (138 keys, Justice.cz FY25; healthy 5★ operation with 2027 refi window on €42.4M @ 2.08% fix)
     - *Andaz Prague* (176 keys, Justice.cz PropCo + OpCo; disciplined pass on auction ask vs. €72M normalized EV / €74.9M bank debt)
     - *Grand Hotel Prague Towers* (539 keys, IHI 2024/25 annual report; ~€107M book value, sale break clause, 2026 residential zoning upside; editable baseline P&L)
   - Explicit **Reality-Check Exclusion Box**: *The Mozart Prague* (refinanced Oct 2025 for €24M with J&T Banka / Sofitel Legend rebrand) and *Augustine Prague* (acquired Apr 2026).
   - Interactive sliders, Max Bid solver, 5-year cash-flow schedule, and 5×5 IRR sensitivity heatmap.

2. **Price-per-Key Calculator & Spain INE Realized ADR**
   - Interactive empirical generalization of the 1:1000 rule (`BAR → realized ADR → TRevPAR → supportable EV/key`), calibrated on *Hilton Prague* (+0.3%) and *Prague Marriott* (−1.0%).
   - Official Spanish **INE IRSH** realized ADR and RevPAR through 11/2026 (*Málaga* +11.2% YoY, *Madrid* +4.6%, *Barcelona* +3.7%, national 4★ and 5★ Gold benchmarks).

3. **BHP Portfolio Quick-Wins: Milan & Nuremberg**
   - Live ADR/occupancy-to-EBITDA & EV simulator for *Crowne Plaza Milan – Linate* (436 keys) and *Le Méridien Grand Hotel Nürnberg* (190 keys).
   - Milan San Donato Long-Stay apartment conversion check (74 rooms → 40 apartments, 17% mix capturing 92.9% of theoretical APV optimum at +€3.15M on a 4★ benchmark).
   - Guest complaint breakdown across 246 cleaned Booking & Google stays (32.1% OpEx Quick-Wins in Milan vs. 34.6% CapEx + 38.5% structural noise/room-size in Nuremberg).

4. **23 EU Cities (Ex-SK) & French INPI Audit**
   - VAT-adjusted 2026 hotel HICP minus labor-cost (LCI) spreads across 23 European cities (explicitly stripping the Netherlands 9% → 21% VAT distortion).
   - French **INPI** audit of 38 Paris & Lyon hotel companies (12 net-loss SPVs in latest year, 9 with interest >50% of EBE, **0 fabricated bank-debt figures**).

## Verification

Run the standalone zero-dependency Node parity and hygiene suite:

```bash
node tests/verify_v4_parity.mjs
```

Verifies JS syntax, LBO/PPK/Quick-Win engine accuracy, zero Slovak acquisition leaks, zero Mozart distress claims, all 4 verified Prague targets, zero fabricated French debt, and zero external CDN links.

---
*Prepared by Jakub Kreta · Public registry data only (Eurostat, INE Spain, Justice.cz, INPI FR, IHI 2024/25, Booking/Google).*
