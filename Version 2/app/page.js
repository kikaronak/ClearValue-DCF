"use client";
import { useMemo, useState } from "react";
import { makeFeatures } from "./ml/feature-contract";

const defaults = { revenue:"100,118,140", margin:"18,19,20", dso:45, dio:35, dpo:30, riskFree:4.2, beta:1.1, creditSpread:2.5, tax:25, capex:4, da:3, debtWeight:25, terminalGrowth:2.5, netDebt:45, shares:10 };
const money = (n) => new Intl.NumberFormat("en-US", { style:"currency", currency:"USD", maximumFractionDigits:1 }).format(n);
const percent = (n) => `${Number(n).toFixed(1)}%`;
const series = (v) => v.split(",").map(Number).filter(Number.isFinite);

function dcf(data, prediction) {
  const baseRevenue = series(data.revenue).at(-1) || 0;
  const wacc = (Number(data.riskFree) + Number(data.beta) * 5.5) * (1 - Number(data.debtWeight) / 100) + (Number(data.riskFree) + Number(data.creditSpread)) * Number(data.debtWeight) / 100 * (1 - Number(data.tax) / 100);
  let revenue = baseRevenue, pv = 0, rows = [];
  for (let year = 1; year <= 5; year++) {
    revenue *= 1 + prediction.revenueGrowth / 100;
    const ebitda = revenue * prediction.ebitdaMargin / 100;
    const da = revenue * Number(data.da) / 100;
    const nopat = (ebitda - da) * (1 - Number(data.tax) / 100);
    const fcf = nopat + da - revenue * Number(data.capex) / 100 - (revenue * prediction.revenueGrowth / 100) * prediction.nwcPercent / 100;
    pv += fcf / Math.pow(1 + wacc / 100, year); rows.push({ year, revenue, ebitda, fcf });
  }
  const gap = wacc - Number(data.terminalGrowth);
  const terminal = gap > 0 ? rows.at(-1).fcf * (1 + Number(data.terminalGrowth)/100) / (gap/100) : 0;
  const ev = pv + terminal / Math.pow(1+wacc/100, 5); const equity = ev - Number(data.netDebt);
  return { wacc, rows, ev, equity, perShare: equity / Math.max(Number(data.shares), .01), invalid: gap <= 0 };
}

export default function Home() {
  const [data,setData]=useState(defaults); const [prediction,setPrediction]=useState(null); const [status,setStatus]=useState("Add your TensorFlow.js model, then run the forecast.");
  const result=useMemo(()=>prediction?dcf(data,prediction):null,[data,prediction]);
  const update=(key,value)=>{setData((d)=>({...d,[key]:value}));setPrediction(null);};
  async function forecast(){
    try { setStatus("Loading model and calculating forecast..."); const { runForecast }=await import("./ml/run-model"); const next=await runForecast(makeFeatures(data)); setPrediction(next); setStatus("Forecast created from your model."); }
    catch(error) { setStatus(error.message.includes("model.json") ? "Model not found. Put your exported model.json and weight shards in public/models/forecast, or change MODEL_PATH." : error.message); }
  }
  return <main><header><span>VERSION 2 • BRING YOUR OWN MODEL</span><h1>ClearValue DCF <i>ML</i></h1><p>Your trained TensorFlow.js model drives the forecast; the app turns it into a transparent DCF valuation.</p></header>
    <section className="notice"><b>One integration point:</b> change <code>app/ml/model-config.js</code> to your model path. Your exported model must follow the feature/output contract in the training guide.</section>
    <div className="layout"><section className="card"><h2>Model inputs</h2><Input title="Revenue history (three periods, oldest to newest)" value={data.revenue} change={(v)=>update("revenue",v)} /><Input title="EBITDA margin history (%)" value={data.margin} change={(v)=>update("margin",v)} /><div className="two"><Input title="DSO (days)" value={data.dso} change={(v)=>update("dso",v)} /><Input title="DIO (days)" value={data.dio} change={(v)=>update("dio",v)} /><Input title="DPO (days)" value={data.dpo} change={(v)=>update("dpo",v)} /><Input title="Risk-free rate (%)" value={data.riskFree} change={(v)=>update("riskFree",v)} /><Input title="Beta" value={data.beta} change={(v)=>update("beta",v)} /><Input title="Credit spread (%)" value={data.creditSpread} change={(v)=>update("creditSpread",v)} /><Input title="Tax rate (%)" value={data.tax} change={(v)=>update("tax",v)} /><Input title="Capex / revenue (%)" value={data.capex} change={(v)=>update("capex",v)} /><Input title="D&A / revenue (%)" value={data.da} change={(v)=>update("da",v)} /><Input title="Debt weight (%)" value={data.debtWeight} change={(v)=>update("debtWeight",v)} /><Input title="Terminal growth (%)" value={data.terminalGrowth} change={(v)=>update("terminalGrowth",v)} /><Input title="Net debt" value={data.netDebt} change={(v)=>update("netDebt",v)} /><Input title="Shares outstanding (m)" value={data.shares} change={(v)=>update("shares",v)} /></div><button onClick={forecast}>Run my ML forecast</button><p className="status">{status}</p></section>
    <section className="card result"><h2>DCF result</h2>{!result?<p>Run your model to calculate the valuation.</p>:<><div className="values"><Box label="Enterprise value" value={money(result.ev)} /><Box label="Equity value" value={money(result.equity)} /><Box label="Value / share" value={money(result.perShare)} /></div><p>WACC: <b>{percent(result.wacc)}</b></p>{result.invalid&&<p className="error">Terminal growth must remain below WACC.</p>}<table><thead><tr><th>Year</th><th>Revenue</th><th>EBITDA</th><th>FCF</th></tr></thead><tbody>{result.rows.map((r)=><tr key={r.year}><td>Y{r.year}</td><td>{money(r.revenue)}</td><td>{money(r.ebitda)}</td><td>{money(r.fcf)}</td></tr>)}</tbody></table><h3>Model forecast used</h3><p>Revenue growth: <b>{percent(prediction.revenueGrowth)}</b> · EBITDA margin: <b>{percent(prediction.ebitdaMargin)}</b> · NWC / revenue: <b>{percent(prediction.nwcPercent)}</b></p></>}</section></div></main>;
}
function Input({title,value,change}) { return <label>{title}<input value={value} onChange={(e)=>change(e.target.value)} /></label>; }
function Box({label,value}) { return <div><span>{label}</span><b>{value}</b></div>; }
