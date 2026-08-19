"use client";

import { useMemo, useState } from "react";

const initial = {
  company: "Example Company",
  revenue: "100,118,140",
  ebitdaMargin: "18,19,20",
  forecastYears: 5,
  revenueGrowth: 10,
  marginExpansion: 0.5,
  taxRate: 25,
  daPercent: 3,
  capexPercent: 4,
  nwcPercent: 1,
  riskFreeRate: 4.2,
  beta: 1.1,
  marketRiskPremium: 5.5,
  costOfDebt: 6,
  debtWeight: 25,
  terminalGrowth: 2.5,
  netDebt: 45,
  shares: 10
};

const money = (value) => new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 1 }).format(value);
const pct = (value) => `${Number(value).toFixed(1)}%`;
const parseSeries = (value) => value.split(",").map(Number).filter((n) => Number.isFinite(n) && n > 0);
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

function calculate(input, growthShift = 0, waccShift = 0) {
  const revenueHistory = parseSeries(input.revenue);
  const marginHistory = input.ebitdaMargin.split(",").map(Number).filter(Number.isFinite);
  const latestRevenue = revenueHistory.at(-1) || 0;
  const latestMargin = marginHistory.at(-1) || 0;
  const costOfEquity = Number(input.riskFreeRate) + Number(input.beta) * Number(input.marketRiskPremium);
  const debtWeight = Number(input.debtWeight) / 100;
  const wacc = (costOfEquity * (1 - debtWeight) + Number(input.costOfDebt) * debtWeight * (1 - Number(input.taxRate) / 100)) + waccShift;
  const terminalGrowth = Number(input.terminalGrowth);
  const rows = [];
  let priorRevenue = latestRevenue;
  let pvFcf = 0;

  for (let year = 1; year <= Number(input.forecastYears); year += 1) {
    const growth = Number(input.revenueGrowth) + growthShift;
    const revenue = priorRevenue * (1 + growth / 100);
    const margin = latestMargin + Number(input.marginExpansion) * year;
    const ebitda = revenue * margin / 100;
    const da = revenue * Number(input.daPercent) / 100;
    const ebit = ebitda - da;
    const nopat = ebit * (1 - Number(input.taxRate) / 100);
    const capex = revenue * Number(input.capexPercent) / 100;
    const changeNwc = (revenue - priorRevenue) * Number(input.nwcPercent) / 100;
    const fcf = nopat + da - capex - changeNwc;
    const discountFactor = 1 / Math.pow(1 + wacc / 100, year);
    pvFcf += fcf * discountFactor;
    rows.push({ year, revenue, margin, ebitda, fcf, pv: fcf * discountFactor });
    priorRevenue = revenue;
  }
  const finalFcf = rows.at(-1)?.fcf || 0;
  const terminalGap = wacc - terminalGrowth;
  const terminalValue = terminalGap > 0 ? finalFcf * (1 + terminalGrowth / 100) / (terminalGap / 100) : 0;
  const pvTerminal = terminalValue / Math.pow(1 + wacc / 100, Number(input.forecastYears));
  const enterpriseValue = pvFcf + pvTerminal;
  return { rows, costOfEquity, wacc, pvFcf, terminalValue, pvTerminal, enterpriseValue, terminalWarning: terminalGap <= 0, equityValue: enterpriseValue - Number(input.netDebt), valuePerShare: (enterpriseValue - Number(input.netDebt)) / Math.max(Number(input.shares), 0.01) };
}

