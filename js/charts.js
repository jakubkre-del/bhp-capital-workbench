window.BHPCharts = (function () {
  "use strict";

  function fmtM(v) {
    if (v === null || v === undefined || !Number.isFinite(v)) return "—";
    const sign = v < 0 ? "−" : "";
    const abs = Math.abs(v) / 1e6;
    return `${sign}€${abs.toFixed(abs >= 100 ? 1 : 2)}M`;
  }

  function fmtSignedM(v) {
    if (v === null || v === undefined || !Number.isFinite(v)) return "—";
    const sign = v > 0 ? "+" : v < 0 ? "−" : "";
    const abs = Math.abs(v) / 1e6;
    return `${sign}€${abs.toFixed(abs >= 100 ? 1 : 2)}M`;
  }

  function renderValuationBridgeSVG(deal, sim, cf, lang) {
    const items = [
      {
        label: lang === "sk" ? "Čistý dlh predávajúceho" : "Seller Net Debt",
        val: Math.max(0, Number(deal.net_debt_eur || 0)),
        color: "#64748B",
        sub: fmtM(deal.net_debt_eur),
      },
      {
        label: lang === "sk" ? "Max Bid (cieľové IRR)" : "Max Bid (Target IRR)",
        val: Math.max(0, Number(cf.maxBidEv || 0)),
        color: "#9A7228",
        sub: fmtM(cf.maxBidEv),
      },
      {
        label: lang === "sk" ? "Aktuálna ponuka (EV)" : "Current Entry Bid (EV)",
        val: Math.max(0, Number(sim.entryEv || 0)),
        color: "#0F223D",
        sub: fmtM(sim.entryEv),
      },
      {
        label: lang === "sk" ? "Celkový vstup (+CapEx)" : "Total Cost (+CapEx)",
        val: Math.max(0, Number(sim.totalCost || 0)),
        color: "#284B7A",
        sub: fmtM(sim.totalCost),
      },
      {
        label: lang === "sk" ? "Výstupná hodnota (Rok 5)" : "Projected Exit EV (Y5)",
        val: Math.max(0, Number(sim.exitEv || 0)),
        color: "#0D6E4F",
        sub: fmtM(sim.exitEv),
      },
    ];

    const maxVal = Math.max(...items.map((x) => x.val), 1e6) * 1.12;
    const W = 540;
    const H = 224;
    const labelW = 166;
    const valW = 72;
    const barMaxW = W - labelW - valW - 14;
    const rowH = 38;
    const topPad = 14;

    const netDebtX = labelW + (Math.max(0, Number(deal.net_debt_eur || 0)) / maxVal) * barMaxW;

    let rowsSvg = "";
    items.forEach((it, idx) => {
      const y = topPad + idx * rowH;
      const bw = Math.max(3, (it.val / maxVal) * barMaxW);
      rowsSvg += `
        <g>
          <text x="${labelW - 10}" y="${y + 18}" text-anchor="end" fill="#334155" font-size="11.5" font-weight="500">${it.label}</text>
          <rect x="${labelW}" y="${y + 5}" width="${barMaxW}" height="18" rx="3" fill="#EEF1F5"/>
          <rect x="${labelW}" y="${y + 5}" width="${bw.toFixed(1)}" height="18" rx="3" fill="${it.color}"/>
          <text x="${(labelW + bw + 8).toFixed(1)}" y="${y + 18}" fill="#111827" font-family="JetBrains Mono, monospace" font-size="11.5" font-weight="600">${it.sub}</text>
        </g>`;
    });

    const netDebtLine =
      deal.net_debt_eur > 0
        ? `<line x1="${netDebtX.toFixed(1)}" y1="${topPad - 4}" x2="${netDebtX.toFixed(1)}" y2="${topPad + items.length * rowH - 10}" stroke="#B42318" stroke-width="1.25" stroke-dasharray="4 3" opacity="0.75"/>
           <text x="${Math.min(W - 4, netDebtX + 4).toFixed(1)}" y="${H - 6}" fill="#B42318" font-size="10" font-weight="600" text-anchor="${netDebtX > W - 110 ? "end" : "start"}">${lang === "sk" ? "Hranica čistého dlhu" : "Net Debt Line"}</text>`
        : "";

    return `
      <svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img" aria-label="${lang === "sk" ? "Most ocenenia" : "Valuation bridge"}">
        ${rowsSvg}
        ${netDebtLine}
      </svg>`;
  }

  function renderSeasonalityCashSVG(sim, lang) {
    const months = lang === "sk"
      ? ["Jan", "Feb", "Mar", "Apr", "Máj", "Jún", "Júl", "Aug", "Sep", "Okt", "Nov", "Dec"]
      : ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

    const regPts = sim.monthly.map((m) => m.endingCash);
    const natPts = sim.monthlyNational.map((m) => m.endingCash);
    const allCash = regPts.concat(natPts).concat([0]);
    const minC = Math.min(...allCash);
    const maxC = Math.max(...allCash);
    const padC = Math.max((maxC - minC) * 0.14, 250000);
    const yMin = minC - padC;
    const yMax = maxC + padC;

    const W = 680;
    const H = 264;
    const padL = 64;
    const padR = 36;
    const padT = 22;
    const padB = 34;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const xOf = (i) => padL + (i / 11) * plotW;
    const yOf = (v) => padT + (1 - (v - yMin) / (yMax - yMin || 1)) * plotH;

    // Gridlines (4 ticks)
    let gridSvg = "";
    for (let k = 0; k <= 4; k++) {
      const v = yMin + (k / 4) * (yMax - yMin);
      const y = yOf(v);
      gridSvg += `
        <line x1="${padL}" y1="${y.toFixed(1)}" x2="${W - padR}" y2="${y.toFixed(1)}" stroke="#E5E9F0" stroke-width="1"/>
        <text x="${padL - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" fill="#64748B" font-family="JetBrains Mono, monospace" font-size="10.5">${fmtM(v)}</text>`;
    }

    // Zero cash danger line
    const yZero = yOf(0);
    const zeroLine =
      yZero >= padT && yZero <= H - padB
        ? `<line x1="${padL}" y1="${yZero.toFixed(1)}" x2="${W - padR}" y2="${yZero.toFixed(1)}" stroke="#B42318" stroke-width="1.4" stroke-dasharray="5 3"/>
           <text x="${W - padR}" y="${(yZero - 5).toFixed(1)}" text-anchor="end" fill="#B42318" font-size="10" font-weight="600">${lang === "sk" ? "Nulová hotovosť (€0)" : "Zero Cash Floor (€0)"}</text>`
        : "";

    // Monthly EBITDA subtle bars along bottom
    const maxEb = Math.max(...sim.monthly.map((m) => Math.abs(m.ebitda)), 100000);
    const barAreaH = 38;
    const barBaseY = H - padB;
    let ebBars = "";
    sim.monthly.forEach((m, i) => {
      const cx = xOf(i);
      const bh = (Math.abs(m.ebitda) / maxEb) * barAreaH;
      const fill = m.ebitda < 0 ? "rgba(180, 35, 24, 0.22)" : "rgba(15, 34, 61, 0.10)";
      ebBars += `<rect x="${(cx - 12).toFixed(1)}" y="${(barBaseY - bh).toFixed(1)}" width="24" height="${bh.toFixed(1)}" rx="2" fill="${fill}"/>`;
    });

    const natPath = natPts.map((v, i) => `${i === 0 ? "M" : "L"}${xOf(i).toFixed(1)},${yOf(v).toFixed(1)}`).join(" ");
    const regPath = regPts.map((v, i) => `${i === 0 ? "M" : "L"}${xOf(i).toFixed(1)},${yOf(v).toFixed(1)}`).join(" ");

    let dots = "";
    let xLabels = "";
    sim.monthly.forEach((m, i) => {
      const cx = xOf(i);
      const cy = yOf(m.endingCash);
      const isMin = m.month === sim.minCashMonth;
      dots += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${isMin ? 5.5 : 3.5}" fill="${isMin ? (m.endingCash < 0 ? "#B42318" : "#9A7228") : "#0F223D"}" stroke="#FFFFFF" stroke-width="1.5">
        <title>${months[i]}: ${lang === "sk" ? "Hotovosť" : "Cash"} ${fmtM(m.endingCash)} | EBITDA ${fmtM(m.ebitda)}</title>
      </circle>`;
      if (isMin) {
        const minAnchor = i >= 10 ? "end" : i <= 1 ? "start" : "middle";
        const minX = i >= 10 ? cx + 4 : i <= 1 ? cx - 4 : cx;
        const minY = cy < padT + 22 ? cy + 16 : cy - 11;
        dots += `<text x="${minX.toFixed(1)}" y="${minY.toFixed(1)}" text-anchor="${minAnchor}" fill="${m.endingCash < 0 ? "#B42318" : "#9A7228"}" font-family="JetBrains Mono, monospace" font-size="10.5" font-weight="700">Min ${fmtM(m.endingCash)}</text>`;
      }
      xLabels += `<text x="${cx.toFixed(1)}" y="${H - 10}" text-anchor="middle" fill="#475569" font-size="11" font-weight="${isMin ? "700" : "500"}">${months[i]}</text>`;
    });

    return `
      <svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img" aria-label="12-month cash trajectory">
        ${gridSvg}
        ${ebBars}
        ${zeroLine}
        <path d="${natPath}" fill="none" stroke="#94A3B8" stroke-width="1.75" stroke-dasharray="5 4"/>
        <path d="${regPath}" fill="none" stroke="#0F223D" stroke-width="2.5" stroke-linejoin="round"/>
        ${dots}
        ${xLabels}
      </svg>`;
  }

  function renderEuropeSpreadSVG(countries, lang) {
    const valid = countries.filter((c) => c.spread_2025 !== null && Number.isFinite(c.spread_2025));
    const maxAbs = Math.max(...valid.map((c) => Math.abs(c.spread_2025)), 7);
    const W = 680;
    const rowH = 29;
    const topPad = 24;
    const H = topPad + valid.length * rowH + 14;
    const labelW = 190;
    const rightInfoW = 112;
    const plotW = W - labelW - rightInfoW;
    const zeroX = labelW + plotW * 0.62;
    const scale = (plotW * 0.30) / maxAbs;

    let rows = "";
    valid.forEach((c, idx) => {
      const y = topPad + idx * rowH;
      const sp = c.spread_2025;
      const bw = Math.max(2, Math.abs(sp) * scale);
      const bx = sp >= 0 ? zeroX : zeroX - bw;
      const barColor = c.is_bhp
        ? sp >= 0
          ? "#9A7228"
          : "#B42318"
        : sp >= 0
        ? "#0F223D"
        : "#94A3B8";

      const bhpBadge = c.is_bhp
        ? `<rect x="4" y="${y + 5}" width="32" height="16" rx="3" fill="${c.geo === "UK" ? "#E2E8F0" : "#FEF6E6"}" stroke="${c.geo === "UK" ? "#94A3B8" : "#9A7228"}" stroke-width="0.8"/>
           <text x="20" y="${y + 16.5}" text-anchor="middle" fill="${c.geo === "UK" ? "#475569" : "#925B08"}" font-size="9" font-weight="700">${c.geo === "UK" ? "EXIT" : "BHP"}</text>`
        : "";

      const name = c.country.replace(" (London Benchmark)", " (London)");
      const spLabel = `${sp > 0 ? "+" : ""}${sp.toFixed(1)} pp`;
      const hicpLabel = c.hicp_2026_ytd !== null ? `26: ${c.hicp_2026_ytd > 0 ? "+" : ""}${c.hicp_2026_ytd.toFixed(1)}%` : "—";

      rows += `
        <g>
          ${bhpBadge}
          <text x="${labelW - 10}" y="${y + 17}" text-anchor="end" fill="${c.is_bhp ? "#0F223D" : "#334155"}" font-size="11.5" font-weight="${c.is_bhp ? "700" : "500"}">${name}</text>
          <rect x="${bx.toFixed(1)}" y="${y + 5}" width="${bw.toFixed(1)}" height="16" rx="2.5" fill="${barColor}"/>
          <text x="${(sp >= 0 ? bx + bw + 6 : bx - 6).toFixed(1)}" y="${y + 16.5}" text-anchor="${sp >= 0 ? "start" : "end"}" fill="${sp >= 0 ? "#0D6E4F" : "#B42318"}" font-family="JetBrains Mono, monospace" font-size="11" font-weight="600">${spLabel}</text>
          <text x="${W - 8}" y="${y + 16.5}" text-anchor="end" fill="#64748B" font-family="JetBrains Mono, monospace" font-size="10.5">${hicpLabel}</text>
        </g>`;
    });

    return `
      <svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img" aria-label="European hotel margin spread">
        <text x="${zeroX.toFixed(1)}" y="14" text-anchor="middle" fill="#64748B" font-size="10" font-weight="600">${lang === "sk" ? "0 pp (Tržby/izba = Mzdy)" : "0 pp (RevPAR = Wages)"}</text>
        <text x="${W - 8}" y="14" text-anchor="end" fill="#64748B" font-size="10" font-weight="600">2026 HICP</text>
        <line x1="${zeroX.toFixed(1)}" y1="${topPad - 4}" x2="${zeroX.toFixed(1)}" y2="${H - 6}" stroke="#CBD5E1" stroke-width="1.2"/>
        ${rows}
      </svg>`;
  }

  function renderAirportsSVG(airports, lang) {
    const maxAbs = Math.max(...airports.map((a) => Math.abs(a.ytd_2026_pct || 0)), 20);
    const W = 540;
    const rowH = 32;
    const topPad = 20;
    const H = topPad + airports.length * rowH + 10;
    const labelW = 148;
    const rightPad = 68;
    const plotW = W - labelW - rightPad;
    const zeroX = labelW + 78;
    const posScale = (plotW - 86) / maxAbs;
    const negScale = 24 / 10;

    let rows = "";
    airports.forEach((a, i) => {
      const y = topPad + i * rowH;
      const v = a.ytd_2026_pct || 0;
      const isPos = v >= 0;
      const bw = isPos ? Math.max(3, v * posScale) : Math.max(3, Math.min(26, Math.abs(v) * negScale));
      const bx = isPos ? zeroX : zeroX - bw;
      const fill = a.is_bhp ? (isPos ? "#0F223D" : "#B42318") : isPos ? "#64748B" : "#CBD5E1";
      const shortCity = String(a.city || "").split(" / ")[0];

      rows += `
        <g>
          <text x="${labelW - 10}" y="${y + 18}" text-anchor="end" fill="${a.is_bhp ? "#0F223D" : "#475569"}" font-size="11.5" font-weight="${a.is_bhp ? "700" : "500"}">${a.iata} · ${shortCity}</text>
          <rect x="${bx.toFixed(1)}" y="${y + 6}" width="${bw.toFixed(1)}" height="16" rx="2.5" fill="${fill}"/>
          <text x="${(isPos ? bx + bw + 7 : bx - 6).toFixed(1)}" y="${y + 18}" text-anchor="${isPos ? "start" : "end"}" fill="${isPos ? "#0D6E4F" : "#B42318"}" font-family="JetBrains Mono, monospace" font-size="11.5" font-weight="600">${v > 0 ? "+" : ""}${v.toFixed(1)}%</text>
        </g>`;
    });

    return `
      <svg viewBox="0 0 ${W} ${H}" class="chart-svg" role="img" aria-label="${lang === "sk" ? "Rast letísk 2026 YTD" : "Airport growth 2026 YTD"}">
        <line x1="${zeroX}" y1="${topPad - 4}" x2="${zeroX}" y2="${H - 4}" stroke="#CBD5E1" stroke-width="1.2"/>
        ${rows}
      </svg>`;
  }

  return {
    fmtM,
    fmtSignedM,
    renderValuationBridgeSVG,
    renderSeasonalityCashSVG,
    renderEuropeSpreadSVG,
    renderAirportsSVG,
  };
})();
