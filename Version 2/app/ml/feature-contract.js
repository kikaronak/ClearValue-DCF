// The order below is the immutable contract between this web app and your model.
// Train the model on these values in exactly this order. Standardization must be
// embedded in the exported TensorFlow model through a Keras Normalization layer.
export const FEATURE_NAMES = [
  "log_revenue_t3", "log_revenue_t2", "log_revenue_t1",
  "revenue_growth_t2_pct", "revenue_growth_t1_pct",
  "ebitda_margin_t3_pct", "ebitda_margin_t2_pct", "ebitda_margin_t1_pct",
  "days_sales_outstanding", "days_inventory_outstanding", "days_payables_outstanding",
  "risk_free_rate_pct", "beta", "credit_spread_pct"
];

const positive = (value, fallback = 0.01) => Math.max(Number(value) || 0, fallback);
const growth = (newer, older) => ((positive(newer) / positive(older)) - 1) * 100;

export function makeFeatures(input) {
  const revenue = input.revenue.split(",").map(Number).filter(Number.isFinite).slice(-3);
  const margin = input.margin.split(",").map(Number).filter(Number.isFinite).slice(-3);
  if (revenue.length !== 3 || margin.length !== 3) throw new Error("Enter exactly three usable revenue and EBITDA-margin history values.");
  return [
    ...revenue.map((x) => Math.log1p(positive(x))),
    growth(revenue[1], revenue[0]), growth(revenue[2], revenue[1]),
    ...margin,
    Number(input.dso), Number(input.dio), Number(input.dpo),
    Number(input.riskFree), Number(input.beta), Number(input.creditSpread)
  ];
}
