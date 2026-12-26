(function () {
  "use strict";

  const DATA = window.BHP_DATA;
  const FIN = window.BHPFinance;
  const CH = window.BHPCharts;
  const I18N = window.BHP_I18N;

  const state = {
    lang: "sk",
    view: "underwriting",
    dealFilter: "ALL",
    dealId: DATA.deals[0].id,
    uw: {},
    covIco: DATA.bhp_sk_portfolio[0].ico,
    cov: { revChgPct: 3, labChgPct: 6, srvChgPct: 4, rateBps: 0 },
    qw: {},
    scr: { query: "", country: "ALL", risk: "ALL", sortKey: "total_debt_eur", sortDir: -1 },
  };

  DATA.eu_sicav.forEach((h) => {
    state.qw[h.id] = { adrDelta: 10, occDelta: 2 };
  });

  function t(key) {
    return (I18N[state.lang] && I18N[state.lang][key]) || key;
  }

  function fmtEurM(v, dec = 2) {
    if (v === null || v === undefined || !Number.isFinite(v)) return "—";
    const sign = v < 0 ? "−" : "";
    const abs = Math.abs(v) / 1e6;
    return `${sign}€${abs.toFixed(abs >= 100 ? 1 : dec)}M`;
  }

  function fmtSignedEurM(v, dec = 2) {
    if (v === null || v === undefined || !Number.isFinite(v)) return "—";
    const sign = v > 0 ? "+" : v < 0 ? "−" : "";
    const abs = Math.abs(v) / 1e6;
    return `${sign}€${abs.toFixed(abs >= 100 ? 1 : dec)}M`;
  }

  function fmtEurK(v) {
    if (v === null || v === undefined || !Number.isFinite(v)) return "—";
    const sign = v < 0 ? "−" : "";
    return `${sign}€${Math.round(Math.abs(v) / 1000).toLocaleString("en-US")}k`;
  }

  function fmtPct(v, dec = 1, signed = false) {
    if (v === null || v === undefined || !Number.isFinite(v)) return "—";
    const s = signed && v > 0 ? "+" : v < 0 ? "−" : "";
    return `${s}${Math.abs(v).toFixed(dec)}%`;
  }

  function currentDeal() {
    return DATA.deals.find((d) => d.id === state.dealId) || DATA.deals[0];
  }

  function loadDealDefaults(deal, preserveEntryToMaxBid = true) {
    const a = deal.default_assumptions;
    const base = {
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
      hurdleIrrPct: a.target_irr_pct,
    };
    if (preserveEntryToMaxBid) {
      const solved = FIN.solveMaxBidEV(deal, base, base.hurdleIrrPct);
      if (solved && Number.isFinite(solved)) base.entryEv = Math.round(solved);
    }
    state.uw = base;
    syncUnderwritingSliders(deal);
  }

  function syncUnderwritingSliders(deal) {
    const u = state.uw;
    const maxRef = Math.max(
      deal.python_parity_check.max_bid_ev_eur * 2.1,
      Number(deal.net_debt_eur || 0) * 1.45,
      15e6
    );
    const maxM = Math.ceil(maxRef / 1e6);
    const minM = Math.max(1, Math.floor(Math.min(u.entryEv, deal.python_parity_check.max_bid_ev_eur) / 1e6 * 0.35));

    const slEv = document.getElementById("slEntryEv");
    slEv.min = String(minM);
    slEv.max = String(maxM);
    slEv.step = maxM > 80 ? "0.5" : "0.05";
    slEv.value = String((u.entryEv / 1e6).toFixed(2));

    document.getElementById("slMargin").value = String(u.targetMarginPct.toFixed(1));
    document.getElementById("slCapex").value = String((u.capexPerKey / 1000).toFixed(1));
    document.getElementById("slLtv").value = String(u.ltvPct.toFixed(1));
    document.getElementById("slRate").value = String(u.interestRatePct.toFixed(2));
    document.getElementById("slExit").value = String(u.exitMultiple.toFixed(2));
    document.getElementById("slGrowth").value = String(u.revGrowthPct.toFixed(1));
    document.getElementById("slHurdle").value = String(u.hurdleIrrPct.toFixed(1));

    document.getElementById("valEntryEv").textContent = fmtEurM(u.entryEv);
    document.getElementById("valMargin").textContent = `${u.targetMarginPct.toFixed(1)}%`;
    document.getElementById("valCapex").textContent = `€${(u.capexPerKey / 1000).toFixed(0)}k`;
    document.getElementById("valLtv").textContent = `${u.ltvPct.toFixed(1)}%`;
    document.getElementById("valRate").textContent = `${u.interestRatePct.toFixed(2)}%`;
    document.getElementById("valExit").textContent = `${u.exitMultiple.toFixed(2)}×`;
    document.getElementById("valGrowth").textContent = fmtPct(u.revGrowthPct, 1, true);
    document.getElementById("valHurdle").textContent = `${u.hurdleIrrPct.toFixed(1)}%`;
  }

  function renderDealRibbon() {
    const el = document.getElementById("dealRibbon");
    const filtered = DATA.deals.filter((d) => state.dealFilter === "ALL" || d.country === state.dealFilter);
    el.innerHTML = filtered
      .map((d) => {
        const active = d.id === state.dealId ? "active" : "";
        const buf = d.python_parity_check.buffer_vs_net_debt_eur;
        const dotClass =
          d.tag === "PROPRIETARY_JT_ANGLE"
            ? "dot-amber"
            : buf >= 0
            ? "dot-green"
            : "dot-red";
        const shortName = d.hotel.replace(" (Tatranská Lomnica)", "").replace(" (Pachtův palác)", "").replace(" (Jasná)", "");
        return `
          <button class="deal-chip ${active}" role="option" aria-selected="${active ? "true" : "false"}" data-deal="${d.id}" type="button">
            <div class="deal-chip-top">
              <span class="deal-chip-name">${shortName}</span>
              <span class="status-dot ${dotClass}" aria-hidden="true"></span>
            </div>
            <div class="deal-chip-meta">
              <span>${d.country} · ${d.rooms} ${state.lang === "sk" ? "izieb" : "keys"}</span>
              <span class="mono">${fmtEurM(d.python_parity_check.max_bid_ev_eur, 1)}</span>
            </div>
          </button>`;
      })
      .join("");

    el.querySelectorAll(".deal-chip").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.dealId = btn.dataset.deal;
        loadDealDefaults(currentDeal(), true);
        renderUnderwriting();
      });
    });
  }

  function renderUnderwriting() {
    const deal = currentDeal();
    const u = state.uw;
    const sim = FIN.simulateLBO(deal, u);
    const cf = FIN.solveCounterfactuals(deal, u, u.hurdleIrrPct);
    const sens = FIN.buildSensitivity5x5(deal, u);

    renderDealRibbon();

    // Rail header
    const bookingBadge = deal.booking_score ? `<span>Booking ${deal.booking_score}/10</span>` : "";
    const laborBadge = deal.labor_pct !== null ? `<span>${state.lang === "sk" ? "Mzdy" : "Labor"} ${deal.labor_pct}%</span>` : "";
    document.getElementById("railAssetHeader").innerHTML = `
      <h1 class="rail-asset-title">${deal.hotel}</h1>
      <div class="rail-asset-sub">
        <span>${deal.country} · ${deal.region}</span>
        <span class="mono">${deal.rooms} ${state.lang === "sk" ? "izieb" : "keys"}</span>
        <span class="mono">${deal.fy}</span>
        ${bookingBadge}
        ${laborBadge}
      </div>
      <div class="rail-asset-sub" style="margin-top:5px;">
        <span>${state.lang === "sk" ? "Tržby" : "Rev"}: <strong class="mono">${fmtEurM(deal.rev_eur)}</strong></span>
        <span>Core EBITDA: <strong class="mono">${fmtEurM(deal.ebitda_eur)} (${deal.core_margin_pct}%)</strong></span>
        <span>${state.lang === "sk" ? "Čistý dlh" : "Net Debt"}: <strong class="mono">${fmtEurM(deal.net_debt_eur)}</strong></span>
      </div>
      <a class="rail-filing-link" href="${deal.source_url}" target="_blank" rel="noopener noreferrer">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/></svg>
        <span>${t("filingLink")}: ${deal.filing_ref}</span>
      </a>
    `;

    // Decision Gate & Counterfactuals
    const dBar = document.getElementById("decisionBar");
    const stateCls =
      cf.verdict === "CLEAR" ? "state-clear" : cf.verdict === "HAIRCUT_REQUIRED" ? "state-haircut" : "state-pass";
    const verdictLabel =
      cf.verdict === "CLEAR" ? t("verdictClear") : cf.verdict === "HAIRCUT_REQUIRED" ? t("verdictHaircut") : t("verdictPass");

    const altParts = [];
    if (cf.reqMarginAtNetDebt !== null) altParts.push(`${t("cfNeedMargin")} <strong>${cf.reqMarginAtNetDebt}%</strong>`);
    if (cf.reqExitAtNetDebt !== null) altParts.push(`${t("cfOrExit")} <strong>${cf.reqExitAtNetDebt}×</strong>`);
    const altHtml =
      cf.maxBidBuffer < 0
        ? `<div>${t("cfAltPrefix")} ${altParts.length ? altParts.join(" · ") : `<strong>${t("cfUnachievable")}</strong>`}</div>`
        : "";

    dBar.className = `decision-bar ${stateCls}`;
    dBar.innerHTML = `
      <div class="decision-head">
        <span class="decision-badge">${verdictLabel}</span>
        <span class="mono" style="font-size:0.8rem;color:var(--ink-2);">IČO ${deal.ico} · ${deal.asset_model}</span>
      </div>
      <div class="decision-cf-row">
        <div>${t("cfMaxBid")} (${u.hurdleIrrPct.toFixed(1)}%): <strong>${fmtEurM(cf.maxBidEv)}</strong> (${fmtEurK(cf.maxBidEv / deal.rooms)}/${state.lang === "sk" ? "izba" : "key"})</div>
        <div>${cf.maxBidBuffer >= 0 ? t("cfBuffer") : t("cfHaircut")}: <strong>${fmtSignedEurM(cf.maxBidBuffer)}</strong>${cf.haircutNeededAtMaxBid > 0 ? ` (${cf.haircutPctOfNetDebt.toFixed(0)}%)` : ""}</div>
      </div>
      ${altHtml}
    `;

    // Mozart special PropCo transition note
    const mSlot = document.getElementById("mozartNoteSlot");
    mSlot.innerHTML = deal.ico === "27413225" ? `<div class="mozart-note">${t("mozartWarning")}</div>` : "";

    // KPI Strip
    const irrCls = sim.irrPct !== null && sim.irrPct >= u.hurdleIrrPct - 0.05 ? "pos" : sim.irrPct >= 10 ? "warn" : "neg";
    const bufCls = sim.bufferVsNetDebt >= 0 ? "pos" : "neg";
    document.getElementById("uwKpiStrip").innerHTML = `
      <div class="kpi-cell">
        <div class="kpi-label">${t("kpiIrr")}</div>
        <div class="kpi-val ${irrCls}">${sim.irrPct !== null ? sim.irrPct.toFixed(2) + "%" : "N/M"}</div>
        <div class="kpi-sub">Hurdle ${u.hurdleIrrPct.toFixed(1)}%</div>
      </div>
      <div class="kpi-cell">
        <div class="kpi-label">${t("kpiMoic")}</div>
        <div class="kpi-val">${sim.moic !== null ? sim.moic.toFixed(2) + "×" : "—"}</div>
        <div class="kpi-sub">Exit EV ${fmtEurM(sim.exitEv)}</div>
      </div>
      <div class="kpi-cell">
        <div class="kpi-label">${t("kpiEquity")}</div>
        <div class="kpi-val">${fmtEurM(sim.equityCheck)}</div>
        <div class="kpi-sub">${state.lang === "sk" ? "Dlh" : "Debt"} ${fmtEurM(sim.initialDebt)}</div>
      </div>
      <div class="kpi-cell">
        <div class="kpi-label">${t("kpiBuffer")}</div>
        <div class="kpi-val ${bufCls}">${fmtSignedEurM(sim.bufferVsNetDebt)}</div>
        <div class="kpi-sub">${fmtEurK(sim.entryEvPerKey)}/${state.lang === "sk" ? "izba" : "key"}</div>
      </div>
      <div class="kpi-cell">
        <div class="kpi-label">${t("kpiYoc")}</div>
        <div class="kpi-val">${sim.yieldOnCostPct !== null ? sim.yieldOnCostPct.toFixed(2) + "%" : "—"}</div>
        <div class="kpi-sub">Exit Cap ${sim.exitCapRatePct !== null ? sim.exitCapRatePct.toFixed(2) + "%" : "—"}</div>
      </div>
    `;

    // Valuation Bridge SVG
    document.getElementById("bridgeChartSlot").innerHTML = CH.renderValuationBridgeSVG(deal, sim, cf, state.lang);

    // 5x5 Sensitivity Matrix
    const headerCols = sens.exitMultiples.map((m) => `<th>${m.toFixed(1)}×</th>`).join("");
    const matrixRows = sens.rows
      .map((r) => {
        const tds = r.cells
          .map((c) => {
            const cls =
              c.irrPct !== null && c.irrPct >= u.hurdleIrrPct
                ? "sens-green"
                : c.irrPct !== null && c.irrPct >= u.hurdleIrrPct - 5
                ? "sens-amber"
                : "sens-red";
            const isNear =
              Math.abs(r.targetMarginPct - u.targetMarginPct) < 1.2 &&
              Math.abs(c.exitMultiple - u.exitMultiple) < 0.45;
            return `<td class="sens-cell ${cls} ${isNear ? "active-cell" : ""}" data-margin="${r.targetMarginPct}" data-exit="${c.exitMultiple}" title="MoIC ${c.moic !== null ? c.moic.toFixed(2) + "×" : "—"}">${c.irrPct !== null ? c.irrPct.toFixed(1) + "%" : "N/M"}</td>`;
          })
          .join("");
        return `<tr><th>${r.targetMarginPct.toFixed(0)}%</th>${tds}</tr>`;
      })
      .join("");

    const sSlot = document.getElementById("sensMatrixSlot");
    sSlot.innerHTML = `
      <table class="sens-table">
        <thead><tr><th>${t("sensRowAxis")}</th>${headerCols}</tr></thead>
        <tbody>${matrixRows}</tbody>
      </table>`;

    sSlot.querySelectorAll(".sens-cell").forEach((cell) => {
      cell.addEventListener("click", () => {
        state.uw.targetMarginPct = Number(cell.dataset.margin);
        state.uw.exitMultiple = Number(cell.dataset.exit);
        syncUnderwritingSliders(deal);
        renderUnderwriting();
      });
    });

    // 5-Year Schedule Table
    const rowsHtml = sim.schedule
      .map(
        (r) => `
        <tr>
          <td class="mono"><strong>Y${r.year}</strong></td>
          <td class="num">${fmtEurM(r.rev)}</td>
          <td class="num">${r.marginPct.toFixed(1)}%</td>
          <td class="num"><strong>${fmtEurM(r.ebitda)}</strong></td>
          <td class="num">${fmtEurK(-r.ffe)}</td>
          <td class="num">${fmtEurM(r.noi)}</td>
          <td class="num">${fmtEurK(-r.interest)}</td>
          <td class="num">${fmtEurK(-r.tax)}</td>
          <td class="num">${fmtEurK(-r.principal)}</td>
          <td class="num" style="color:${r.fcfe < 0 ? "var(--red)" : "var(--green)"}">${fmtEurK(r.fcfe)}</td>
          <td class="num">${fmtEurM(r.debtEnd)}</td>
          <td class="num"><strong>${fmtEurM(r.totalEquityCf)}</strong></td>
        </tr>`
      )
      .join("");

    document.getElementById("scheduleTableSlot").innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>${t("colYear")}</th>
            <th class="num">${t("colRev")}</th>
            <th class="num">${t("colMargin")}</th>
            <th class="num">${t("colEbitda")}</th>
            <th class="num">${t("colFfe")}</th>
            <th class="num">${t("colNoi")}</th>
            <th class="num">${t("colInterest")}</th>
            <th class="num">${t("colTax")}</th>
            <th class="num">${t("colPrincipal")}</th>
            <th class="num">${t("colFcfe")}</th>
            <th class="num">${t("colDebtEnd")}</th>
            <th class="num">${t("colTotalCf")}</th>
          </tr>
        </thead>
        <tbody>
          <tr class="row-highlight">
            <td class="mono"><strong>Y0</strong></td>
            <td class="num">${fmtEurM(deal.rev_eur)}</td>
            <td class="num">${deal.core_margin_pct.toFixed(1)}%</td>
            <td class="num">${fmtEurM(deal.ebitda_eur)}</td>
            <td class="num">—</td>
            <td class="num">—</td>
            <td class="num">—</td>
            <td class="num">—</td>
            <td class="num">—</td>
            <td class="num">—</td>
            <td class="num">${fmtEurM(sim.initialDebt)}</td>
            <td class="num" style="color:var(--red);"><strong>${fmtEurM(-sim.equityCheck)}</strong></td>
          </tr>
          ${rowsHtml}
        </tbody>
      </table>`;

    // Thesis & Ops Note
    document.getElementById("uwMemoSlot").innerHTML = `
      <div class="memo-block">
        <h3>${t("thesisTitle")}</h3>
        <p>${state.lang === "sk" ? deal.thesis_sk : deal.thesis_en}</p>
      </div>
      <div class="memo-block">
        <h3>${t("opsTitle")}</h3>
        <p>${state.lang === "sk" ? deal.ops_insight_sk : deal.ops_insight_en}</p>
      </div>`;
  }

  // VIEW 2: PORTFOLIO & COVENANT LAB
  function renderPortfolio() {
    // SK BHP Ribbon
    const ribbon = document.getElementById("bhpSkRibbon");
    ribbon.innerHTML = DATA.bhp_sk_portfolio
      .map((h) => {
        const active = h.ico === state.covIco ? "active" : "";
        const dotCls =
          h.net_debt_to_ebitda && h.net_debt_to_ebitda > 7
            ? "dot-red"
            : h.trap_type && h.trap_type !== "CLEAN"
            ? "dot-amber"
            : "dot-green";
        return `
          <button class="deal-chip ${active}" data-ico="${h.ico}" type="button">
            <div class="deal-chip-top">
              <span class="deal-chip-name">${h.hotel}</span>
              <span class="status-dot ${dotCls}"></span>
            </div>
            <div class="deal-chip-meta">
              <span>${h.rooms} ${state.lang === "sk" ? "izieb" : "keys"} · ${h.core_margin_2025_pct}%</span>
              <span class="mono">${fmtEurM(h.rev_2025, 1)}</span>
            </div>
          </button>`;
      })
      .join("");

    ribbon.querySelectorAll(".deal-chip").forEach((b) => {
      b.addEventListener("click", () => {
        state.covIco = b.dataset.ico;
        renderCovenantOnly();
      });
    });

    renderCovenantOnly();
    renderForensicSection();
    renderCzJvSection();
    renderEuSicavSection();
  }

  function renderCovenantOnly() {
    const hotel = DATA.bhp_sk_portfolio.find((h) => h.ico === state.covIco) || DATA.bhp_sk_portfolio[0];
    document.querySelectorAll("#bhpSkRibbon .deal-chip").forEach((b) => {
      b.classList.toggle("active", b.dataset.ico === hotel.ico);
    });

    document.getElementById("valCovRev").textContent = `${state.cov.revChgPct > 0 ? "+" : ""}${state.cov.revChgPct}%`;
    document.getElementById("valCovLab").textContent = `+${state.cov.labChgPct}%`;
    document.getElementById("valCovSrv").textContent = `${state.cov.srvChgPct > 0 ? "+" : ""}${state.cov.srvChgPct}%`;
    document.getElementById("valCovBps").textContent = `+${state.cov.rateBps} bps`;

    const sim = FIN.simulateCovenantStress(hotel, state.cov);
    const months = state.lang === "sk"
      ? ["", "Jan", "Feb", "Mar", "Apr", "Máj", "Jún", "Júl", "Aug", "Sep", "Okt", "Nov", "Dec"]
      : ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

    const statusLabel =
      sim.status === "COMFORTABLE"
        ? t("stComfortable")
        : sim.status === "WATCH"
        ? t("stWatch")
        : sim.status === "BREACH"
        ? t("stBreach")
        : t("stUnlevered");
    const statusCls =
      sim.status === "COMFORTABLE" || sim.status === "UNLEVERED"
        ? "pos"
        : sim.status === "WATCH"
        ? "warn"
        : "neg";

    document.getElementById("covKpiStrip").innerHTML = `
      <div class="kpi-cell">
        <div class="kpi-label">${t("covStatus")}</div>
        <div class="kpi-val ${statusCls}" style="font-size:1.02rem;">${statusLabel}</div>
        <div class="kpi-sub">${state.lang === "sk" ? "Sezóna" : "Amp"} ${hotel.peak_to_trough}×</div>
      </div>
      <div class="kpi-cell">
        <div class="kpi-label">${t("covDscrSenior")}</div>
        <div class="kpi-val ${sim.seniorDscr !== null && sim.seniorDscr < 1.25 ? "neg" : "pos"}">${sim.seniorDscr !== null ? sim.seniorDscr.toFixed(2) + "×" : "N/A"}</div>
        <div class="kpi-sub">Post-FF&amp;E ${sim.seniorDscrPostFfe !== null ? sim.seniorDscrPostFfe.toFixed(2) + "×" : "—"}</div>
      </div>
      <div class="kpi-cell">
        <div class="kpi-label">${t("covDscrTotal")}</div>
        <div class="kpi-val ${sim.totalDscr !== null && sim.totalDscr < 1.0 ? "neg" : ""}">${sim.totalDscr !== null ? sim.totalDscr.toFixed(2) + "×" : "N/A"}</div>
        <div class="kpi-sub">DS ${fmtEurM(sim.annualTotalDs)}/yr</div>
      </div>
      <div class="kpi-cell">
        <div class="kpi-label">${t("covMinCash")}</div>
        <div class="kpi-val ${sim.minCash < 0 ? "neg" : ""}">${fmtEurM(sim.minCash)}</div>
        <div class="kpi-sub">${state.lang === "sk" ? "Dno v" : "Trough"}: ${months[sim.minCashMonth] || "Y0"} (Nat: ${fmtEurM(sim.natMinCash)})</div>
      </div>
      <div class="kpi-cell">
        <div class="kpi-label">${t("covEbitda")}</div>
        <div class="kpi-val">${fmtEurM(sim.annualEbitda)}</div>
        <div class="kpi-sub">${sim.ebitdaMarginPct.toFixed(1)}% · Rev ${fmtEurM(sim.annualRev)}</div>
      </div>
    `;

    document.getElementById("covHotelMeta").innerHTML = `
      <div><strong>${hotel.legal_name}</strong> (IČO ${hotel.ico})</div>
      <div style="margin-top:4px;">${state.lang === "sk" ? hotel.seasonality_note_sk : hotel.seasonality_note_en}</div>
      <div style="margin-top:5px;" class="mono">2025: Cash ${fmtEurM(hotel.cash_2025)} · Bank Debt ${fmtEurM(hotel.bank_debt_2025)} · Total Debt ${fmtEurM(hotel.total_fin_debt_2025)}</div>
      <div style="margin-top:5px;"><a href="${hotel.source_url}" target="_blank" rel="noopener noreferrer">${t("filingLink")} (RÚZ SR) ↗</a></div>
    `;

    document.getElementById("covChartSlot").innerHTML = CH.renderSeasonalityCashSVG(sim, state.lang);
  }

  function renderForensicSection() {
    document.getElementById("forensicSlot").innerHTML = DATA.forensic_traps
      .map((f) => {
        const adjColor = f.distortion_eur > 0 ? "var(--amber)" : "var(--green)";
        return `
          <div class="forensic-item">
            <div class="forensic-top">
              <span class="forensic-name">${f.hotel}</span>
              <span class="pill pill-navy">${f.country} · ${f.fy}</span>
            </div>
            <div class="forensic-nums">
              <div><span>${t("forensicStat")}</span><strong>${fmtEurM(f.statutory_ebitda_eur)}</strong></div>
              <div><span>${t("forensicCore")}</span><strong style="color:var(--navy);">${fmtEurM(f.core_ebitda_eur)}</strong></div>
              <div><span>${t("forensicAdj")}</span><strong style="color:${adjColor};">${fmtSignedEurM(f.distortion_eur)}</strong></div>
            </div>
            <p class="forensic-note">${state.lang === "sk" ? f.note_sk : f.note_en} <a href="${f.source_url}" target="_blank" rel="noopener noreferrer">RÚZ/Justice ↗</a></p>
          </div>`;
      })
      .join("");
  }

  function renderCzJvSection() {
    const jv = DATA.cz_jv;
    document.getElementById("jvKpiStrip").innerHTML = `
      <div class="kpi-cell">
        <div class="kpi-label">Gross EV (50/50 JV)</div>
        <div class="kpi-val">${fmtEurM(jv.gross_ev_eur, 0)}</div>
        <div class="kpi-sub">BHP 50%: ${fmtEurM(jv.bhp_50pct_eur, 1)}</div>
      </div>
      <div class="kpi-cell">
        <div class="kpi-label">${t("jvPropcoYield")}</div>
        <div class="kpi-val">${fmtEurM(jv.propco_core_ebitda_eur)}</div>
        <div class="kpi-sub">Yield ${jv.propco_yield_pct.toFixed(2)}% on €347M</div>
      </div>
      <div class="kpi-cell">
        <div class="kpi-label">${t("jvCombinedYield")}</div>
        <div class="kpi-val pos">${fmtEurM(jv.combined_core_ebitda_eur)}</div>
        <div class="kpi-sub">Yield ${jv.combined_yield_pct.toFixed(2)}% (+OpCo €4.33M)</div>
      </div>
      <div class="kpi-cell">
        <div class="kpi-label">${t("jvDebtCliff")}</div>
        <div class="kpi-val warn">${fmtEurM(jv.total_bank_debt_eur, 1)}</div>
        <div class="kpi-sub">LTV ${jv.ltv_pct.toFixed(1)}% · ${jv.maturity}</div>
      </div>
      <div class="kpi-cell">
        <div class="kpi-label">EV / ${state.lang === "sk" ? "Izba" : "Key"}</div>
        <div class="kpi-val">${fmtEurK(jv.ev_per_key_eur)}</div>
        <div class="kpi-sub">${jv.total_rooms} ${state.lang === "sk" ? "izieb · 8 hotelov" : "keys · 8 hotels"}</div>
      </div>
    `;

    const rows = jv.propcos
      .map(
        (p) => `
        <tr class="${p.accounting_trap ? "row-highlight" : ""}">
          <td><strong>${p.hotel}</strong>${p.accounting_trap ? ` <span class="pill pill-amber">E.1.2 +€2.48M</span>` : ""}</td>
          <td>${p.city}</td>
          <td class="num">${p.rooms}</td>
          <td class="num">${fmtEurM(p.rev_eur)}</td>
          <td class="num"><strong>${fmtEurM(p.core_ebitda_eur)}</strong></td>
          <td class="num">${fmtEurM(p.bank_debt_eur)}</td>
          <td class="num">${fmtEurM(p.nbv_eur)}</td>
          <td><a href="${p.source_url}" target="_blank" rel="noopener noreferrer" class="mono" style="font-size:0.75rem;">${p.ico} ↗</a></td>
        </tr>`
      )
      .join("");

    document.getElementById("jvTableSlot").innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>Hotel (PropCo SPV)</th>
            <th>${state.lang === "sk" ? "Mesto" : "City"}</th>
            <th class="num">${state.lang === "sk" ? "Izby" : "Keys"}</th>
            <th class="num">${state.lang === "sk" ? "Nájomné 24" : "Rent FY24"}</th>
            <th class="num">Core EBITDA</th>
            <th class="num">${state.lang === "sk" ? "Bank. dlh" : "Bank Debt"}</th>
            <th class="num">NBV</th>
            <th>Justice.cz</th>
          </tr>
        </thead>
        <tbody>
          ${rows}
          <tr class="row-total">
            <td>CPI Hotels, a.s. (JV Operator — 33 hotels)</td>
            <td>Praha</td>
            <td class="num">—</td>
            <td class="num">${fmtEurM(jv.opco_rev_eur, 1)}</td>
            <td class="num">${fmtEurM(jv.opco_core_ebitda_eur)}</td>
            <td class="num">${fmtEurM(jv.opco_bank_debt_eur)}</td>
            <td class="num">€0.32M</td>
            <td class="mono" style="font-size:0.75rem;">47116757</td>
          </tr>
        </tbody>
      </table>`;
  }

  function renderEuSicavSection() {
    const slot = document.getElementById("sicavSlot");
    slot.innerHTML = DATA.eu_sicav
      .map((h) => {
        const p = state.qw[h.id];
        const res = FIN.simulateQuickWin(h, p.adrDelta, p.occDelta, 10.0);
        return `
          <div class="sicav-box">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px;margin-bottom:8px;">
              <div>
                <h3 style="margin:0;font-size:0.95rem;color:var(--navy);">${h.hotel}</h3>
                <div style="font-size:0.78rem;color:var(--ink-2);margin-top:2px;">${h.city} · ${h.rooms} ${state.lang === "sk" ? "izieb" : "keys"} · ${h.airport_iata} +${h.airport_ytd_pct.toFixed(1)}% YTD</div>
              </div>
              <span class="pill pill-red">Booking ${h.booking_score}/10 · TA ${h.tripadvisor_score}/5</span>
            </div>
            <p style="margin:0 0 6px;font-size:0.82rem;color:var(--ink-2);">${state.lang === "sk" ? h.pain_sk : h.pain_en}</p>
            <p style="margin:0 0 12px;font-size:0.82rem;color:var(--navy);font-weight:600;">${state.lang === "sk" ? h.action_sk : h.action_en}</p>

            <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">
              <div>
                <div class="control-top">
                  <label class="control-label" for="qwAdr_${h.id}">${t("lblAdrDelta")}</label>
                  <span class="control-value">+€${p.adrDelta}</span>
                </div>
                <input type="range" id="qwAdr_${h.id}" data-qwid="${h.id}" data-qwfield="adrDelta" min="0" max="25" step="1" value="${p.adrDelta}" />
              </div>
              <div>
                <div class="control-top">
                  <label class="control-label" for="qwOcc_${h.id}">${t("lblOccDelta")}</label>
                  <span class="control-value">+${p.occDelta} pp</span>
                </div>
                <input type="range" id="qwOcc_${h.id}" data-qwid="${h.id}" data-qwfield="occDelta" min="0" max="6" step="0.5" value="${p.occDelta}" />
              </div>
            </div>

            <div class="sicav-metrics">
              <div><span>${t("qwRevPar")}</span><strong>€${res.newRevPar}</strong></div>
              <div><span>${t("qwEbitda")}</span><strong style="color:var(--green);">+${fmtEurK(res.incrementalEbitda)}</strong></div>
              <div><span>${t("qwPayback")}</span><strong>${res.paybackMonths ? res.paybackMonths + (state.lang === "sk" ? " mes." : " mo") : "—"}</strong></div>
              <div><span>${t("qwValUplift")}</span><strong style="color:var(--navy);">+${fmtEurM(res.valuationUplift)}</strong></div>
            </div>
          </div>`;
      })
      .join("");

    slot.querySelectorAll("input[type='range']").forEach((inp) => {
      inp.addEventListener("input", () => {
        state.qw[inp.dataset.qwid][inp.dataset.qwfield] = Number(inp.value);
        renderEuSicavSection();
      });
    });
  }

  // VIEW 3: EUROPE & DEMAND
  function renderEurope() {
    document.getElementById("euSpreadChartSlot").innerHTML = CH.renderEuropeSpreadSVG(DATA.europe, state.lang);
    document.getElementById("euAirChartSlot").innerHTML = CH.renderAirportsSVG(DATA.airports, state.lang);

    const rows = DATA.airports
      .map(
        (a) => `
        <tr class="${a.is_bhp ? "row-highlight" : ""}">
          <td class="mono"><strong>${a.iata}</strong></td>
          <td>${String(a.city || "").split(" / ")[0]}</td>
          <td class="num">${(a.pax_2025 / 1e6).toFixed(2)}M</td>
          <td class="num">${fmtPct(a.yoy_2025_pct, 1, true)}</td>
          <td class="num" style="font-weight:700;color:${a.ytd_2026_pct >= 0 ? "var(--green)" : "var(--red)"};">${fmtPct(a.ytd_2026_pct, 1, true)}</td>
          <td class="mono" style="font-size:0.75rem;color:var(--ink-2);">${a.latest_month}</td>
        </tr>`
      )
      .join("");

    document.getElementById("euAirTableSlot").innerHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>IATA</th>
            <th>${state.lang === "sk" ? "Mesto" : "City"}</th>
            <th class="num">2025 Pax</th>
            <th class="num">2025 YoY</th>
            <th class="num">2026 YTD</th>
            <th>${state.lang === "sk" ? "Obdobie" : "Through"}</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>`;
  }

  // VIEW 4: REFI WALL SCREENER
  function renderScreener() {
    const q = state.scr.query.trim().toLowerCase();
    const filtered = DATA.refi_wall.filter((r) => {
      if (state.scr.country !== "ALL" && r.country !== state.scr.country) return false;
      if (state.scr.risk !== "ALL" && r.risk_tier !== state.scr.risk) return false;
      if (q) {
        const hay = `${r.hotel} ${r.region} ${r.ico} ${r.country}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const sk = state.scr.sortKey;
    const sd = state.scr.sortDir;
    filtered.sort((a, b) => {
      const av = a[sk];
      const bv = b[sk];
      if (typeof av === "string" || typeof bv === "string") {
        return String(av || "").localeCompare(String(bv || "")) * sd;
      }
      const na = Number.isFinite(av) ? av : -1e18;
      const nb = Number.isFinite(bv) ? bv : -1e18;
      return (na - nb) * sd;
    });

    document.getElementById("scrCount").textContent = `${filtered.length} / ${DATA.refi_wall.length} ${state.lang === "sk" ? "hotelov" : "hotels"}`;

    const cols = [
      { k: "hotel", label: "Hotel", num: false },
      { k: "country", label: state.lang === "sk" ? "Trh" : "Mkt", num: false },
      { k: "rooms", label: state.lang === "sk" ? "Izby" : "Keys", num: true },
      { k: "rev_eur", label: state.lang === "sk" ? "Tržby" : "Revenue", num: true },
      { k: "ebitda_eur", label: "Core EBITDA", num: true },
      { k: "core_margin_pct", label: state.lang === "sk" ? "Marža" : "Margin", num: true },
      { k: "total_debt_eur", label: state.lang === "sk" ? "Celk. dlh" : "Total Debt", num: true },
      { k: "st_debt_share_pct", label: "ST Debt %", num: true },
      { k: "icr_refi_55", label: "ICR @5.5%", num: true },
      { k: "risk_tier", label: state.lang === "sk" ? "Riziko" : "Risk", num: false },
    ];

    const headHtml = cols
      .map((c) => {
        const arrow = sk === c.k ? (sd > 0 ? " ↑" : " ↓") : "";
        return `<th class="sortable ${c.num ? "num" : ""}" data-sort="${c.k}">${c.label}${arrow}</th>`;
      })
      .join("");

    const bodyHtml = filtered
      .map((r) => {
        const rPill =
          r.risk_tier === "HIGH"
            ? `<span class="pill pill-red">HIGH</span>`
            : r.risk_tier === "ELEVATED"
            ? `<span class="pill pill-amber">ELEVATED</span>`
            : `<span class="pill pill-green">LOW</span>`;
        const dealId = `${r.country.toLowerCase()}_${r.ico}`;
        const actionBtn = r.has_lbo
          ? `<button class="btn btn-primary btn-xs" data-open-deal="${dealId}" type="button">${t("scrOpenLbo")}</button>`
          : `<a href="${r.source_url}" target="_blank" rel="noopener noreferrer" class="mono" style="font-size:0.75rem;">${r.ico} ↗</a>`;

        return `
          <tr>
            <td><strong>${r.hotel}</strong><div style="font-size:0.74rem;color:var(--ink-3);">${r.region} · IČO ${r.ico}</div></td>
            <td><span class="pill ${r.country === "CZ" ? "pill-brass" : "pill-navy"}">${r.country}</span></td>
            <td class="num">${r.rooms ?? "—"}</td>
            <td class="num">${fmtEurM(r.rev_eur)}</td>
            <td class="num">${fmtEurM(r.ebitda_eur)}</td>
            <td class="num">${fmtPct(r.core_margin_pct, 1)}</td>
            <td class="num"><strong>${fmtEurM(r.total_debt_eur)}</strong></td>
            <td class="num">${fmtPct(r.st_debt_share_pct, 0)}</td>
            <td class="num" style="color:${r.icr_refi_55 !== null && r.icr_refi_55 < 1.25 ? "var(--red)" : "var(--ink)"};font-weight:600;">${r.icr_refi_55 !== null ? r.icr_refi_55.toFixed(2) + "×" : "—"}</td>
            <td>${rPill}</td>
            <td style="text-align:right;">${actionBtn}</td>
          </tr>`;
      })
      .join("");

    const slot = document.getElementById("screenerTableSlot");
    slot.innerHTML = `
      <table class="data-table">
        <thead><tr>${headHtml}<th class="num">${state.lang === "sk" ? "Akcia" : "Action"}</th></tr></thead>
        <tbody>${bodyHtml}</tbody>
      </table>`;

    slot.querySelectorAll("th.sortable").forEach((th) => {
      th.addEventListener("click", () => {
        const k = th.dataset.sort;
        if (state.scr.sortKey === k) state.scr.sortDir *= -1;
        else {
          state.scr.sortKey = k;
          state.scr.sortDir = k === "hotel" || k === "country" ? 1 : -1;
        }
        renderScreener();
      });
    });

    slot.querySelectorAll("[data-open-deal]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.dealFilter = "ALL";
        document.querySelectorAll("#dealCountryFilter .filter-pill").forEach((p) => {
          p.classList.toggle("active", p.dataset.country === "ALL");
        });
        state.dealId = btn.dataset.openDeal;
        loadDealDefaults(currentDeal(), true);
        renderUnderwriting();
        switchView("underwriting");
        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });
  }

  function renderMethodologyDrawer() {
    const items = I18N[state.lang].methBody;
    document.getElementById("drawerBody").innerHTML = items
      .map((s) => `<div class="drawer-sec"><h3>${s.h}</h3><p>${s.p}</p></div>`)
      .join("");
  }

  function applyTranslations() {
    document.documentElement.lang = state.lang;
    document.querySelectorAll("[data-i18n]").forEach((el) => {
      const k = el.dataset.i18n;
      if (I18N[state.lang][k]) el.textContent = I18N[state.lang][k];
    });
    document.getElementById("scrSearch").placeholder = t("scrSearchPh");
    renderMethodologyDrawer();
    renderUnderwriting();
    renderPortfolio();
    renderEurope();
    renderScreener();
  }

  function switchView(viewName) {
    state.view = viewName;
    document.querySelectorAll(".nav-tab").forEach((b) => {
      const act = b.dataset.view === viewName;
      b.classList.toggle("active", act);
      b.setAttribute("aria-selected", act ? "true" : "false");
    });
    document.querySelectorAll(".view-panel").forEach((p) => {
      p.classList.toggle("active", p.id === `view-${viewName}`);
    });
  }

  function wireEvents() {
    // Navigation tabs
    document.querySelectorAll(".nav-tab").forEach((btn) => {
      btn.addEventListener("click", () => switchView(btn.dataset.view));
    });

    // Language switch
    document.querySelectorAll(".lang-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.lang = btn.dataset.lang;
        document.querySelectorAll(".lang-btn").forEach((b) => b.classList.toggle("active", b.dataset.lang === state.lang));
        applyTranslations();
      });
    });

    // Country filter on deal ribbon
    document.querySelectorAll("#dealCountryFilter .filter-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.dealFilter = btn.dataset.country;
        document.querySelectorAll("#dealCountryFilter .filter-pill").forEach((b) => b.classList.toggle("active", b === btn));
        const visible = DATA.deals.filter((d) => state.dealFilter === "ALL" || d.country === state.dealFilter);
        if (!visible.some((d) => d.id === state.dealId) && visible.length) {
          state.dealId = visible[0].id;
          loadDealDefaults(currentDeal(), true);
        }
        renderUnderwriting();
      });
    });

    // Underwriting Sliders
    const bindSlider = (id, fn) => {
      document.getElementById(id).addEventListener("input", (e) => {
        fn(Number(e.target.value));
        syncUnderwritingSliders(currentDeal());
        renderUnderwriting();
      });
    };

    bindSlider("slEntryEv", (v) => { state.uw.entryEv = Math.round(v * 1e6); });
    bindSlider("slMargin", (v) => { state.uw.targetMarginPct = v; });
    bindSlider("slCapex", (v) => { state.uw.capexPerKey = v * 1000; });
    bindSlider("slLtv", (v) => { state.uw.ltvPct = v; });
    bindSlider("slRate", (v) => { state.uw.interestRatePct = v; });
    bindSlider("slExit", (v) => { state.uw.exitMultiple = v; });
    bindSlider("slGrowth", (v) => { state.uw.revGrowthPct = v; });
    bindSlider("slHurdle", (v) => { state.uw.hurdleIrrPct = v; });

    // 1-Click Bid Actions
    document.getElementById("btnSolveMaxBid").addEventListener("click", () => {
      const deal = currentDeal();
      const solved = FIN.solveMaxBidEV(deal, state.uw, state.uw.hurdleIrrPct);
      if (solved && Number.isFinite(solved)) {
        state.uw.entryEv = Math.round(solved);
        syncUnderwritingSliders(deal);
        renderUnderwriting();
      }
    });

    document.getElementById("btnBidNetDebt").addEventListener("click", () => {
      const deal = currentDeal();
      state.uw.entryEv = Math.max(1e6, Math.round(Number(deal.net_debt_eur || 0)));
      syncUnderwritingSliders(deal);
      renderUnderwriting();
    });

    document.getElementById("btnResetDeal").addEventListener("click", () => {
      loadDealDefaults(currentDeal(), true);
      renderUnderwriting();
    });

    // Margin presets
    document.getElementById("btnMarginCurr").addEventListener("click", () => {
      state.uw.targetMarginPct = currentDeal().core_margin_pct;
      syncUnderwritingSliders(currentDeal());
      renderUnderwriting();
    });
    document.getElementById("btnMarginBhp").addEventListener("click", () => {
      state.uw.targetMarginPct = 22.0;
      syncUnderwritingSliders(currentDeal());
      renderUnderwriting();
    });
    document.getElementById("btnMarginTop").addEventListener("click", () => {
      state.uw.targetMarginPct = 26.0;
      syncUnderwritingSliders(currentDeal());
      renderUnderwriting();
    });

    // Covenant Stress Sliders & Scenario Presets
    const bindCov = (id, key) => {
      document.getElementById(id).addEventListener("input", (e) => {
        state.cov[key] = Number(e.target.value);
        renderCovenantOnly();
      });
    };
    bindCov("slCovRev", "revChgPct");
    bindCov("slCovLab", "labChgPct");
    bindCov("slCovSrv", "srvChgPct");
    bindCov("slCovBps", "rateBps");

    const scPresets = {
      base: { revChgPct: 3, labChgPct: 6, srvChgPct: 4, rateBps: 0 },
      demand: { revChgPct: -15, labChgPct: 4, srvChgPct: -6, rateBps: 0 },
      wage: { revChgPct: 3, labChgPct: 12, srvChgPct: 6, rateBps: 0 },
      crisis: { revChgPct: -12, labChgPct: 8, srvChgPct: -4, rateBps: 150 },
    };
    document.querySelectorAll("#covScenarioBtns button").forEach((b) => {
      b.addEventListener("click", () => {
        const sc = scPresets[b.dataset.sc];
        Object.assign(state.cov, sc);
        document.getElementById("slCovRev").value = String(sc.revChgPct);
        document.getElementById("slCovLab").value = String(sc.labChgPct);
        document.getElementById("slCovSrv").value = String(sc.srvChgPct);
        document.getElementById("slCovBps").value = String(sc.rateBps);
        renderCovenantOnly();
      });
    });

    // Screener Filters
    document.getElementById("scrSearch").addEventListener("input", (e) => {
      state.scr.query = e.target.value;
      renderScreener();
    });
    document.getElementById("scrCountry").addEventListener("change", (e) => {
      state.scr.country = e.target.value;
      renderScreener();
    });
    document.getElementById("scrRisk").addEventListener("change", (e) => {
      state.scr.risk = e.target.value;
      renderScreener();
    });

    // Drawer & Print
    const drawer = document.getElementById("methodDrawer");
    const backdrop = document.getElementById("drawerBackdrop");
    const setDrawer = (open) => {
      drawer.classList.toggle("open", open);
      backdrop.classList.toggle("open", open);
      drawer.setAttribute("aria-hidden", open ? "false" : "true");
    };
    document.getElementById("btnOpenMethod").addEventListener("click", () => setDrawer(true));
    document.getElementById("btnCloseMethod").addEventListener("click", () => setDrawer(false));
    backdrop.addEventListener("click", () => setDrawer(false));
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") setDrawer(false);
    });
    document.getElementById("btnPrint").addEventListener("click", () => window.print());
  }

  // Boot
  loadDealDefaults(currentDeal(), true);
  wireEvents();
  applyTranslations();
})();