export default function Home() {
  const [input, setInput] = useState(initial);
  const [showHelp, setShowHelp] = useState(false);
  const model = useMemo(() => calculate(input), [input]);
  const advisor = useMemo(() => {
    const revenues = parseSeries(input.revenue);
    const margins = input.ebitdaMargin.split(",").map(Number).filter(Number.isFinite);
    const growthRates = revenues.slice(1).map((r, i) => (r / revenues[i] - 1) * 100);
    const averageGrowth = growthRates.reduce((a, b) => a + b, 0) / (growthRates.length || 1);
    const variation = growthRates.reduce((sum, rate) => sum + Math.abs(rate - averageGrowth), 0) / (growthRates.length || 1);
    const marginTrend = margins.length > 1 ? (margins.at(-1) - margins[0]) / (margins.length - 1) : 0;
    return { growth: clamp(averageGrowth, -10, 40), marginTrend: clamp(marginTrend, -5, 5), confidence: variation < 2 ? "High" : variation < 6 ? "Medium" : "Low" };
  }, [input.revenue, input.ebitdaMargin]);
  const update = (key, value) => setInput((current) => ({ ...current, [key]: value }));
  const useAdvisor = () => setInput((current) => ({ ...current, revenueGrowth: advisor.growth.toFixed(1), marginExpansion: advisor.marginTrend.toFixed(1) }));
  const sensitivity = [-1, 0, 1].map((growth) => [-1, 0, 1].map((wacc) => calculate(input, growth, wacc).valuePerShare));

  return <main>
    <section className="hero">
      <div><span className="eyebrow">DCF VALUATION MODEL</span><h1>ClearValue <em>DCF</em></h1><p>Simple valuation. Clear decisions.</p></div>
      <button className="secondary" onClick={() => setShowHelp(!showHelp)}>{showHelp ? "Close glossary" : "Finance glossary"}</button>
    </section>
    {showHelp && <section className="help"><strong>Quick guide:</strong> Enter 3+ years of revenue and EBITDA margin. The model forecasts free cash flow, discounts it using WACC, and adds the terminal value. All currency inputs use the same unit (for example, $m).</section>}

    <section className="value-strip">
      <article><span>Enterprise value</span><b>{money(model.enterpriseValue)}</b><small>Value of the operations</small></article>
      <article><span>Equity value</span><b>{money(model.equityValue)}</b><small>After net debt</small></article>
      <article className="highlight"><span>Value per share</span><b>{money(model.valuePerShare)}</b><small>Based on {input.shares}m shares</small></article>
    </section>

    <div className="grid">
      <section className="panel inputs">
        <div className="panel-title"><div><span className="eyebrow">YOUR ASSUMPTIONS</span><h2>Build the story</h2></div><span className="pill">{input.company}</span></div>
        <label>Company name<input value={input.company} onChange={(e) => update("company", e.target.value)} /></label>
        <label>Revenue history (comma-separated)<input value={input.revenue} onChange={(e) => update("revenue", e.target.value)} /><small>Example: 100,118,140</small></label>
        <label>EBITDA margin history (%)<input value={input.ebitdaMargin} onChange={(e) => update("ebitdaMargin", e.target.value)} /><small>Example: 18,19,20</small></label>
        <div className="advisor"><div><span className="eyebrow">SMART FORECAST ADVISOR</span><p>Historical pattern suggests <b>{pct(advisor.growth)}</b> revenue growth and <b>{pct(advisor.marginTrend)}</b> annual margin change.</p><small>Confidence: {advisor.confidence}. This is a transparent trend-based suggestion, not a black-box prediction.</small></div><button onClick={useAdvisor}>Use suggestion</button></div>
        <div className="fields"><Field label="Forecast years" value={input.forecastYears} onChange={(v) => update("forecastYears", v)} /><Field label="Revenue growth (%)" value={input.revenueGrowth} onChange={(v) => update("revenueGrowth", v)} /><Field label="Annual margin change (pts)" value={input.marginExpansion} onChange={(v) => update("marginExpansion", v)} /><Field label="Tax rate (%)" value={input.taxRate} onChange={(v) => update("taxRate", v)} /><Field label="D&A / Revenue (%)" value={input.daPercent} onChange={(v) => update("daPercent", v)} /><Field label="Capex / Revenue (%)" value={input.capexPercent} onChange={(v) => update("capexPercent", v)} /><Field label="Change in NWC / Revenue (%)" value={input.nwcPercent} onChange={(v) => update("nwcPercent", v)} /></div>
        <h3>Cost of capital</h3><div className="fields"><Field label="Risk-free rate (%)" value={input.riskFreeRate} onChange={(v) => update("riskFreeRate", v)} /><Field label="Beta" value={input.beta} onChange={(v) => update("beta", v)} /><Field label="Market risk premium (%)" value={input.marketRiskPremium} onChange={(v) => update("marketRiskPremium", v)} /><Field label="Cost of debt (%)" value={input.costOfDebt} onChange={(v) => update("costOfDebt", v)} /><Field label="Debt weight (%)" value={input.debtWeight} onChange={(v) => update("debtWeight", v)} /><Field label="Terminal growth (%)" value={input.terminalGrowth} onChange={(v) => update("terminalGrowth", v)} /><Field label="Net debt" value={input.netDebt} onChange={(v) => update("netDebt", v)} /><Field label="Shares outstanding (m)" value={input.shares} onChange={(v) => update("shares", v)} /></div>
      </section>
      <section className="panel output"><div className="panel-title"><div><span className="eyebrow">VALUATION OUTPUT</span><h2>What it is worth</h2></div><span className="score">WACC {pct(model.wacc)}</span></div>
        <div className="metrics"><Metric label="Cost of equity" value={pct(model.costOfEquity)} /><Metric label="PV of forecast FCF" value={money(model.pvFcf)} /><Metric label="Terminal value" value={money(model.terminalValue)} /><Metric label="PV of terminal value" value={money(model.pvTerminal)} /></div>
        <h3>Forecast & free cash flow</h3><div className="table-wrap"><table><thead><tr><th>Year</th><th>Revenue</th><th>EBITDA</th><th>Margin</th><th>Free cash flow</th></tr></thead><tbody>{model.rows.map((row) => <tr key={row.year}><td>Y{row.year}</td><td>{money(row.revenue)}</td><td>{money(row.ebitda)}</td><td>{pct(row.margin)}</td><td>{money(row.fcf)}</td></tr>)}</tbody></table></div>
        <h3>Sensitivity: value per share</h3><p className="muted">How value changes when revenue growth and WACC move by 1%.</p><table className="sensitivity"><thead><tr><th>Growth \ WACC</th><th>{pct(model.wacc - 1)}</th><th>{pct(model.wacc)}</th><th>{pct(model.wacc + 1)}</th></tr></thead><tbody>{[-1,0,1].map((g, i) => <tr key={g}><th>{pct(Number(input.revenueGrowth) + g)}</th>{sensitivity[i].map((value, j) => <td className={i === 1 && j === 1 ? "base" : ""} key={j}>{money(value)}</td>)}</tr>)}</tbody></table>
        {model.terminalWarning && <p className="warning">Terminal growth must be below WACC. Adjust one of those assumptions to calculate a meaningful terminal value.</p>}
        <p className="disclaimer">Educational tool only. A DCF is highly sensitive to its assumptions; validate inputs before using it for investment decisions.</p>
      </section>
    </div>
  </main>;
}

function Field({ label, value, onChange }) { return <label>{label}<input type="number" step="any" value={value} onChange={(e) => onChange(e.target.value)} /></label>; }
function Metric({ label, value }) { return <div className="metric"><span>{label}</span><b>{value}</b></div>; }
