(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.BHPFinance = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  const DEFAULT_RAMP = [0.35, 0.65, 0.85, 1.0, 1.0];
  const BUILDING_DEPR_RATE = 0.025;

  function isFiniteNum(v) {
    return typeof v === "number" && Number.isFinite(v);
  }

  function computeNPV(rate, cashflows) {
    if (rate <= -1.0) return Infinity;
    let total = 0.0;
    for (let t = 0; t < cashflows.length; t++) {
      total += cashflows[t] / Math.pow(1.0 + rate, t);
    }
    return total;
  }

  function computeIRR(cashflows, low = -0.95, high = 5.0, tol = 1e-9, maxIter = 120) {
    if (!Array.isArray(cashflows) || cashflows.length < 2) return null;
    let hasNeg = false;
    let hasPos = false;
    for (let i = 0; i < cashflows.length; i++) {
      if (!isFiniteNum(cashflows[i])) return null;
      if (cashflows[i] < 0) hasNeg = true;
      if (cashflows[i] > 0) hasPos = true;
    }
    if (!hasNeg || !hasPos) return null;

    let fLow = computeNPV(low, cashflows);
    let fHigh = computeNPV(high, cashflows);
    while (fLow * fHigh > 0.0 && high < 50.0) {
      high *= 2.0;
      fHigh = computeNPV(high, cashflows);
    }
    if (fLow * fHigh > 0.0) return null;

    let a = low;
    let b = high;
    let fa = fLow;
    for (let iter = 0; iter < maxIter; iter++) {
      const mid = 0.5 * (a + b);
      const fm = computeNPV(mid, cashflows);
      if (Math.abs(fm) < tol || Math.abs(b - a) < tol) return mid;
      if (fa * fm <= 0.0) {
        b = mid;
      } else {
        a = mid;
        fa = fm;
      }
    }
    return 0.5 * (a + b);
  }

  function simulateLBO(deal, params) {
    const rev0 = Number(deal.rev_eur);
    const eb0 = Number(deal.ebitda_eur);
    const rooms = Number(deal.rooms);
    const entryEv = Number(params.entryEv);
    const targetMargin = Number(params.targetMarginPct) / 100.0;
    const capexPerKey = Number(params.capexPerKey);
    const ltv = Number(params.ltvPct) / 100.0;
    const interestRate = Number(params.interestRatePct) / 100.0;
    const amortYears = Number(params.amortYears || 15);
    const holdYears = Number(params.holdYears || 5);
    const exitMultiple = Number(params.exitMultiple);
    const ffePct = Number(params.ffePct !== undefined ? params.ffePct : 4.0) / 100.0;
    const taxRate = Number(params.taxRatePct !== undefined ? params.taxRatePct : 21.0) / 100.0;
    const revGrowth = Number(params.revGrowthPct) / 100.0;

    const repositioningCapex = capexPerKey * rooms;
    const initialDebt = entryEv * ltv;
    const equityCheck = entryEv * (1.0 - ltv) + repositioningCapex;
    const annualAmort = amortYears > 0 ? initialDebt / amortYears : 0.0;
    const currentMargin = eb0 / rev0;

    let debtBal = initialDebt;
    const schedule = [];
    const cashflows = [-equityCheck];

    for (let yr = 1; yr <= holdYears; yr++) {
      const revT = rev0 * Math.pow(1.0 + revGrowth, yr);
      const wT = DEFAULT_RAMP[Math.min(yr - 1, DEFAULT_RAMP.length - 1)];
      const marginT = currentMargin + wT * (targetMargin - currentMargin);
      const ebitdaT = revT * marginT;
      const ffeT = revT * ffePct;
      const noiT = ebitdaT - ffeT;
      const daT = ffeT + entryEv * BUILDING_DEPR_RATE;
      const interestT = debtBal * interestRate;
      const ebtT = ebitdaT - daT - interestT;
      const taxT = Math.max(0.0, ebtT) * taxRate;
      const principalT = Math.min(debtBal, annualAmort);
      const debtEndT = Math.max(0.0, debtBal - principalT);
      const fcfeT = ebitdaT - ffeT - interestT - taxT - principalT;

      let cfYr = fcfeT;
      let exitEvT = 0.0;
      let exitEqT = 0.0;
      if (yr === holdYears) {
        exitEvT = ebitdaT * exitMultiple;
        exitEqT = exitEvT - debtEndT;
        cfYr += exitEqT;
      }

      cashflows.push(cfYr);
      schedule.push({
        year: yr,
        rev: Math.round(revT),
        marginPct: +(marginT * 100.0).toFixed(2),
        ebitda: Math.round(ebitdaT),
        ffe: Math.round(ffeT),
        noi: Math.round(noiT),
        da: Math.round(daT),
        interest: Math.round(interestT),
        ebt: Math.round(ebtT),
        tax: Math.round(taxT),
        principal: Math.round(principalT),
        fcfe: Math.round(fcfeT),
        debtEnd: Math.round(debtEndT),
        exitEv: yr === holdYears ? Math.round(exitEvT) : 0,
        exitEquity: yr === holdYears ? Math.round(exitEqT) : 0,
        totalEquityCf: Math.round(cfYr),
      });
      debtBal = debtEndT;
    }

    let totalInflows = 0.0;
    let totalOutflows = equityCheck;
    for (let i = 1; i < cashflows.length; i++) {
      if (cashflows[i] >= 0) totalInflows += cashflows[i];
      else totalOutflows += -cashflows[i];
    }
    const moic = totalOutflows > 0 ? totalInflows / totalOutflows : null;
    const irr = computeIRR(cashflows);
    const last = schedule[schedule.length - 1];
    const totalCost = entryEv + repositioningCapex;
    const yieldOnCostPct = totalCost > 0 ? (last.noi / totalCost) * 100.0 : null;
    const entryMultipleCurrent = eb0 > 0 ? entryEv / eb0 : null;
    const entryMultipleStab = last.ebitda > 0 ? entryEv / last.ebitda : null;
    const exitCapRatePct = last.exitEv > 0 ? (last.noi / last.exitEv) * 100.0 : null;
    const netDebt = Number(deal.net_debt_eur || 0);
    const bufferVsNetDebt = entryEv - netDebt;

    return {
      entryEv,
      entryEvPerKey: rooms > 0 ? entryEv / rooms : 0,
      repositioningCapex,
      totalCost,
      totalCostPerKey: rooms > 0 ? totalCost / rooms : 0,
      initialDebt,
      equityCheck,
      exitEv: last.exitEv,
      exitDebt: last.debtEnd,
      exitEquity: last.exitEquity,
      stabilizedEbitdaY5: last.ebitda,
      stabilizedNoiY5: last.noi,
      cashflows,
      irrPct: irr !== null ? irr * 100.0 : null,
      moic,
      yieldOnCostPct,
      entryMultipleCurrent,
      entryMultipleStab,
      exitCapRatePct,
      bufferVsNetDebt,
      schedule,
    };
  }

  function solveMaxBidEV(deal, params, targetIrrPct = 15.0) {
    const targetIrr = targetIrrPct / 100.0;
    const rev0 = Number(deal.rev_eur);
    const eb0 = Number(deal.ebitda_eur);
    const revGrowth = Number(params.revGrowthPct) / 100.0;
    const holdYears = Number(params.holdYears || 5);
    const targetMargin = Number(params.targetMarginPct) / 100.0;
    const exitMultiple = Number(params.exitMultiple);

    const y5Rev = rev0 * Math.pow(1.0 + revGrowth, holdYears);
    const wLast = DEFAULT_RAMP[Math.min(holdYears - 1, DEFAULT_RAMP.length - 1)];
    const y5Margin = eb0 / rev0 + wLast * (targetMargin - eb0 / rev0);
    const y5Ebitda = y5Rev * y5Margin;
    if (y5Ebitda <= 0) return null;

    function npvAt(evVal) {
      const sim = simulateLBO(deal, Object.assign({}, params, { entryEv: evVal }));
      return computeNPV(targetIrr, sim.cashflows);
    }

    let low = 100000.0;
    let high = Math.max(y5Ebitda * exitMultiple * 1.5, 5000000.0);
    const fLow = npvAt(low);
    if (fLow <= 0.0) return 0.0;
    let fHigh = npvAt(high);
    let guard = 0;
    while (fHigh > 0.0 && guard < 12) {
      high *= 2.0;
      fHigh = npvAt(high);
      guard++;
    }
    if (fHigh > 0.0) return high;

    for (let iter = 0; iter < 80; iter++) {
      const mid = 0.5 * (low + high);
      const fm = npvAt(mid);
      if (Math.abs(fm) < 10.0 || Math.abs(high - low) < 100.0) return mid;
      if (fm > 0.0) low = mid;
      else high = mid;
    }
    return 0.5 * (low + high);
  }

  function solveCounterfactuals(deal, params, targetIrrPct = 15.0) {
    const sim = simulateLBO(deal, params);
    const maxBidEv = solveMaxBidEV(deal, params, targetIrrPct);
    const netDebt = Number(deal.net_debt_eur || 0);
    const maxBidBuffer = maxBidEv !== null ? maxBidEv - netDebt : null;
    const haircutNeededAtMaxBid = maxBidBuffer !== null && maxBidBuffer < 0 ? -maxBidBuffer : 0;
    const haircutPctOfNetDebt =
      haircutNeededAtMaxBid > 0 && netDebt > 0 ? (haircutNeededAtMaxBid / netDebt) * 100.0 : 0;

    // Solve what stabilized EBITDA margin would clear targetIrr if paying full Seller Net Debt
    let reqMarginAtNetDebt = null;
    if (netDebt > 500000) {
      let lo = 5.0;
      let hi = 75.0;
      const evalMargin = (m) => {
        const s = simulateLBO(deal, Object.assign({}, params, { entryEv: netDebt, targetMarginPct: m }));
        return computeNPV(targetIrrPct / 100.0, s.cashflows);
      };
      if (evalMargin(lo) <= 0 && evalMargin(hi) >= 0) {
        for (let i = 0; i < 45; i++) {
          const mid = 0.5 * (lo + hi);
          if (evalMargin(mid) >= 0) hi = mid;
          else lo = mid;
        }
        reqMarginAtNetDebt = +((lo + hi) * 0.5).toFixed(1);
      }
    }

    // Solve what exit multiple would clear targetIrr if paying full Seller Net Debt at current target margin
    let reqExitAtNetDebt = null;
    if (netDebt > 500000) {
      let lo = 4.0;
      let hi = 28.0;
      const evalExit = (ex) => {
        const s = simulateLBO(deal, Object.assign({}, params, { entryEv: netDebt, exitMultiple: ex }));
        return computeNPV(targetIrrPct / 100.0, s.cashflows);
      };
      if (evalExit(lo) <= 0 && evalExit(hi) >= 0) {
        for (let i = 0; i < 45; i++) {
          const mid = 0.5 * (lo + hi);
          if (evalExit(mid) >= 0) hi = mid;
          else lo = mid;
        }
        reqExitAtNetDebt = +((lo + hi) * 0.5).toFixed(1);
      }
    }

    let verdict = "BELOW_HURDLE";
    const irrOk = sim.irrPct !== null && sim.irrPct >= targetIrrPct - 0.05;
    const coversDebt = params.entryEv >= netDebt - 1000;
    if (irrOk && coversDebt) {
      verdict = "CLEAR";
    } else if (irrOk && !coversDebt) {
      verdict = "HAIRCUT_REQUIRED";
    } else {
      verdict = "BELOW_HURDLE";
    }

    return {
      verdict,
      maxBidEv,
      maxBidBuffer,
      haircutNeededAtMaxBid,
      haircutPctOfNetDebt,
      bidDeltaToMaxBid: maxBidEv !== null ? maxBidEv - params.entryEv : null,
      reqMarginAtNetDebt,
      reqExitAtNetDebt,
    };
  }

  function buildSensitivity5x5(deal, params) {
    const baseMult = Number(params.exitMultiple);
    const mults =
      baseMult >= 8 && baseMult <= 12
        ? [8.0, 9.0, 10.0, 11.0, 12.0]
        : [baseMult - 2, baseMult - 1, baseMult, baseMult + 1, baseMult + 2].map((v) => Math.max(5, +v.toFixed(1)));

    const baseMargin = Number(params.targetMarginPct);
    let margins;
    if (baseMargin >= 15 && baseMargin <= 30) {
      margins = [16.0, 19.0, 22.0, 25.0, 28.0];
    } else {
      const center = Math.round(baseMargin);
      margins = [center - 6, center - 3, center, center + 3, center + 6].map((v) => Math.max(6, Math.min(75, v)));
    }

    const rows = margins.map((m) => {
      const cells = mults.map((ex) => {
        const s = simulateLBO(deal, Object.assign({}, params, { targetMarginPct: m, exitMultiple: ex }));
        return {
          exitMultiple: ex,
          irrPct: s.irrPct !== null ? +s.irrPct.toFixed(2) : null,
          moic: s.moic !== null ? +s.moic.toFixed(2) : null,
        };
      });
      return { targetMarginPct: m, cells };
    });

    return { exitMultiples: mults, targetMargins: margins, rows };
  }

  function simulateMonthlyCurve(hotel, weights, annRev, annLab, annSrv, annMat, annCogs, annTax, annFfe, annTotalDs) {
    const cash0 = Number(hotel.cash_2025);
    const recImp0 = Number(hotel.receivables_impair_2025 || 0);
    const act0 = Number(hotel.activation_2025 || 0);

    let cumCash = cash0;
    let minCash = cash0;
    let minCashMonth = 0;
    let totalEbitda = 0.0;
    const monthly = [];

    for (let i = 0; i < weights.length; i++) {
      const w = weights[i];
      const mRev = annRev * w;
      const mLab = annLab * (0.75 / 12.0 + 0.25 * w);
      const mSrv = annSrv * (0.50 / 12.0 + 0.50 * w);
      const mMatCogs = (annMat + annCogs) * w;
      const mOther = (annTax + recImp0 - act0) / 12.0;
      const mEbitda = mRev - mLab - mSrv - mMatCogs - mOther;
      const mCf = mEbitda - annFfe * w - annTotalDs / 12.0;
      cumCash += mCf;
      totalEbitda += mEbitda;
      if (cumCash < minCash) {
        minCash = cumCash;
        minCashMonth = i + 1;
      }
      monthly.push({
        month: i + 1,
        weight: w,
        rev: Math.round(mRev),
        ebitda: Math.round(mEbitda),
        netCf: Math.round(mCf),
        endingCash: Math.round(cumCash),
      });
    }

    return { monthly, totalEbitda, minCash, minCashMonth, endingCash: cumCash };
  }

  function simulateCovenantStress(hotel, params) {
    const revChg = Number(params.revChgPct) / 100.0;
    const labChg = Number(params.labChgPct) / 100.0;
    const srvChg = Number(params.srvChgPct) / 100.0;
    const rateBps = Number(params.rateBps || 0) / 10000.0;
    const ffePct = 0.04;
    const amortYears = 15.0;

    const rev0 = Number(hotel.rev_2025);
    const lab0 = Number(hotel.labor_2025);
    const srv0 = Number(hotel.services_2025);
    const mat0 = Number(hotel.materials_2025);
    const cogs0 = Number(hotel.cogs_goods_2025);
    const tax0 = Number(hotel.taxes_fees_2025);
    const bankDebt = Number(hotel.bank_debt_2025);
    const totDebt = Number(hotel.total_fin_debt_2025);
    const interest0 = Number(hotel.interest_2025);
    const interestBank0 = Number(hotel.interest_bank_2025);
    const annualPrincipal = bankDebt > 0 ? bankDebt / amortYears : 0.0;

    const annRev = rev0 * (1.0 + revChg);
    const annLab = lab0 * (1.0 + labChg);
    const annSrv = srv0 * (1.0 + srvChg);
    const annMat = mat0 * (1.0 + revChg);
    const annCogs = cogs0 * (1.0 + revChg);
    const annTax = tax0 * (1.0 + Math.max(0.0, revChg));
    const annFfe = annRev * ffePct;

    const annInterestTotal = interest0 + bankDebt * rateBps;
    const annInterestBank = interestBank0 + bankDebt * rateBps;
    const annSeniorDs = bankDebt > 0 ? annInterestBank + annualPrincipal : 0.0;
    const annTotalDs = annInterestTotal + annualPrincipal;

    const reg = simulateMonthlyCurve(
      hotel,
      hotel.monthly_weights,
      annRev,
      annLab,
      annSrv,
      annMat,
      annCogs,
      annTax,
      annFfe,
      annTotalDs
    );
    const nat = simulateMonthlyCurve(
      hotel,
      hotel.national_weights,
      annRev,
      annLab,
      annSrv,
      annMat,
      annCogs,
      annTax,
      annFfe,
      annTotalDs
    );

    const totalNoi = reg.totalEbitda - annFfe;
    const seniorDscr = annSeniorDs > 10000 ? reg.totalEbitda / annSeniorDs : null;
    const seniorDscrPostFfe = annSeniorDs > 10000 ? totalNoi / annSeniorDs : null;
    const totalDscr = bankDebt > 0 && annTotalDs > 10000 ? reg.totalEbitda / annTotalDs : null;
    const endingDebt = Math.max(0.0, totDebt - annualPrincipal);
    const netDebtEnd = endingDebt - reg.endingCash;
    const ndEbitda = totDebt > 0 && netDebtEnd > 0 && reg.totalEbitda > 50000 ? netDebtEnd / reg.totalEbitda : null;

    let status = "UNLEVERED";
    if (bankDebt > 50000) {
      if ((seniorDscr !== null && seniorDscr < 1.05) || (totalDscr !== null && totalDscr < 1.0) || reg.minCash < 0) {
        status = "BREACH";
      } else if ((seniorDscr !== null && seniorDscr < 1.35) || (totalDscr !== null && totalDscr < 1.25) || (ndEbitda !== null && ndEbitda > 7.5)) {
        status = "WATCH";
      } else {
        status = "COMFORTABLE";
      }
    }

    return {
      annualRev: Math.round(annRev),
      annualEbitda: Math.round(reg.totalEbitda),
      annualNoi: Math.round(totalNoi),
      ebitdaMarginPct: annRev > 0 ? +((reg.totalEbitda / annRev) * 100.0).toFixed(2) : 0,
      annualSeniorDs: Math.round(annSeniorDs),
      annualTotalDs: Math.round(annTotalDs),
      seniorDscr: seniorDscr !== null ? +seniorDscr.toFixed(2) : null,
      seniorDscrPostFfe: seniorDscrPostFfe !== null ? +seniorDscrPostFfe.toFixed(2) : null,
      totalDscr: totalDscr !== null ? +totalDscr.toFixed(2) : null,
      ndEbitda: ndEbitda !== null ? +ndEbitda.toFixed(2) : null,
      minCash: Math.round(reg.minCash),
      minCashMonth: reg.minCashMonth,
      natMinCash: Math.round(nat.minCash),
      natMinCashMonth: nat.minCashMonth,
      endingCash: Math.round(reg.endingCash),
      status,
      monthly: reg.monthly,
      monthlyNational: nat.monthly,
    };
  }

  function simulateQuickWin(hotel, adrDeltaEur, occDeltaPp, exitMultiple = 10.0) {
    const rooms = Number(hotel.rooms);
    const baseOcc = Number(hotel.baseline_occ_pct) / 100.0;
    const baseAdr = Number(hotel.baseline_adr_eur);
    const newOcc = Math.min(0.95, Math.max(0.4, baseOcc + occDeltaPp / 100.0));
    const newAdr = baseAdr + adrDeltaEur;

    const baseRoomRev = rooms * 365 * baseOcc * baseAdr;
    const newRoomRev = rooms * 365 * newOcc * newAdr;
    const adrOnlyRevDelta = rooms * 365 * baseOcc * adrDeltaEur;
    const occVolRevDelta = rooms * 365 * (newOcc - baseOcc) * newAdr;
    const incrementalEbitda = adrOnlyRevDelta * 0.80 + occVolRevDelta * 0.55;
    const valuationUplift = incrementalEbitda * exitMultiple;
    const capex = Number(hotel.est_capex_eur || 0);
    const paybackMonths = incrementalEbitda > 0 ? (capex / incrementalEbitda) * 12.0 : null;

    return {
      baseRevPar: +(baseOcc * baseAdr).toFixed(1),
      newRevPar: +(newOcc * newAdr).toFixed(1),
      roomRevDelta: Math.round(newRoomRev - baseRoomRev),
      incrementalEbitda: Math.round(incrementalEbitda),
      valuationUplift: Math.round(valuationUplift),
      paybackMonths: paybackMonths !== null ? +paybackMonths.toFixed(1) : null,
    };
  }

  return {
    computeNPV,
    computeIRR,
    simulateLBO,
    solveMaxBidEV,
    solveCounterfactuals,
    buildSensitivity5x5,
    simulateCovenantStress,
    simulateQuickWin,
  };
});
